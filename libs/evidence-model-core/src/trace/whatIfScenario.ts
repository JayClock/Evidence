import {
  isFulfillmentConfirmation,
  timeAttributeOf,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  evaluateRuleOnExample,
  isTimestampText,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
import type { DomainGraph } from '../model/graph.js';
import type { FlowScenarioTrace, FlowStepTrace } from './types.js';
import { whatIfRulesForStep } from './whatIfRules.js';

export interface WhatIfExpectedItem {
  readonly id: string;
  readonly label: string;
  readonly kind: 'confirmation' | 'proof';
}

export interface WhatIfHypothesis {
  /** An explicit RFC 3339 clock; never inferred from the machine's date. */
  readonly asOf?: string;
  /** Assume each outstanding confirmation is issued at this instant. */
  readonly confirmedAt?: string;
  /** Partial overrides of the current step's declared input attributes only. */
  readonly values?: Readonly<Record<string, unknown>>;
  /** Declared inputs on outstanding confirmations and supporting documents. */
  readonly downstreamValues?: Readonly<
    Record<string, Readonly<Record<string, unknown>>>
  >;
  /** Deliver the main confirmation while leaving outstanding proofs absent. */
  readonly omitProofs?: boolean;
}

export interface WhatIfCompletionGap {
  readonly requestId: string;
  readonly ruleId: string;
  readonly deadline: string;
}

type DerivationRule = RuleAST & { target: NonNullable<RuleAST['target']> };

export type WhatIfTraceInput = Pick<FlowScenarioTrace, 'steps' | 'fixtures'>;

const stepRef = (step: FlowStepTrace) => `${step.storyId}#${step.stepId}`;

function indexAncestors({ steps, fixtures }: WhatIfTraceInput) {
  const stepsByRef = new Map(steps.map((step) => [stepRef(step), step]));
  const fixturesByRef = new Map(
    fixtures.map((fixture) => [fixture.ref, fixture]),
  );
  const histories = new Map<FlowStepTrace, WhatIfTraceInput>();
  return (step: FlowStepTrace): WhatIfTraceInput => {
    const cached = histories.get(step);
    if (cached) return cached;
    const found = new Set<FlowStepTrace>();
    const visiting = new Set<string>();
    const fixtureClocks = new Map<string, number>();
    // An undated fixture becomes available once all its prerequisites are available.
    const fixtureClock = (ref: string): number => {
      const known = fixtureClocks.get(ref);
      if (known !== undefined) return known;
      const fixture = fixturesByRef.get(ref);
      if (!fixture) throw new Error(`Missing dependency '${ref}'.`);
      if (visiting.has(ref))
        throw new Error(`Cyclic fixture dependency '${ref}'.`);
      visiting.add(ref);
      const clock =
        fixture.asOf === undefined ? undefined : Date.parse(fixture.asOf);
      let latest = -Infinity;
      for (const dependency of fixture.dependsOn) {
        latest = Math.max(latest, fixtureClock(dependency));
        if (clock !== undefined && latest > clock)
          throw new Error(`Dependency '${dependency}' must precede '${ref}'.`);
      }
      visiting.delete(ref);
      fixtureClocks.set(ref, clock ?? latest);
      return clock ?? latest;
    };
    const visit = (consumer: FlowStepTrace): void => {
      for (const ref of consumer.basedOn) {
        const source = stepsByRef.get(ref);
        if (
          source
            ? source.sequence >= consumer.sequence
            : fixtureClock(ref) > Date.parse(consumer.asOf)
        ) {
          throw new Error(
            `Dependency '${ref}' must precede '${stepRef(consumer)}'.`,
          );
        }
        if (source && !found.has(source)) {
          found.add(source);
          visit(source);
        }
      }
    };
    visit(step);
    const history = {
      steps: [...found].sort((a, b) => a.sequence - b.sequence),
      fixtures: fixtures.filter(({ ref }) => fixtureClocks.has(ref)),
    };
    histories.set(step, history);
    return history;
  };
}

/** Resolve the same causal inputs for trigger generation and sandbox decisions. */
export function createWhatIfScenario(
  graph: DomainGraph,
  trace: WhatIfTraceInput,
  current: FlowStepTrace,
  rules = whatIfRulesForStep(graph, current.entityId),
) {
  const ancestors = indexAncestors(trace);
  const { steps: upstream, fixtures: upstreamFixtures } = ancestors(current);
  const pair = graph.fulfillmentPair(current.entityId);
  const received = new Set(
    [...upstream, ...upstreamFixtures].map(({ entityId }) => entityId),
  );
  const boundRefs = new Set(
    rules.flatMap((rule) =>
      Object.values(rule.bindings).flatMap((binding) =>
        'ref' in binding ? [binding.ref] : [],
      ),
    ),
  );
  // An external receipt can supply a referenced evidence role on a confirmation.
  const proofs = new Map(
    (pair?.proofs ?? []).map((proof) => [proof.id, proof]),
  );
  for (const confirmation of pair?.confirmations ?? []) {
    for (const edge of graph.outgoing(confirmation.id)) {
      const role = graph.getEntity(edge.targetRef);
      if (
        edge.kind !== 'references' ||
        role?.category !== 'role' ||
        role.kind !== 'evidence'
      )
        continue;
      for (const provider of graph.incoming(role.id)) {
        const proof = graph.getEntity(provider.sourceRef);
        if (
          provider.kind === 'plays_role' &&
          isFulfillmentConfirmation(proof) &&
          boundRefs.has(proof.id) &&
          !pair?.confirmations.some(({ id }) => id === proof.id)
        )
          proofs.set(proof.id, proof);
      }
    }
  }
  const confirmations = (pair?.confirmations ?? []).filter(
    ({ id }) => !received.has(id),
  );
  const expectedConfirmationIds = new Set(confirmations.map(({ id }) => id));
  const expectedItems: readonly WhatIfExpectedItem[] = [
    ...confirmations.map(({ id, label }) => ({
      id,
      label,
      kind: 'confirmation' as const,
    })),
    ...[...proofs.values()]
      .filter(({ id }) => !received.has(id))
      .map(({ id, label }) => ({ id, label, kind: 'proof' as const })),
  ];
  const downstream = new Set(
    pair ? [...pair.confirmations, ...proofs.values()].map(({ id }) => id) : [],
  );
  const deadlineField = pair
    ? timeAttributeOf(pair.request, 'deadline')
    : undefined;
  const inputsOf = (entityId: string) =>
    graph
      .attributesOf(entityId)
      .filter(
        ({ name, derivedByRuleRef }) =>
          !derivedByRuleRef &&
          !graph
            .rules()
            .some(
              (rule) =>
                rule.kind === 'derivation' &&
                rule.target?.entityRef === entityId &&
                rule.target.attribute === name,
            ),
      );
  const inputAttributes = inputsOf(current.entityId);
  const downstreamInputs = new Map(
    expectedItems.map(({ id }) => [id, inputsOf(id)]),
  );
  const validateInputs = (
    entityId: string,
    values: Readonly<Record<string, unknown>>,
  ) => {
    const inputs =
      entityId === current.entityId
        ? inputAttributes
        : downstreamInputs.get(entityId);
    for (const [name, value] of Object.entries(values)) {
      const attribute = inputs?.find((item) => item.name === name);
      if (!attribute)
        throw new Error(
          `Hypothesis cannot override unknown or derived field '${name}'.`,
        );
      const problem = validateTypedValue(
        value,
        attribute.valueType ?? 'dynamic',
      );
      if (problem !== null) throw new Error(`Hypothesis ${name} ${problem}`);
    }
  };
  const apply = (hypothesis: WhatIfHypothesis = {}) => {
    validateInputs(current.entityId, hypothesis.values ?? {});
    for (const [id, values] of Object.entries(
      hypothesis.downstreamValues ?? {},
    )) {
      if (!downstreamInputs.has(id))
        throw new Error(`No outstanding evidence '${id}'.`);
      validateInputs(id, values);
    }
    const asOf = hypothesis.asOf ?? current.asOf;
    if (!isTimestampText(asOf))
      throw new Error('Hypothesis clock must be an RFC 3339 timestamp.');
    const confirmedAt =
      hypothesis.confirmedAt ??
      (hypothesis.omitProofs ? current.asOf : undefined);
    if (
      confirmedAt !== undefined &&
      (!isTimestampText(confirmedAt) ||
        Date.parse(confirmedAt) > Date.parse(asOf))
    )
      throw new Error(
        'Hypothetical confirmation must have a valid timestamp at or before the sandbox clock.',
      );
    if (
      [...upstream, ...upstreamFixtures].some(
        (source) =>
          source.asOf !== undefined &&
          Date.parse(source.asOf) > Date.parse(asOf),
      )
    ) {
      throw new Error('Hypothesis clock precedes its dependency facts.');
    }

    const materialized = new Map<string, Record<string, unknown>>();
    // Keep each step's declared values available while evaluating only the relevant facts.
    const factsOf = (step: FlowStepTrace): Record<string, unknown> =>
      materialized.get(stepRef(step)) ?? {
        ...step.values,
        ...(stepRef(step) === stepRef(current) ? hypothesis.values : {}),
      };
    const bindingsFor = (
      rule: RuleAST,
      step: FlowStepTrace,
      local: Record<string, unknown>,
    ): Record<string, unknown> => {
      const bindings: Record<string, unknown> = {};
      const currentDecision =
        step === current &&
        (rule.kind === 'completion' || rule.kind === 'breach');
      for (const [alias, binding] of Object.entries(rule.bindings)) {
        // evaluateRuleOnExample injects only the explicit now/asOf clock; other
        // type-only bindings are deliberately unavailable, never guessed by AI.
        if ('type' in binding) continue;
        const candidates: Record<string, unknown>[] = [];
        if (binding.ref === step.entityId) candidates.push(local);
        else {
          const history = ancestors(step);
          for (const fixture of history.fixtures)
            if (fixture.entityId === binding.ref)
              candidates.push(structuredClone(fixture.values));
          for (const source of history.steps)
            if (source.entityId === binding.ref)
              candidates.push(materialize(source));
        }
        if (currentDecision) {
          const overrides = hypothesis.downstreamValues?.[binding.ref];
          const confirmed =
            confirmedAt && expectedConfirmationIds.has(binding.ref);
          if (
            (confirmed || overrides) &&
            !(hypothesis.omitProofs && proofs.has(binding.ref))
          ) {
            candidates.push({
              ...(confirmedAt && { confirmed_at: confirmedAt }),
              ...overrides,
            });
          }
        }
        if (binding.cardinality === 'many') bindings[alias] = candidates;
        else if (candidates.length === 1) bindings[alias] = candidates[0];
        else if (
          candidates.length === 0 &&
          currentDecision &&
          downstream.has(binding.ref)
        )
          bindings[alias] = null;
        else
          throw new Error(
            `${rule.id}: binding '${alias}' requires one '${binding.ref}' example, found ${candidates.length}.`,
          );
      }
      return bindings;
    };
    const materialize = (step: FlowStepTrace): Record<string, unknown> => {
      const ref = stepRef(step);
      const cached = materialized.get(ref);
      if (cached !== undefined) return cached;
      const values = structuredClone(factsOf(step));
      const modeledEntity = graph.getEntity(step.entityId);
      if (modeledEntity === undefined)
        throw new Error(`Unknown entity '${step.entityId}'.`);
      const derivations = graph
        .rules()
        .filter(
          (rule): rule is DerivationRule =>
            rule.kind === 'derivation' &&
            rule.target?.entityRef === step.entityId,
        );
      for (const attribute of modeledEntity.attributes ?? []) {
        if (
          attribute.derivedByRuleRef !== undefined &&
          !derivations.some(
            (rule) =>
              rule.id === attribute.derivedByRuleRef &&
              rule.target?.attribute === attribute.name,
          )
        ) {
          throw new Error(
            `Missing derivation '${attribute.derivedByRuleRef}' for '${step.entityId}.${attribute.name}'.`,
          );
        }
      }
      // Never use asserted derived values as oracle inputs, including values
      // supplied directly by a hand-constructed trace. Recompute from raw facts.
      for (const rule of derivations) delete values[rule.target.attribute];
      materialized.set(ref, values);
      let pending = derivations;
      while (pending.length > 0) {
        const remaining: DerivationRule[] = [];
        const errors: string[] = [];
        for (const rule of pending) {
          try {
            values[rule.target.attribute] = evaluateRuleOnExample(
              graph.document,
              rule,
              {
                asOf: ref === stepRef(current) ? asOf : step.asOf,
                bindings: bindingsFor(rule, step, values),
              },
            );
          } catch (error) {
            remaining.push(rule);
            errors.push(error instanceof Error ? error.message : String(error));
          }
        }
        if (remaining.length === pending.length) {
          materialized.delete(ref);
          throw new Error(
            `Cannot compute '${ref}' derivations: ${errors.join('; ')}`,
          );
        }
        pending = remaining;
      }
      return values;
    };

    const bindingsOf = (rule: RuleAST) =>
      bindingsFor(rule, current, materialize(current));
    const decide = (rule: RuleAST) => {
      const result = evaluateRuleOnExample(graph.document, rule, {
        asOf,
        bindings: bindingsOf(rule),
        absentEvidenceRefs: downstream,
      });
      if (typeof result !== 'boolean')
        throw new Error(`${rule.id}: a decision rule must return boolean.`);
      return { ruleId: rule.id, result };
    };
    const requestDeadline = () => {
      if (!deadlineField) return;
      const values = inputAttributes.includes(deadlineField)
        ? factsOf(current)
        : materialize(current);
      const value = values[deadlineField.name];
      if (!isTimestampText(value)) return;
      return {
        field: deadlineField,
        value,
        overdue: Date.parse(asOf) > Date.parse(value),
      };
    };
    const completionGap = (
      outcomes: readonly {
        kind: RuleAST['kind'];
        ruleId: string;
        result: boolean;
      }[],
    ): WhatIfCompletionGap | undefined => {
      if (
        !pair ||
        outcomes.some(({ kind, result }) => kind === 'breach' && result)
      )
        return;
      const completion = outcomes.find(
        ({ kind, result }) => kind === 'completion' && !result,
      );
      if (!completion) return;
      const deadline = requestDeadline();
      if (!deadline?.overdue) return;
      return {
        requestId: pair.request.id,
        ruleId: completion.ruleId,
        deadline: deadline.value,
      };
    };
    return {
      asOf,
      valuesOf: materialize,
      factsOf,
      bindingsOf,
      decide,
      requestDeadline,
      completionGap,
    };
  };
  return {
    pair,
    upstream: [...upstream],
    upstreamFixtures,
    inputAttributes,
    downstreamInputs,
    expectedItems,
    apply,
  };
}
