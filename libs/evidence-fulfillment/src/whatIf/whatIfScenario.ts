import {
  isFulfillmentConfirmation,
  isTimestampText,
  timeAttributeOf,
  type RuleAST,
} from '@evidence/schema';
import { evaluateRuleOnExample, validateTypedValue } from '@evidence/cel';
import {
  createInteractiveScenarioSession,
  exampleInputs,
} from '../scenario/scenarioStudio.js';
import {
  storyStepInstanceId,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
  whatIfRulesForStep,
} from '@evidence/model-core';
import { fieldFor } from '../delivery/fieldOrigin.js';
import type { DispatchResult, FulfillmentRuntime } from '../runtime/types.js';
import { buildRouteAddresses } from '../delivery/routeAddressing.js';
import {
  indexStoryRoutes,
  selectStepRoute,
} from '../delivery/storyRouteSelection.js';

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
  /** Replay a recorded causal branch, varying one receipt's caller inputs. */
  readonly replay?: {
    readonly through: string;
    readonly stepRef: string;
    readonly values: Readonly<Record<string, unknown>>;
  };
}

export interface WhatIfAttempt {
  readonly entityRef: string;
  readonly entityLabel: string;
  readonly ok: boolean;
  readonly status: number;
  readonly code?: string;
  readonly failedRuleRef?: string;
  readonly rejectionRuleId?: string;
  readonly ruleError?: string;
  readonly message?: string;
}

export function whatIfAttempt(
  result: DispatchResult,
  entityRef: string,
  entityLabel: string,
): WhatIfAttempt {
  if (result.ok)
    return { entityRef, entityLabel, ok: true, status: result.status };
  const { status, code, failedRuleRef, message } = result;
  const rule = result.ruleOutcomes.find(
    ({ ruleRef }) => ruleRef === failedRuleRef,
  );
  const rejected =
    (code === 'guard.rejected' || code === 'invariant.violated') &&
    rule?.value === false &&
    !rule.error;
  return {
    entityRef,
    entityLabel,
    ok: false,
    status,
    code,
    failedRuleRef,
    message,
    ...(rejected && { rejectionRuleId: failedRuleRef }),
    ...(rule?.error && { ruleError: rule.error }),
  };
}

export class WhatIfDispatchError extends Error {
  constructor(
    step: FlowStepTrace,
    readonly attempt: WhatIfAttempt,
  ) {
    super(`${step.ref}: ${attempt.message}`);
  }
}

export interface WhatIfCompletionGap {
  readonly requestId: string;
  readonly ruleId: string;
  readonly deadline: string;
}

export type WhatIfTraceInput = Pick<FlowScenarioTrace, 'steps' | 'fixtures'>;

