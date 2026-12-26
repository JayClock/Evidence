import {
  canonicalStepRef,
  isEvidenceEntity,
  isRoleEntity,
  timeAttributeOf,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';

import {
  createDomainGraph,
  type DomainGraph,
  type FulfillmentPair,
} from '../model/graph.js';
import { zoomableContextForStep } from '../projection/boundaryIndependence.js';
import { completeStructuralStoryTrace } from '../trace/structuralWalkthrough.js';
import type { FlowScenarioTrace, FlowStepTrace } from '../trace/types.js';
import type { FlowReadinessInput } from './flowProgress.js';
import {
  buildStoryFindings,
  createStoryFlowReviewer,
  resolveModelStoryTraces,
  storyGapStatusLabel,
} from './storyAnalysis.js';
import { buildBaselineNarration } from './storyBaselineNarration.js';
import {
  buildStoryDocument,
  businessDate,
  documentReferenceOf,
  storyDocumentReferences,
  storyReceiptSourceOf,
  storyReceiptValue,
} from './storyDocument.js';
import { createStoryFieldTrails } from './storyFieldTrail.js';
import { summarizeStoryReceiptFields } from './storyReceiptSummary.js';
import {
  indexStoryReview,
  projectDisputeEvidenceChain,
  type StoryReviewIndex,
} from './storyReview.js';
import { describeConfirmationRole } from './storyExpectation.js';
import { collectStepSupportingContext } from './storyNarrationContext.js';
import type {
  BusinessStoryProjection,
  DomainActivity,
  StoryFulfillmentRequest,
  NextStepExpectation,
  StoryActSummary,
  StoryReceiptSource,
  StoryScene,
  StoryRoleRef,
} from './types.js';

export interface StoryProjectionResult {
  flow: FlowScenarioTrace;
  projection: BusinessStoryProjection;
}

export interface StoryIndex {
  readonly graph: DomainGraph;
  readonly flows: readonly FlowScenarioTrace[];
  read(flowId: string): StoryProjectionResult;
  step(
    flowId: string,
    stepRef: string,
  ): {
    flow: FlowScenarioTrace;
    step: FlowStepTrace;
  };
}

/** Index trace facts once; narrative and full model checks are not part of indexing. */
export function createStoryIndex(model: DomainModelDocument): StoryIndex {
  const graph = createDomainGraph(model);
  const flows = resolveModelStoryTraces(graph);
  const byId = new Map<string, FlowScenarioTrace>();
  for (const flow of flows)
    if (!byId.has(flow.flowId)) byId.set(flow.flowId, flow);
  const stepsByFlow = new Map<FlowScenarioTrace, Map<string, FlowStepTrace>>();
  const project = storyProjector(graph);
  return {
    graph,
    flows,
    read(flowId) {
      const flow = byId.get(flowId);
      if (!flow) throw new Error('STORY_NOT_FOUND');
      return project(flow);
    },
    step(flowId, stepRef) {
      const flow = byId.get(flowId);
      if (!flow) throw new Error('STEP_NOT_FOUND');
      let steps = stepsByFlow.get(flow);
      if (!steps) {
        steps = new Map();
        for (const step of flow.steps)
          if (!steps.has(step.ref)) steps.set(step.ref, step);
        stepsByFlow.set(flow, steps);
      }
      const step = steps.get(stepRef);
      if (!step) throw new Error('STEP_NOT_FOUND');
      return { flow, step };
    },
  };
}

/** Project a model in strict (CLI) or draft-friendly (editor) mode. */
export function projectModelStories(
  model: DomainModelDocument,
  {
    preferredFlowId,
    targetFlowId,
    strict = false,
    allFlows = false,
    readiness = [],
  }: {
    preferredFlowId?: string;
    targetFlowId?: string;
    strict?: boolean;
    allFlows?: boolean;
    readiness?: readonly FlowReadinessInput[];
  } = {},
) {
  const findings = buildStoryFindings(model);
  if (strict && findings.errors.length)
    throw new Error(findings.errors.join('\n'));
  const graph = createDomainGraph(model);
  const review = createStoryFlowReviewer(graph, findings, readiness);
  const flows = resolveModelStoryTraces(graph)
    .filter(
      ({ flowId }) => targetFlowId === undefined || flowId === targetFlowId,
    )
    .map((flow) => {
      const analysis = review(flow);
      return flow.source === 'structural'
        ? completeStructuralStoryTrace(flow, analysis)
        : { ...flow, ...analysis };
    });
  const primary =
    flows.find(({ flowId }) => flowId === preferredFlowId) ??
    flows.find(
      ({ kind, forkedFrom, journey }) =>
        kind === 'primary' && !forkedFrom && !journey,
    ) ??
    flows[0];
  const project = storyProjector(graph);
  const projected = (allFlows ? flows : primary ? [primary] : []).map(project);
  const selected = projected.find(({ flow }) => flow === primary);
  return {
    flows,
    selected,
    projections: projected.map(({ projection }) => projection),
  };
}

function storyProjector(graph: DomainGraph) {
  const model = graph.document;
  let rulesByTrigger: Map<string | undefined, RuleAST[]> | undefined;
  let review: StoryReviewIndex | undefined;
  return (flow: FlowScenarioTrace): StoryProjectionResult => {
    rulesByTrigger ??= Map.groupBy(
      model.rules,
      (rule) => rule.trigger?.subjectRef,
    );
    const projection = projectStoryFactsWithGraph(flow, graph, rulesByTrigger);
    if (!model.assumptions?.length && !model.disputes?.length) {
      const storyIds = new Set(flow.steps.map(({ storyId }) => storyId));
      const variations = model.stories
        .filter((story) =>
          story.tags?.some(
            (tag) =>
              tag.startsWith('variation:') &&
              storyIds.has(tag.slice('variation:'.length)),
          ),
        )
        .map(({ id, title }) => ({ id, title }));
      return {
        flow,
        projection: {
          ...projection,
          ...(variations.length && { variations }),
        },
      };
    }
    const storyReview = (review ??= indexStoryReview(model, graph));
    const assumptions = new Map(
      flow.steps.flatMap((step) =>
        storyReview
          .ownAssumptions(step.storyId, step.stepId)
          .map((item) => [item.id, item] as const),
      ),
    );
    const stepRefs = new Set(
      flow.steps.map(({ storyId, stepId }) =>
        canonicalStepRef(storyId, stepId),
      ),
    );
    const disputes = (model.disputes ?? [])
      .filter(({ fieldTarget, evidenceChain }) => {
        const target = fieldTarget?.targetStepRef;
        return (
          (target &&
            stepRefs.has(canonicalStepRef(target.storyId, target.stepId))) ||
          evidenceChain.some(({ stepRef: { storyId, stepId } }) =>
            stepRefs.has(canonicalStepRef(storyId, stepId)),
          )
        );
      })
      .map((dispute) => ({
        ...dispute,
        proof: projectDisputeEvidenceChain(storyReview, dispute).map(
          (proof) => {
            const { storyId, stepId } = proof.stepRef;
            const fact = storyReview.steps.get(
              canonicalStepRef(storyId, stepId),
            );
            const field =
              fact &&
              graph.attribute(fact.step.workObjectRef, proof.proofField);
            const display = (value: unknown) => {
              if (value === undefined) return;
              if (proof.proofField === 'asOf' && typeof value === 'string')
                return businessDate(value);
              return (
                field &&
                storyReceiptValue(value, field, field.name, 'referenced')
              );
            };
            return {
              ...proof,
              displayValue: display(proof.value),
              displayClaim: display(proof.proofValue),
            };
          },
        ),
      }));
    return {
      flow,
      projection: {
        ...projection,
        assumptions: [...assumptions.values()],
        disputes,
      },
    };
  };
}

const stepRef = (step: FlowStepTrace) => step.ref;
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
    const providers = graph?.confirmationProvidersOf(socket.id) ?? [];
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

const actorName = ({ actor }: DomainActivity) =>
  actor.instanceName ?? actor.roleLabel;
const activitySentence = (activity: DomainActivity) =>
  `${actorName(activity)}${activity.actionPhrase}`;

// Qualified refs distinguish nested aliases and calls even when they share a display alias.
export const storyActKeyOf = ({ ref }: Pick<FlowStepTrace, 'ref'>) =>
  ref.slice(0, ref.indexOf('#'));

function projectJourneyActs(
  ordered: readonly FlowStepTrace[],
  scenes: ReadonlyMap<number, StoryScene>,
  downstream: ReadonlyMap<FlowStepTrace, FlowStepTrace[]>,
  graph: DomainGraph | undefined,
): StoryActSummary[] {
  const titles = new Map(
    graph?.document.stories.map(({ id, title }) => [id, title]),
  );
  return [...Map.groupBy(ordered, storyActKeyOf)].map(([actKey, steps]) => {
    const first = steps[0]!;
    const handoffTargets = new Set<string>();
    const receipts = steps.filter((step) => {
      const targets = (downstream.get(step) ?? [])
        .map(storyActKeyOf)
        .filter((target) => target !== actKey);
      for (const target of targets) handoffTargets.add(target);
      return targets.length > 0 || step === steps.at(-1);
    });
    return {
      actKey,
      storyId: first.storyId,
      storyTitle: titles.get(first.storyId) ?? first.storyId,
      alias: first.prerequisiteAlias,
      ...(first.instanceLabel && { instanceLabel: first.instanceLabel }),
      contextRef: first.contextRef,
      contextLabel: scenes.get(first.sequence)?.contextLabel,
      root: first.origin === 'local',
      stepIndexes: steps.map(({ sequence }) => sequence),
      keyReceipts: receipts.map(({ sequence, entityLabel }) => {
        const { submittedFields, systemFields } =
          scenes.get(sequence)!.documentCard;
        return {
          label: entityLabel,
          highlights: [...submittedFields, ...systemFields]
            .filter(
              ({ emphasis, isReference }) =>
                emphasis === 'highlight' && !isReference,
            )
            .map(({ label, value }) => `${label} ${value}`),
        };
      }),
      handoffTargets: [...handoffTargets],
    };
  });
}

/** Project the declared scenario without a provider, clock oracle, or cache. */
export const projectStoryFacts = (
  trace: FlowScenarioTrace,
  model?: DomainModelDocument,
): BusinessStoryProjection =>
  projectStoryFactsWithGraph(
    trace,
    model && createDomainGraph(model),
    model && Map.groupBy(model.rules, (rule) => rule.trigger?.subjectRef),
    trace.prefixProgress ?? {
      compiledCount: 0,
      totalCount: trace.steps.length,
    },
  );

function projectStoryFactsWithGraph(
  trace: FlowScenarioTrace,
  graph: DomainGraph | undefined,
  rulesByTrigger:
    | ReadonlyMap<string | undefined, readonly RuleAST[]>
    | undefined,
  prefixProgress = trace.prefixProgress,
): BusinessStoryProjection {
  const source = trace.source ?? 'authored';
  const gapSlots = trace.gapSlots ?? [];
  const gapSlotsBySequence = gapSlots.length
    ? Map.groupBy(gapSlots, ({ stepSequence }) => stepSequence)
    : undefined;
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
  const anchor = fork && resolve(canonicalStepRef(fork.storyId, fork.stepId));
  const reason =
    fork?.reason?.trim() ||
    (fork?.triggerRuleRef && graph?.getRule(fork.triggerRuleRef)?.label);
  const parentStory =
    fork && graph?.document.stories.find(({ id }) => id === fork.storyId);
  const forkOrdinal =
    parentStory &&
    [...parentStory.steps]
      .sort((a, b) => a.sequence - b.sequence)
      .findIndex(({ id }) => id === fork.stepId);
  const branchContext = anchor
    ? `由第 ${forkOrdinal !== undefined && forkOrdinal >= 0 ? forkOrdinal + 1 : anchor.sequence} 步《${anchor.entityLabel}》触发${reason ? `：${reason}` : ''}`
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

  const local = ordered.filter(
    ({ origin }) => trace.journey || origin === 'local',
  );
  const localIndexes = new Map(
    local.map((step, index) => [step.sequence, index + 1]),
  );
  const directlyUsed = new Set(local.flatMap(({ basedOn }) => basedOn));
  const summaries = new Map<
    string,
    {
      storyId: string;
      title: string;
      alias?: string;
      instanceLabel?: string;
      receipts: string[];
      steps: { stepId: string; label: string }[];
    }
  >();
  function summarize(storyId: string, alias?: string, through?: string) {
    const candidates = ordered.filter(
      (step) =>
        step.origin !== 'local' &&
        step.storyId === storyId &&
        step.prerequisiteAlias === alias,
    );
    const last = through
      ? candidates.find(({ stepId }) => stepId === through)
      : candidates.at(-1);
    const keys = candidates.filter(
      (step) => step === last || directlyUsed.has(step.ref),
    );
    if (!keys.length) return;
    summaries.set(alias ?? storyId, {
      storyId,
      title:
        graph?.document.stories.find(({ id }) => id === storyId)?.title ??
        storyId,
      ...(alias && { alias }),
      ...(last?.instanceLabel && { instanceLabel: last.instanceLabel }),
      receipts: [...new Set(keys.map(({ entityLabel }) => entityLabel))],
      steps: keys.map(({ stepId, entityLabel }) => ({
        stepId,
        label: entityLabel,
      })),
    });
  }
  for (const prerequisite of trace.prerequisites ?? [])
    summarize(prerequisite.storyId, prerequisite.alias, prerequisite.stepId);
  if (fork) summarize(fork.storyId, undefined, fork.stepId);
  const requestFacts = (
    step: FlowStepTrace,
    pair: FulfillmentPair | undefined,
  ): StoryFulfillmentRequest => ({
    stepIndex: step.sequence,
    action: pair?.request.fulfillmentAction,
    rightHolder: storyRole(pair?.request.responsibleRoleRef),
    obligor: storyRole(pair?.obligorRoleRef),
  });
  const storyRole = (roleId: string | undefined, instanceName?: string) => {
    const label = roleLabel(roleId);
    return roleId && label
      ? {
          roleId,
          roleLabel: label,
          ...(instanceName && { instanceName }),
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
      if (visited.has(parent)) continue;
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
    for (const { stepIndex } of requests) {
      const observations = observedByRequest.get(stepIndex) ?? [];
      observations.push(step);
      observedByRequest.set(stepIndex, observations);
    }
  }

  const referenceLabel = storyDocumentReferences(ordered, exact);
  const fixturesByRef = new Map(
    (trace.fixtures ?? []).map((fixture) => [fixture.ref, fixture]),
  );
  const fieldTrails =
    graph &&
    ordered.some(
      ({ entityId, entityKind, receiptFields }) =>
        receiptFields ||
        (entityKind === 'fulfillment_confirmation' &&
          rulesByTrigger
            ?.get(entityId)
            ?.some(({ kind }) => kind === 'completion')),
    )
      ? createStoryFieldTrails(
          graph,
          ordered,
          trace.fixtures ?? [],
          rulesByTrigger,
        )
      : undefined;
  const receiptSources = new Map<string, StoryReceiptSource>();
  const priorScenes = new Map<number, StoryScene>();
  const scenes = ordered
    .map((step): StoryScene => {
      const parents = upstream.get(step) ?? [];
      const expectation = nextExpectation(
        step,
        downstream.get(step) ?? [],
        observedByRequest.get(step.sequence) ?? [],
        graph,
        roleLabel,
      );
      const actor = storyRole(step.actorRef, step.actorInstanceName) ?? {
        roleId: '',
        roleLabel: '经办方待明确',
        parties: [],
      };
      const playedRoles = (
        graph?.playedEvidenceRolesOf(step.entityId) ?? []
      ).map(roleRef);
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
      const recipient = storyRole(
        step.targetActorRef,
        step.recipientInstanceName,
      );
      const verb = step.activity;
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
      };
      const prerequisites = parents.flatMap(({ sequence }) => {
        const prior = priorScenes.get(sequence);
        if (!prior) return [];
        return [
          {
            previousStepIndex: sequence,
            previousLocalIndex: localIndexes.get(sequence),
            fromActorLabel: actorName(prior.activity),
            workObjectLabel: prior.activity.workObject.entityLabel,
            businessSummary: activitySentence(prior.activity),
          },
        ];
      });
      const timing = {
        rawIso: step.asOf,
        displayDate: businessDate(step.asOf) ?? '未设演练时点',
      };
      const headline = activitySentence(activity);
      const narration = step.narration?.trim();
      const playedRoleRequests = new Map<string, string[]>();
      if (!narration && fulfillment?.phase === 'confirmation') {
        for (const { stepIndex, viaRole } of fulfillment.requests) {
          const label =
            priorScenes.get(stepIndex)?.activity.workObject.entityLabel;
          if (!viaRole || !label) continue;
          const labels = playedRoleRequests.get(viaRole.roleId) ?? [];
          labels.push(label);
          playedRoleRequests.set(viaRole.roleId, labels);
        }
      }
      const prose =
        source === 'structural'
          ? `${headline}。${parents.length ? `依据 ${parents.map(({ entityLabel }) => `《${entityLabel}》`).join('、')} 与本步的关系。` : ''}此步骤由现有业务关系推导，等待补充故事示例。`
          : narration ||
            buildBaselineNarration(step, {
              preceding: parents,
              timing,
              activity,
              supportingContext:
                graph && collectStepSupportingContext(graph, step.entityId),
              playedRoleRequests,
              graph,
            });
      const stepSlots = gapSlotsBySequence?.get(step.sequence) ?? [];
      const statusLabel =
        prefixProgress || source === 'structural'
          ? storyGapStatusLabel(source, stepSlots, step.asOf)
          : undefined;
      const attributes = graph?.attributesOf(step.entityId) ?? [];
      const rules = new Set(graph?.rulesAffecting(step.entityId));
      for (const rule of rulesByTrigger?.get(step.entityId) ?? [])
        rules.add(rule);
      const isDerived = (attribute: (typeof attributes)[number]) =>
        !!attribute.derivedByRuleRef ||
        attribute.source?.kind === 'capability-output';
      const scene: StoryScene = {
        stepIndex: step.sequence,
        storyId: step.storyId,
        stepId: step.stepId,
        stepRef: step.ref,
        origin: step.origin,
        ...(step.prerequisiteAlias && {
          prerequisiteAlias: step.prerequisiteAlias,
        }),
        ...(step.instanceLabel && { instanceLabel: step.instanceLabel }),
        ...(step.contextRef && {
          contextLabel: graph?.getEntity(step.contextRef)?.label,
        }),
        localStepIndex: localIndexes.get(step.sequence),
        stepHash: step.stepHash,
        timing,
        activity,
        zoomableContextRef:
          graph && zoomableContextForStep(graph, step.entityId),
        engineeringXRay: {
          inputs: attributes
            .filter(
              (attribute) =>
                !isDerived(attribute) &&
                Object.hasOwn(step.values, attribute.name),
            )
            .map(({ name }) => name),
          derived: attributes.filter(isDerived).map(({ name }) => name),
          rules: Array.from(
            rules,
            ({
              id,
              kind,
              label,
              description,
              expression,
              counterexamples,
            }) => ({
              id,
              kind,
              label,
              description,
              expression,
              counterexamples: counterexamples?.filter(
                ({ storyId, atStepId }) =>
                  storyId === step.storyId && atStepId === step.stepId,
              ),
            }),
          ),
        },
        prerequisites,
        gapSlots: stepSlots,
        ...(step.acceptanceStatus !== undefined && {
          acceptanceStatus: step.acceptanceStatus,
        }),
        narrative: {
          headline,
          prose,
          status: narration ? 'recorded' : 'baseline',
        },
        documentCard: {
          ...buildStoryDocument(
            step,
            graph,
            (ref) => referenceLabel(step, ref),
            {
              actorLabel: actorName(activity),
              verb: step.activity,
              isBreach,
              trailFor: fieldTrails?.(step),
              sourceOf: (ref) => {
                const fixture = fixturesByRef.get(ref);
                return (
                  receiptSources.get(ref) ??
                  (fixture && { title: fixture.entityLabel })
                );
              },
            },
          ),
          ...(statusLabel !== undefined && { statusLabel }),
          ...(step.businessChanges && {
            businessChanges: step.businessChanges,
          }),
        },
        ...(expectation ? { expectation } : {}),
      };
      priorScenes.set(scene.stepIndex, scene);
      const receiptSource = storyReceiptSourceOf(step);
      const { primary } = summarizeStoryReceiptFields(scene.documentCard);
      receiptSources.set(
        step.ref,
        primary
          ? {
              ...receiptSource,
              highlight: { label: primary.label, value: primary.value },
            }
          : receiptSource,
      );
      return scene;
    })
    .filter(({ origin }) => trace.journey || origin === 'local');
  const acts = trace.journey
    ? projectJourneyActs(ordered, priorScenes, downstream, graph)
    : undefined;
  return {
    ...(trace.journey && { journey: trace.journey, acts }),
    source,
    ...(prefixProgress && { prefixProgress }),
    gapSlots,
    flowId: trace.flowId,
    primaryContextRef: trace.primaryContextRef,
    primaryContextLabel: trace.primaryContextRef
      ? graph?.getEntity(trace.primaryContextRef)?.label
      : undefined,
    prerequisiteFacts: [...summaries.values()],
    kind: trace.kind,
    forkedFrom: trace.forkedFrom,
    ...(branchContext && { branchContext }),
    storyTitle: trace.flowTitle,
    storySummary:
      scenes.length === 0
        ? '该业务流尚无已声明的业务步骤。'
        : acts
          ? `${acts.length} 幕 · ${scenes.length} 个业务环节`
          : `${scenes.length} 个业务环节：${scenes.map(({ narrative }) => narrative.headline).join(' → ')}`,
    businessGoal: `逐步核对${trace.flowTitle}中的单据流转、经办责任与履约依据。`,
    scenes,
  };
}
