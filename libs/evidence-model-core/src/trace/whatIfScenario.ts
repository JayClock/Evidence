import {
  canonicalStepRef,
  isEvidenceMoment,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isTimestampText,
  timeAttributeOf,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  evaluateRuleOnExample,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
import {
  createInteractiveScenarioSession,
  exampleInputs,
} from '../scenario/scenarioStudio.js';
import { storyStepInstanceId } from '../scenario/storyStepInstanceId.js';
import { fieldFor } from '../delivery/fieldOrigin.js';
import type { DomainGraph } from '../model/graph.js';
import type { FlowScenarioTrace, FlowStepTrace } from './types.js';
import { whatIfRulesForStep } from './whatIfRules.js';
import { buildDeterministicWhatIfTriggers } from './whatIfTriggers.js';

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

const stepRef = (step: FlowStepTrace) => step.ref;

/** Collect causal dependents in replay order, not all later story steps. */
export function collectBlockedStorySteps(
  steps: readonly FlowStepTrace[],
  breachedStep: FlowStepTrace,
): readonly FlowStepTrace[] {
  const blocked = new Set([
    canonicalStepRef(breachedStep.storyId, breachedStep.stepId),
  ]);
  return steps
    .filter(({ sequence }) => sequence > breachedStep.sequence)
    .sort((a, b) => a.sequence - b.sequence)
    .filter((step) => {
      if (!step.basedOn.some((ref) => blocked.has(ref))) return false;
      blocked.add(canonicalStepRef(step.storyId, step.stepId));
      return true;
    });
}

type WhatIfTarget = Pick<FlowStepTrace, 'sequence' | 'entityLabel'> & {
  readonly hasTriggers: boolean;
};

export function resolveWhatIfRequestTarget(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
): WhatIfTarget | undefined {
  const entity = graph.getEntity(step.entityId);
  if (isFulfillmentRequest(entity)) return undefined;
  const lookBack = isEvidenceMoment(entity) && entity.kind !== 'contract';
  const { steps } = flow;
  const requests = steps
    .filter(
      (candidate) =>
        (lookBack || candidate.sequence > step.sequence) &&
        isFulfillmentRequest(graph.getEntity(candidate.entityId)),
    )
    .sort(
      (a, b) =>
        Math.abs(a.sequence - step.sequence) -
        Math.abs(b.sequence - step.sequence),
    );
  const targetOf = (request: FlowStepTrace): WhatIfTarget => {
    const rules = whatIfRulesForStep(graph, request.entityId);
    return {
      sequence: request.sequence,
      entityLabel: request.entityLabel,
      hasTriggers:
        rules.length > 0 ||
        buildDeterministicWhatIfTriggers(graph, flow, request, rules).length >
          0,
    };
  };
  if (lookBack) {
    const ancestors = new Set(step.basedOn);
    // A proof can depend on its request through a confirmation or another proof.
    for (let i = steps.length - 1; i >= 0; i--) {
      const prior = steps[i]!;
      if (prior.sequence < step.sequence && ancestors.has(stepRef(prior)))
        for (const ref of prior.basedOn) ancestors.add(ref);
    }
    const priorRequests = requests
      .filter((candidate) => candidate.sequence < step.sequence)
      .sort(
        (a, b) => Number(a.origin !== 'local') - Number(b.origin !== 'local'),
      );
    const isAncestor = (candidate: FlowStepTrace) =>
      ancestors.has(stepRef(candidate));
    const ownsEvidence = (candidate: FlowStepTrace) => {
      const pair = graph.fulfillmentPair(candidate.entityId);
      if (!pair) return false;
      return [...pair.confirmations, ...pair.proofs].some(
        ({ id }) => id === step.entityId,
      );
    };
    const related =
      priorRequests.find(
        (candidate) => isAncestor(candidate) && ownsEvidence(candidate),
      ) ??
      priorRequests.find(isAncestor) ??
      priorRequests.find(ownsEvidence);
    if (related) return targetOf(related);
  } else {
    requests.sort(
      (a, b) => Number(a.origin !== 'local') - Number(b.origin !== 'local'),
    );
  }
  let first: WhatIfTarget | undefined;
  for (const request of requests) {
    const target = targetOf(request);
    if (target.hasTriggers) return target;
    first ??= target;
  }
  return first;
}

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
    const foundFixtures = new Set<string>();
    const visitFixture = (ref: string): void => {
      if (foundFixtures.has(ref)) return;
      const fixture = fixturesByRef.get(ref);
      if (!fixture) throw new Error(`Missing dependency '${ref}'.`);
      if (visiting.has(ref))
        throw new Error(`Cyclic fixture dependency '${ref}'.`);
      visiting.add(ref);
      fixture.dependsOn.forEach(visitFixture);
      visiting.delete(ref);
      foundFixtures.add(ref);
    };
    const visit = (consumer: FlowStepTrace): void => {
      for (const ref of consumer.basedOn) {
        const source = stepsByRef.get(ref);
        if (!source) {
          visitFixture(ref);
          continue;
        }
        if (source.sequence >= consumer.sequence) {
          throw new Error(
            `Dependency '${ref}' must precede '${stepRef(consumer)}'.`,
          );
        }
        if (!found.has(source)) {
          found.add(source);
          visit(source);
        }
      }
    };
    visit(step);
    const history = {
      steps: [...found].sort((a, b) => a.sequence - b.sequence),
      fixtures: fixtures.filter(({ ref }) => foundFixtures.has(ref)),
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
          (boundRefs.has(proof.id) || boundRefs.has(role.id)) &&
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
      .filter(
        (attr) =>
          attr.name !== 'id' &&
          fieldFor(attr, graph, entityId).reason === 'caller',
      );
  const baseRuntime = createInteractiveScenarioSession(
    graph.document,
    current.asOf,
  );
  const emitted = new Map<string, string>();
  const instanceOf = (ref: string) => emitted.get(ref) ?? ref;
  for (const fixture of upstreamFixtures) {
    const fact = baseRuntime.seedDomainFact({
      entityRef: fixture.entityId,
      instanceId: storyStepInstanceId(fixture.ref, fixture.values),
      parentRefs: fixture.dependsOn.map(instanceOf),
      values: fixture.values,
    });
    emitted.set(fixture.ref, fact.instanceId);
  }
  const commandFor = (
    step: FlowStepTrace,
    values: Readonly<Record<string, unknown>> = step.values,
  ) => ({
    entityRef: step.entityId,
    asOf: step.asOf,
    actingRoleRef: step.actorRef,
    parentInstanceIds: step.basedOn.map(instanceOf),
    injectedInstanceId: storyStepInstanceId(stepRef(step), values),
    ...exampleInputs(graph, step.entityId, values),
  });
  for (const step of upstream) {
    baseRuntime.advanceClock(step.asOf);
    const result = baseRuntime.dispatch(commandFor(step));
    if (!result.ok) throw new Error(`${stepRef(step)}: ${result.message}`);
    emitted.set(stepRef(step), result.instance.instanceId);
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
        trace.steps.indexOf(step) > trace.steps.indexOf(current) &&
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
    if (upstream.some((source) => Date.parse(source.asOf) > Date.parse(asOf))) {
      throw new Error('Hypothesis clock precedes its dependency facts.');
    }

    const runtime = baseRuntime.fork();
    const ref = stepRef(current);
    runtime.advanceClock(current.asOf);
    const result = runtime.dispatch(
      commandFor(current, { ...current.values, ...hypothesis.values }),
    );
    if (!result.ok) throw new Error(`${ref}: ${result.message}`);
    const instanceId = result.instance.instanceId;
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
      const outcome = runtime.dispatch({
        entityRef: entity.id,
        asOf: issuedAt,
        actingRoleRef: entity.responsibleRoleRef ?? current.actorRef,
        parentInstanceIds: [instanceId, ...downstreamRefs],
        ...exampleInputs(graph, entity.id, overrides ?? {}),
      });
      attempts.push({
        ...outcome,
        entityRef: entity.id,
        entityLabel: entity.label,
      });
      if (outcome.ok) downstreamRefs.push(outcome.instance.instanceId);
    }
    runtime.advanceClock(asOf);
    const valuesOf = (step: FlowStepTrace) =>
      runtime.get(
        stepRef(step) === ref ? instanceId : instanceOf(stepRef(step)),
      )!.values;
    const inputsOfRule = (rule: RuleAST) =>
      runtime.ruleInputs(instanceId, rule, asOf);
    const bindingsOf = (rule: RuleAST) => inputsOfRule(rule).bindings;
    const decide = (rule: RuleAST) => {
      const observed =
        graph.getRule(rule.id) === rule &&
        runtime.lastDecision(instanceId, rule.id);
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
        runtime.get(instanceId)?.requestState !== 'open' ||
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
      requestState: runtime.get(instanceId)?.requestState,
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