const stepRef = (step: FlowStepTrace) => step.ref;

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
  const replayable = trace.steps.filter(
    (step) => graph.getEntity(step.entityId)?.category !== 'participant',
  );
  const ancestors = indexAncestors({ ...trace, steps: replayable });
  const followsCurrent = (step: FlowStepTrace) =>
    step.sequence > current.sequence &&
    ancestors(step).steps.some(({ ref }) => ref === current.ref);
  const { steps: upstream, fixtures: upstreamFixtures } = ancestors(current);
  const currentClock = current.asOf;
  if (!currentClock || upstream.some(({ asOf }) => !asOf))
    throw new Error(
      'Instance What-If requires business clocks for its causal steps.',
    );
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
  const model = graph.document;
  const addresses = buildRouteAddresses(model, graph);
  const emptyRuntime = createInteractiveScenarioSession(
    model,
    currentClock,
    graph,
    addresses,
  );
  const seedFixtures = (
    runtime: FulfillmentRuntime,
    fixtures: WhatIfTraceInput['fixtures'],
  ) => {
    const emitted = new Map<string, string>();
    for (const fixture of fixtures) {
      const fact = runtime.seedDomainFact({
        entityRef: fixture.entityId,
        instanceId: storyStepInstanceId(fixture.ref, fixture.values),
        parentRefs: fixture.dependsOn.map((ref) => emitted.get(ref) ?? ref),
        values: fixture.values,
      });
      emitted.set(fixture.ref, fact.instanceId);
    }
    return emitted;
  };
  const { commands } = indexStoryRoutes(model, addresses);
  const preceding = new Map(
    trace.steps.map((step) => [stepRef(step), step.entityId]),
  );
  const dispatchStep = (
    runtime: FulfillmentRuntime,
    emitted: Map<string, string>,
    step: FlowStepTrace,
    values: Readonly<Record<string, unknown>> = step.values,
  ) => {
    const candidates = selectStepRoute(
      step,
      commands.get(step.entityId) ?? [],
      preceding,
    );
    const route = candidates.length === 1 ? candidates[0] : undefined;
    runtime.advanceClock(step.asOf!);
    const result = runtime.dispatch({
      entityRef: step.entityId,
      ...(route && { routeId: route.id }),
      asOf: step.asOf,
      actingRoleRef: step.actorRef,
      parentInstanceIds: step.basedOn.map((ref) => emitted.get(ref) ?? ref),
      injectedInstanceId: storyStepInstanceId(stepRef(step), values),
      ...exampleInputs(graph, step.entityId, values, route),
    });
    if (result.ok) emitted.set(stepRef(step), result.instance.instanceId);
    return result;
  };
  const baseRuntime = emptyRuntime.fork();
  const baseEmitted = seedFixtures(baseRuntime, upstreamFixtures);
  for (const step of upstream) {
    const result = dispatchStep(baseRuntime, baseEmitted, step);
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
    const sample = replayable.find(
      (step) => step.entityId === entityRef && followsCurrent(step),
    );
    const inputs: Record<string, unknown> = {};
    for (const attr of inputsOf(entityRef))
      if (attr.required && sample && Object.hasOwn(sample.values, attr.name))
        inputs[attr.name] = sample.values[attr.name];
    return {
      confirmedAt: currentClock,
      downstreamValues: { [entityRef]: { ...inputs, [name]: value } },
    };
  };
  const inputAttributes = inputsOf(current.entityId);
  const downstreamInputs = new Map(
    expectedItems.map(({ id }) => [id, inputsOf(id)]),
  );
  function* recordedTrials(throughEntity: string, sourceEntity: string) {
    for (const through of replayable) {
      if (
        through.entityId !== throughEntity ||
        !through.asOf ||
        !followsCurrent(through)
      )
        continue;
      const { steps } = ancestors(through);
      // Prefer the latest eligible receipt, keeping the others intact.
      for (let i = steps.length; i >= 0; i--) {
        const source = i === steps.length ? through : steps[i]!;
        if (
          source.entityId === sourceEntity &&
          source.asOf &&
          followsCurrent(source)
        )
          yield { through, source };
      }
    }
  }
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
    const replay = hypothesis.replay;
    const branch = (() => {
      if (!replay) return;
      if (
        hypothesis.values ||
        hypothesis.downstreamValues ||
        hypothesis.confirmedAt ||
        hypothesis.omitProofs
      )
        throw new Error(
          'Recorded and synthetic hypotheses cannot be combined.',
        );
      const through = replayable.find(({ ref }) => ref === replay.through);
      if (!through?.asOf || !followsCurrent(through))
        throw new Error('Replay must follow the current request.');
      const history = ancestors(through);
      const source =
        replay.stepRef === through.ref
          ? through
          : history.steps.find(({ ref }) => ref === replay.stepRef);
      if (
        !source ||
        !followsCurrent(source) ||
        !downstreamInputs.has(source.entityId)
      )
        throw new Error(
          'Replay must override a receipt in the recorded request branch.',
        );
      validateInputs(source.entityId, replay.values);
      return { through, source, history, values: replay.values };
    })();
    const asOf = hypothesis.asOf ?? branch?.through.asOf ?? currentClock;
    if (!isTimestampText(asOf))
      throw new Error('Hypothesis clock must be an RFC 3339 timestamp.');
    const confirmedAt =
      hypothesis.confirmedAt ??
      (hypothesis.omitProofs ? currentClock : undefined);
    if (
      confirmedAt !== undefined &&
      (!isTimestampText(confirmedAt) ||
        Date.parse(confirmedAt) > Date.parse(asOf))
    )
      throw new Error(
        'Hypothetical confirmation must have a valid timestamp at or before the sandbox clock.',
      );
    const dependencies = branch
      ? [...branch.history.steps, branch.through]
      : upstream;
    if (
      dependencies.some(
        ({ asOf: clock }) => !clock || Date.parse(clock) > Date.parse(asOf),
      )
    )
      throw new Error('Hypothesis clock precedes its dependency facts.');

    const runtime = branch ? emptyRuntime.fork() : baseRuntime.fork();
    const emitted = branch
      ? seedFixtures(runtime, branch.history.fixtures)
      : new Map(baseEmitted);
    const ref = stepRef(current);
    const attempts: (DispatchResult & {
      entityRef: string;
      entityLabel: string;
      stepRef?: string;
    })[] = [];
    if (branch) {
      for (const step of dependencies) {
        const values =
          step.ref === branch.source.ref
            ? { ...step.values, ...branch.values }
            : step.values;
        const outcome = dispatchStep(runtime, emitted, step, values);
        if (followsCurrent(step)) {
          attempts.push({
            ...outcome,
            entityRef: step.entityId,
            entityLabel: step.entityLabel,
            stepRef: step.ref,
          });
          if (!outcome.ok) break;
        } else if (!outcome.ok) {
          throw new Error(`${step.ref}: ${outcome.message}`);
        }
      }
    } else {
      const result = dispatchStep(runtime, emitted, current, {
        ...current.values,
        ...hypothesis.values,
      });
      if (!result.ok)
        throw new WhatIfDispatchError(
          current,
          whatIfAttempt(result, current.entityId, current.entityLabel),
        );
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
          parentInstanceIds: [result.instance.instanceId, ...downstreamRefs],
          ...exampleInputs(graph, entity.id, overrides ?? {}),
        });
        attempts.push({
          ...outcome,
          entityRef: entity.id,
          entityLabel: entity.label,
        });
        if (outcome.ok) downstreamRefs.push(outcome.instance.instanceId);
      }
    }
    const instanceId = emitted.get(ref)!;
    runtime.advanceClock(asOf);
    const valuesOf = (step: FlowStepTrace) =>
      runtime.get(emitted.get(step.ref) ?? step.ref)!.values;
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
    recordedTrials,
    upstream: structuredClone([...upstream]),
    upstreamFixtures: structuredClone(upstreamFixtures),
    inputAttributes,
    downstreamInputs,
    expectedItems,
    apply,
  };
}
