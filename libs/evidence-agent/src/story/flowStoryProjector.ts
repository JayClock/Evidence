import {
  createDomainGraph,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type FulfillmentPair,
} from '@evidence-poc/evidence-model-core';
import {
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isRoleEntity,
  timeAttributeOf,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  buildStoryDocument,
  businessDate,
  documentReferenceOf,
} from './storyDocument.js';
import { describeConfirmationRole } from './storyExpectation.js';
import type {
  BusinessStoryProjection,
  DomainActivity,
  StoryFulfillmentRequest,
  NextStepExpectation,
  StoryScene,
  StoryRoleRef,
} from './types.js';

const stepRef = (step: FlowStepTrace) => `${step.storyId}#${step.stepId}`;
const roleRef = ({
  id,
  label,
}: {
  id: string;
  label: string;
}): StoryRoleRef => ({ roleId: id, roleLabel: label });
const uniqueRole = (refs: readonly (string | undefined)[]) => {
  const ids = new Set(refs);
  return ids.size === 1 ? ids.values().next().value : undefined;
};

const nextExpectation = (
  step: FlowStepTrace,
  successors: readonly FlowStepTrace[],
  observed: readonly FlowStepTrace[],
  graph: DomainGraph | undefined,
  roleLabel: (ref: string | undefined) => string | undefined,
): NextStepExpectation | undefined => {
  const pair = graph?.fulfillmentPair(step.entityId);
  const modeled = pair?.confirmations ?? [];
  const sockets = pair?.confirmationRoles ?? [];
  const confirmations =
    !graph && step.entityKind === 'fulfillment_request'
      ? successors.filter(
          (next) => next.entityKind === 'fulfillment_confirmation',
        )
      : observed;
  const expectsConfirmation = Boolean(
    confirmations.length || modeled.length || sockets.length,
  );
  const next = expectsConfirmation ? confirmations : successors;
  const missingConfirmation =
    step.entityKind === 'fulfillment_request' &&
    step.gaps.some((gap) =>
      /unpaired_request|(?:no|missing|requires?).{0,40}confirmation|confirmation.{0,40}(?:missing|required)/iu.test(
        gap,
      ),
    );
  const needsConfirmation = missingConfirmation && !expectsConfirmation;
  const observedIds = new Set(confirmations.map((step) => step.entityId));
  const modeledRoles = sockets.map((socket) => {
    const providers = (graph?.incoming(socket.id) ?? [])
      .filter((edge) => edge.kind === 'plays_role')
      .map((edge) => graph?.getEntity(edge.sourceRef))
      .filter(isFulfillmentConfirmation);
    const names = providers
      .filter((provider) => observedIds.has(provider.id))
      .map((provider) => provider.label);
    return { label: describeConfirmationRole(socket.label, names), providers };
  });
  const observedRole = uniqueRole(next.map((step) => step.actorRef));
  const modeledRole = modeledRoles.length
    ? (pair?.obligorRoleRef ??
      uniqueRole(
        modeledRoles.flatMap((role) =>
          role.providers.map((provider) => provider.responsibleRoleRef),
        ),
      ))
    : undefined;
  const nextRole = needsConfirmation
    ? undefined
    : (observedRole ??
      modeledRole ??
      (!next.length
        ? uniqueRole(modeled.map((entity) => entity.responsibleRoleRef))
        : undefined));
  const expected = modeledRoles.length
    ? [...modeledRoles, ...modeled].map(({ label }) => label)
    : next.length
      ? next.map(({ entityLabel }) => entityLabel)
      : modeled.map(({ label }) => label);
  const workObjects = [...new Set(expected)];
  if (!workObjects.length && !step.gaps.length) return undefined;
  const entity = graph?.getEntity(step.entityId);
  const deadlineField = isEvidenceEntity(entity)
    ? timeAttributeOf(entity, 'deadline')
    : undefined;
  const deadline = deadlineField ? step.values[deadlineField.name] : undefined;
  const date =
    typeof deadline === 'string' ? businessDate(deadline) : undefined;
  const expectedWorkObject = needsConfirmation
    ? '配套确认单据'
    : workObjects.length
      ? workObjects.join('、')
      : '单据依据与责任约定';
  return {
    assignedToRoleLabel: roleLabel(nextRole) ?? '责任方待明确',
    expectedWorkObject,
    ...(date &&
    (expectsConfirmation ||
      needsConfirmation ||
      (step.entityKind === 'rfp' &&
        next.length &&
        next.every(({ entityKind }) => entityKind === 'proposal')))
      ? { deadlineNotice: `于${date}前` }
      : {}),
    isControlGap: step.gaps.length > 0,
  };
};

const activitySentence = (activity: DomainActivity) =>
  `${activity.actor.roleLabel}${activity.actionPhrase}`;

