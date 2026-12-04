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
import {
  createInteractiveScenarioSession,
  exampleInputs,
} from '../scenario/scenarioStudio.js';
import { fieldFor } from '../delivery/fieldOrigin.js';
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
  const deadlineField = pair && timeAttributeOf(pair.request, 'deadline');
  const inputsOf = (entityId: string) =>
    graph
      .attributesOf(entityId)
      .filter((attr) => fieldFor(attr, graph, entityId).reason === 'caller');
  const baseRuntime = createInteractiveScenarioSession(
    graph.document,
    current.asOf,
  );
  for (const fixture of upstreamFixtures) {
    const result = baseRuntime.dispatch({
      entityRef: fixture.entityId,
      asOf:
        fixture.asOf ??
        upstream.find((step) => step.basedOn.includes(fixture.ref))?.asOf ??
        current.asOf,
      actingRoleRef: fixture.actorRef ?? current.actorRef,
      parentInstanceIds: fixture.dependsOn,
      injectedInstanceId: fixture.ref,
      ...exampleInputs(graph, fixture.entityId, fixture.values),
    });
    if (!result.ok) throw new Error(`${fixture.ref}: ${result.message}`);
  }
  const commandFor = (
    step: FlowStepTrace,
    values: Readonly<Record<string, unknown>> = step.values,
  ) => ({
    entityRef: step.entityId,
    asOf: step.asOf,
    actingRoleRef: step.actorRef,
    parentInstanceIds: step.basedOn,
    injectedInstanceId: stepRef(step),
    ...exampleInputs(graph, step.entityId, values),
  });
  for (const step of upstream) {
    baseRuntime.advanceClock(step.asOf);
    const result = baseRuntime.dispatch(commandFor(step));
    if (!result.ok) throw new Error(`${stepRef(step)}: ${result.message}`);
  }
  // Complete explicitly proposed field trials with declared caller inputs from a
  // matching story receipt. Never import future receipts into the causal snapshot.
  const fieldTrial = (
    entityRef: string,
    name: string,
    value: unknown,
  ): WhatIfHypothesis => {
    if (entityRef === current.entityId) return { values: { [name]: value } };
    const sample = trace.steps.find(
      (step) =>
        step.entityId === entityRef &&
        step.sequence > current.sequence &&
        (step.expectedStatus ?? 201) < 400 &&
        ancestors(step).steps.some(
          (prior) => stepRef(prior) === stepRef(current),
        ),
    );
    const inputs: Record<string, unknown> = {};
    for (const attr of inputsOf(entityRef))
      if (attr.required && sample && Object.hasOwn(sample.values, attr.name))
        inputs[attr.name] = sample.values[attr.name];
    return {
      confirmedAt: current.asOf,
      downstreamValues: { [entityRef]: { ...inputs, [name]: value } },
    };
  };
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

    const runtime = baseRuntime.fork();
    const ref = stepRef(current);
    runtime.advanceClock(current.asOf);
    const result = runtime.dispatch(
      commandFor(current, { ...current.values, ...hypothesis.values }),
    );
    if (!result.ok) throw new Error(`${ref}: ${result.message}`);
    const attempts = [];
    const downstreamRefs: string[] = [];
    for (const item of [...expectedItems].sort(
      (a, b) =>
        Number(a.kind === 'confirmation') - Number(b.kind === 'confirmation'),
    )) {
      const overrides = hypothesis.downstreamValues?.[item.id];
      if (
        (!overrides &&
          !(confirmedAt && expectedConfirmationIds.has(item.id))) ||
        (hypothesis.omitProofs && proofs.has(item.id))
      )
        continue;
      const entity = graph.getEntity(item.id);
      if (entity?.category !== 'evidence') continue;
      const issuedAt = confirmedAt ?? asOf;
      runtime.advanceClock(issuedAt);
      const emitted = runtime.dispatch({
        entityRef: entity.id,
        asOf: issuedAt,
        actingRoleRef: entity.responsibleRoleRef ?? current.actorRef,
        parentInstanceIds: [ref, ...downstreamRefs],
        ...exampleInputs(graph, entity.id, overrides ?? {}),
      });
      attempts.push(emitted);
      if (emitted.ok) downstreamRefs.push(emitted.instance.instanceId);
    }
    runtime.advanceClock(asOf);
    const valuesOf = (step: FlowStepTrace) =>
      runtime.get(stepRef(step))!.values;
    const inputsOfRule = (rule: RuleAST) => runtime.ruleInputs(ref, rule, asOf);
    const bindingsOf = (rule: RuleAST) => inputsOfRule(rule).bindings;
    const decide = (rule: RuleAST) => {
      const observed =
        graph.getRule(rule.id) === rule && runtime.lastDecision(ref, rule.id);
      if (observed && observed.error) throw new Error(observed.error);
      const value = observed
        ? observed.value
        : evaluateRuleOnExample(graph.document, rule, inputsOfRule(rule));
      if (typeof value !== 'boolean')
        throw new Error(`${rule.id}: a decision must return boolean.`);
      return { ruleId: rule.id, result: value };
    };
    const requestDeadline = () => {
      if (!deadlineField) return;
      const value = valuesOf(current)[deadlineField.name];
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
        runtime.get(ref)?.requestState !== 'open' ||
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
      valuesOf,
      factsOf: valuesOf,
      attempts,
      requestState: runtime.get(ref)?.requestState,
      bindingsOf,
      decide,
      requestDeadline,
      completionGap,
    };
  };
  return {
    pair,
    fieldTrial,
    upstream: [...upstream],
    upstreamFixtures,
    inputAttributes,
    downstreamInputs,
    expectedItems,
    apply,
  };
}