/** Project the declared scenario without a provider, clock oracle, or cache. */
export const projectStoryFacts = (
  trace: FlowScenarioTrace,
  model?: DomainModelDocument,
): BusinessStoryProjection => {
  const graph = model && createDomainGraph(model);
  const roleLabel = (ref: string | undefined): string | undefined => {
    const role = ref ? graph?.getEntity(ref) : undefined;
    return isRoleEntity(role) ? role.label : ref;
  };
  const ordered = [...trace.steps].sort((a, b) => a.sequence - b.sequence);
  const sequences = new Set<number>();
  const exact = new Map<string, FlowStepTrace>();
  for (const step of ordered) {
    if (
      !Number.isSafeInteger(step.sequence) ||
      step.sequence < 1 ||
      sequences.has(step.sequence)
    )
      throw new Error('Story trace requires unique positive step sequences.');
    sequences.add(step.sequence);
    exact.set(stepRef(step), step);
  }
  const resolve = (ref: string) => exact.get(ref);
  const isBreach = trace.kind === 'breach_branch';
  const fork = isBreach ? trace.forkedFrom : undefined;
  const anchor = fork && resolve(`${fork.storyId}#${fork.stepId}`);
  const reason =
    fork?.reason?.trim() ||
    (fork?.triggerRuleRef && graph?.getRule(fork.triggerRuleRef)?.label);
  const branchContext = anchor
    ? `由第 ${anchor.sequence} 步《${anchor.entityLabel}》触发${reason ? `：${reason}` : ''}`
    : reason;
  const upstream = new Map<FlowStepTrace, FlowStepTrace[]>();
  const downstream = new Map<FlowStepTrace, FlowStepTrace[]>();
  for (const step of ordered) {
    const parents = new Set<FlowStepTrace>();
    for (const ref of step.basedOn) {
      const parent = resolve(ref);
      if (parent && parent.sequence < step.sequence) parents.add(parent);
    }
    upstream.set(
      step,
      [...parents].sort((a, b) => a.sequence - b.sequence),
    );
    for (const parent of parents) {
      const next = downstream.get(parent) ?? [];
      next.push(step);
      downstream.set(parent, next);
    }
  }

  const rejected = new Set(
    ordered.filter((step) => (step.expectedStatus ?? 200) >= 400),
  );
  const requestFacts = (
    step: FlowStepTrace,
    pair: FulfillmentPair | undefined,
  ): StoryFulfillmentRequest => ({
    stepIndex: step.sequence,
    action: pair?.request.fulfillmentAction,
    rightHolder: storyRole(pair?.request.responsibleRoleRef),
    obligor: storyRole(pair?.obligorRoleRef),
  });
  const storyRole = (roleId: string | undefined) => {
    const label = roleLabel(roleId);
    return roleId && label
      ? {
          roleId,
          roleLabel: label,
          parties: (graph?.partiesOfRole(roleId) ?? []).map(
            ({ id, label }) => ({ partyId: id, partyLabel: label }),
          ),
        }
      : undefined;
  };
  const confirmationRequests = (step: FlowStepTrace) => {
    const playedRoles = graph?.playedEvidenceRolesOf(step.entityId) ?? [];
    const pending = [...(upstream.get(step) ?? [])];
    const visited = new Set<FlowStepTrace>();
    const byRequest = new Map<string, StoryFulfillmentRequest[]>();
    while (pending.length) {
      const parent = pending.pop()!;
      if (visited.has(parent) || rejected.has(parent)) continue;
      visited.add(parent);
      pending.push(...(upstream.get(parent) ?? []));
      const pair = graph?.fulfillmentPair(parent.entityId);
      if (!pair) continue;
      const direct = pair.confirmations.some(({ id }) => id === step.entityId);
      const via =
        !direct &&
        playedRoles.find((role) =>
          pair.confirmationRoles.some(({ id }) => id === role.id),
        );
      if (!direct && !via) continue;
      const instances = byRequest.get(parent.entityId) ?? [];
      instances.push({
        ...requestFacts(parent, pair),
        ...(via && { viaRole: roleRef(via) }),
      });
      byRequest.set(parent.entityId, instances);
    }
    // A shared confirmation can cover multiple request types, never an ambiguous instance.
    return [...byRequest.values()]
      .flatMap((instances) => (instances.length === 1 ? instances : []))
      .sort((a, b) => a.stepIndex - b.stepIndex);
  };

  // Read both ends of the handoff from the same accepted, causal match.
  const requestsByConfirmation = new Map<
    FlowStepTrace,
    StoryFulfillmentRequest[]
  >();
  const observedByRequest = new Map<number, FlowStepTrace[]>();
  for (const step of ordered) {
    if (step.entityKind !== 'fulfillment_confirmation') continue;
    const requests = confirmationRequests(step);
    requestsByConfirmation.set(step, requests);
    if (rejected.has(step)) continue;
    for (const { stepIndex } of requests) {
      const observations = observedByRequest.get(stepIndex) ?? [];
      observations.push(step);
      observedByRequest.set(stepIndex, observations);
    }
  }

  // Raw document numbers are usable links only when they identify one preceding step.
  const priorByNumber = new Map<string, FlowStepTrace | null>();
  const priorScenes = new Map<number, StoryScene>();
  const scenes = ordered.map((step): StoryScene => {
    const parents = upstream.get(step) ?? [];
    const expectation = nextExpectation(
      step,
      (downstream.get(step) ?? []).filter((next) => !rejected.has(next)),
      observedByRequest.get(step.sequence) ?? [],
      graph,
      roleLabel,
    );
    const actor = storyRole(step.actorRef) ?? {
      roleId: '',
      roleLabel: '经办方待明确',
      parties: [],
    };
    const playedRoles = (graph?.playedEvidenceRolesOf(step.entityId) ?? []).map(
      roleRef,
    );
    const fulfillment: DomainActivity['fulfillment'] =
      step.entityKind === 'fulfillment_request'
        ? {
            phase: 'request',
            requests: [
              requestFacts(step, graph?.fulfillmentPair(step.entityId)),
            ],
          }
        : step.entityKind === 'fulfillment_confirmation'
          ? {
              phase: 'confirmation',
              requests: requestsByConfirmation.get(step) ?? [],
            }
          : undefined;
    const recipient = storyRole(step.targetActorRef);
    const rejectedExample = rejected.has(step);
    const verb = `${rejectedExample ? '尝试' : ''}${step.activity}`;
    const referenceCode = documentReferenceOf(step);
    const activity: DomainActivity = {
      actor,
      verb,
      actionPhrase: `${verb}《${step.entityLabel}》`,
      ...(fulfillment ? { fulfillment } : {}),
      workObject: {
        entityId: step.entityId,
        entityLabel: step.entityLabel,
        entityKind: step.entityKind,
        playedRoles,
        ...(referenceCode ? { referenceCode } : {}),
      },
      ...(recipient ? { recipient } : {}),
      ...(rejectedExample ? { rejectedExample: true } : {}),
    };
    const prerequisites = parents.flatMap(({ sequence }) => {
      const prior = priorScenes.get(sequence);
      if (!prior) return [];
      return [
        {
          previousStepIndex: sequence,
          fromActorLabel: prior.activity.actor.roleLabel,
          workObjectLabel: prior.activity.workObject.entityLabel,
          businessSummary: `${activitySentence(prior.activity)}${prior.activity.rejectedExample ? '（该情形预期不予受理）' : ''}`,
        },
      ];
    });
    const timing = {
      rawIso: step.asOf,
      displayDate: businessDate(step.asOf) ?? '业务时点待明确',
    };
    const preceding = prerequisites
      .map(
        ({ previousStepIndex, fromActorLabel, workObjectLabel }) =>
          `第 ${previousStepIndex} 步${fromActorLabel === '经办方待明确' ? '的' : `中${fromActorLabel}经手的`}《${workObjectLabel}》`,
      )
      .join('、');
    const headline = activitySentence(activity);
    const narration = step.narration?.trim();
    const prose =
      narration ||
      [
        preceding && `本环节承接${preceding}。`,
        `${timing.displayDate}，${headline}。${rejectedExample ? '该情形预期不予受理。' : ''}`,
        playedRoles.length > 0 &&
          !rejectedExample &&
          `该单据同时作为${playedRoles.map(({ roleLabel }) => `《${roleLabel}》`).join('、')}。`,
      ]
        .filter(Boolean)
        .join('\n\n');
    const scene: StoryScene = {
      stepIndex: step.sequence,
      storyId: step.storyId,
      stepId: step.stepId,
      inherited: step.inherited,
      stepHash: step.stepHash,
      timing,
      activity,
      prerequisites,
      narrative: {
        headline,
        prose,
        status: narration ? 'recorded' : 'baseline',
      },
      documentCard: buildStoryDocument(
        step,
        graph,
        (ref) => {
          const linked = resolve(ref) ?? priorByNumber.get(ref);
          return linked && linked.sequence < step.sequence
            ? `《${linked.entityLabel}》`
            : undefined;
        },
        { actorLabel: actor.roleLabel, verb: step.activity, isBreach },
      ),
      ...(expectation && !rejectedExample ? { expectation } : {}),
    };
    if (!rejectedExample) {
      for (const number of new Set([step.values.id, step.values.ref])) {
        if (typeof number === 'string' && number)
          priorByNumber.set(number, priorByNumber.has(number) ? null : step);
      }
    }
    priorScenes.set(scene.stepIndex, scene);
    return scene;
  });
  return {
    flowId: trace.flowId,
    kind: trace.kind,
    forkedFrom: trace.forkedFrom,
    ...(branchContext && { branchContext }),
    storyTitle: trace.flowTitle,
    storySummary:
      scenes.length === 0
        ? '该业务流尚无已声明的业务步骤。'
        : `${scenes.length} 个业务环节：${scenes.map(({ narrative }) => narrative.headline).join(' → ')}`,
    businessGoal: `逐步核对${trace.flowTitle}中的单据流转、经办责任与履约依据。`,
    scenes,
  };
};
