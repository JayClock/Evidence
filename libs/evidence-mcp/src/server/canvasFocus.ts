import {
  analyzeEntityFocusFacts,
  buildKeyDataLedger,
  createDomainGraph,
  projectModelStories,
  indexStoryReview,
  projectDisputeEvidenceChain,
  type FlowGapKind,
} from '@evidence/model-core';
import {
  describeSelectionContext,
  type ModelSelection,
  type StoryReviewFocus,
} from '@evidence/model-session/contracts';
import {
  canonicalStepRef,
  isContextEntity,
  isCapabilityRole,
  isEvidenceEntity,
  isParticipantEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import type { McpAppState } from '../types.js';
import type { FlowCandidate } from './flowLookup.js';
import { suggestNextQuestion } from './suggestNextQuestion.js';

const operatorsByGap = {
  missing_role: ['upsert_entities'],
  missing_confirmation: ['upsert_entities'],
  missing_time_attribute: ['upsert_entities'],
  missing_as_of: ['upsert_stories'],
  missing_data_source: ['trace_evidence'],
  missing_required_value: ['upsert_stories'],
  invalid_example_attribute: ['upsert_stories'],
  missing_breach: ['grow_fulfillment'],
  unbound_route: [],
  missing_causal_dependency: ['upsert_stories'],
  unresolvable_derivation: ['trace_evidence'],
} as const satisfies Record<FlowGapKind, readonly string[]>;

export const gapSlotKinds = Object.keys(operatorsByGap) as FlowGapKind[];

export interface GapSlotFocus {
  flowId: string;
  stepSequence: number;
  entityId: string;
  kind: keyof typeof operatorsByGap;
}

const result = (value: unknown) => ({ value, text: JSON.stringify(value) });

type CanvasFocus =
  | {
      mode: 'current';
      selection: ModelSelection;
      reviewRequest?: McpAppState['reviewRequest'];
      storyReviewFocus?: StoryReviewFocus;
    }
  | { mode: 'entities'; nodeRefs: string[] }
  | { mode: 'relationship'; edgeRef: string }
  | { mode: 'gap_slot'; gapSlotFocus: GapSlotFocus }
  | { mode: 'story_review'; storyReviewFocus: StoryReviewFocus };

const storyCandidateLimit = 10;
const storyStepCandidateLimit = 10;

type FocusStoryStep = {
  stepId: string;
  sequence: number;
  activity: string;
  asOf?: string;
  instanceId?: string;
  targetStepRef?: string;
};

type FocusStoryCandidate = Pick<FlowCandidate, 'type' | 'title' | 'read'> & {
  storyId: string;
  contextRef: string;
  steps: FocusStoryStep[];
  stepTotal: number;
};

function relatedStoryContext(document: DomainModelDocument, entityId: string) {
  const storyCandidates: FocusStoryCandidate[] = [];
  let storyCandidateTotal = 0;
  for (const stories of [document.stories, document.domainStories]) {
    if (!stories) continue;
    for (const story of stories) {
      let steps: FocusStoryStep[] | undefined;
      let stepTotal = 0;
      for (const [index, step] of story.steps.entries()) {
        const fulfillment = 'workObjectRef' in step;
        if ((fulfillment ? step.workObjectRef : step.entityRef) !== entityId)
          continue;
        stepTotal++;
        if (storyCandidates.length === storyCandidateLimit) break;
        if (stepTotal > storyStepCandidateLimit) continue;
        const instanceId = step.values.id;
        (steps ??= []).push({
          stepId: step.id,
          sequence: fulfillment ? step.sequence : index + 1,
          activity: fulfillment ? step.activity : step.operation,
          ...(step.asOf !== undefined && { asOf: step.asOf }),
          ...(typeof instanceId === 'string' && instanceId && { instanceId }),
          ...(!fulfillment &&
            step.targetStepRef && {
              targetStepRef: step.targetStepRef,
            }),
        });
      }
      if (!stepTotal) continue;
      storyCandidateTotal++;
      if (!steps) continue;
      const fulfillment = story.type === 'story';
      const type = fulfillment ? 'story' : 'domainStory';
      storyCandidates.push({
        type,
        storyId: story.id,
        title: story.title,
        contextRef: fulfillment ? story.primaryContextRef : story.contextRef,
        steps,
        stepTotal,
        read: {
          tool: 'inspect_story',
          arguments: {
            storyId: story.id,
            type,
            includeResolvedSteps: false,
            includeDrift: false,
          },
        },
      });
    }
  }
  return storyCandidateTotal
    ? { storyCandidates, storyCandidateTotal }
    : undefined;
}

export function canvasFocus(
  document: DomainModelDocument,
  focus: CanvasFocus,
  whatIf?: McpAppState['whatIf'],
  readiness?: McpAppState['storyReadiness'],
) {
  const reviewRequest =
    focus.mode === 'current' ? focus.reviewRequest : undefined;
  const storyReviewFocus =
    focus.mode === 'current' || focus.mode === 'story_review'
      ? focus.storyReviewFocus
      : undefined;
  const gapSlotFocus =
    focus.mode === 'gap_slot' ? focus.gapSlotFocus : undefined;
  const graph = createDomainGraph(document);
  if (reviewRequest) {
    const review = indexStoryReview(document, graph);
    if (reviewRequest.kind === 'assumption') {
      const assumption = document.assumptions?.find(
        ({ id }) => id === reviewRequest.resolution.id,
      );
      const impacted =
        assumption &&
        [...review.steps.values()]
          .filter(({ story, step }) =>
            review
              .ownAssumptions(story.id, step.id)
              .some(({ id }) => id === assumption.id),
          )
          .map(({ story, step }) => ({
            storyId: story.id,
            step,
            rules: graph.rulesAffecting(step.workObjectRef),
          }));
      return result({ reviewRequest, assumption, impacted });
    }
    if (reviewRequest.kind === 'dispute') {
      const { targetStepRef, fieldName } = reviewRequest;
      if (targetStepRef && fieldName) {
        const fact = review.steps.get(
          canonicalStepRef(targetStepRef.storyId, targetStepRef.stepId),
        );
        const entity = fact && graph.getEntity(fact.step.workObjectRef);
        return result({
          reviewRequest,
          step: fact?.step,
          entity,
          challenger: fact?.step.targetActorRef
            ? graph.getEntity(fact.step.targetActorRef)
            : undefined,
          field: entity?.attributes?.find(({ name }) => name === fieldName),
          value: review.sampleValue(
            targetStepRef.storyId,
            targetStepRef.stepId,
            fieldName,
          ),
        });
      }

      const dispute = document.disputes?.find(
        ({ id }) => id === reviewRequest.disputeId,
      );
      return result({
        reviewRequest,
        dispute,
        proof: dispute && projectDisputeEvidenceChain(review, dispute),
      });
    }
    const story = document.stories.find(
      ({ id }) => id === reviewRequest.storyId,
    );
    return result({
      reviewRequest,
      story,
      sourceStoryTitle: story?.title,
      reviewGuidance:
        '保留原主线独立回放与合同履约独立审阅；没有同修订回放结果时，不声称已复跑。',
      observationLookup:
        '在写入第二例子前，按目标上下文调用 search_model_entities 查看 requiredStepObservations；这些是模拟服务输出而非调用输入。',
      recommendedOperator: reviewRequest.comparisonFlowId
        ? 'upsert_stories'
        : 'spawn_variation_story',
      comparison:
        reviewRequest.comparisonFlowId &&
        projectModelStories(document, {
          targetFlowId: reviewRequest.comparisonFlowId,
        }).selected?.projection,
    });
  }
  if (storyReviewFocus) {
    const { selected } = projectModelStories(document, {
      targetFlowId: storyReviewFocus.flowId,
    });
    if (!selected || selected.flow.source === 'structural')
      return {
        ...result({ storyReviewFocus, stale: true }),
        text: '所审阅的故事或旅程已不存在，请重新打开。',
        isError: true,
      };
    const { flow, projection } = selected;
    const byRef = new Map(flow.steps.map((step) => [step.ref, step]));
    const { entries } = buildKeyDataLedger(document);
    const ledger = new Map<string, (typeof entries)[number][]>();
    for (const entry of entries) {
      const fields = ledger.get(entry.entityRef) ?? [];
      fields.push(entry);
      ledger.set(entry.entityRef, fields);
    }
    const comments = storyReviewFocus.comments.map((comment) => {
      const matches = flow.steps.filter(
        ({ storyId, stepId, entityId }) =>
          storyId === comment.storyId &&
          stepId === comment.stepId &&
          entityId === comment.workObjectRef,
      );
      const step =
        matches.find(({ sequence }) => sequence === comment.stepSequence) ??
        (matches.length === 1 ? matches[0] : undefined);
      if (!step) return { ...comment, stale: true };
      const scene = projection.scenes.find(
        ({ stepIndex }) => stepIndex === step.sequence,
      );
      const entity = graph.getEntity(step.entityId);
      return {
        ...comment,
        step,
        entity,
        field: entity?.attributes?.find(
          ({ name }) => name === comment.fieldName,
        ),
        narration: scene?.narrative,
        keyData: ledger.get(step.entityId) ?? [],
        rules: graph.rulesAffecting(step.entityId),
        upstream: step.basedOn.map((ref) => byRef.get(ref) ?? ref),
        downstream: flow.steps.filter(({ basedOn }) =>
          basedOn.includes(step.ref),
        ),
      };
    });
    return result({
      storyReviewFocus: {
        ...storyReviewFocus,
        title: projection.storyTitle,
        comments,
      },
    });
  }
  const missing = (ref: string) => ({
    ...result({ ref, missing: true }),
    text: `选区对象 ${ref} 已不存在，请重新选择。`,
    isError: true,
  });
  const gapFlow =
    gapSlotFocus &&
    projectModelStories(document, {
      targetFlowId: gapSlotFocus.flowId,
      readiness,
    }).flows[0];
  const gapStep =
    gapFlow &&
    gapFlow.steps.find(
      ({ sequence }) => sequence === gapSlotFocus?.stepSequence,
    );
  const slot =
    gapSlotFocus &&
    gapFlow?.gapSlots?.find(
      ({ stepSequence, entityId, kind }) =>
        stepSequence === gapSlotFocus.stepSequence &&
        entityId === gapSlotFocus.entityId &&
        kind === gapSlotFocus.kind,
    );
  if (gapSlotFocus && (!gapStep || !slot))
    return {
      ...result({ gapSlotFocus, stale: true }),
      text: '业务流步骤已变化，请重新选择缺口。',
      isError: true,
    };
  const nodeRefs =
    focus.mode === 'entities'
      ? focus.nodeRefs
      : gapSlotFocus && [gapSlotFocus.entityId];
  const selection: ModelSelection =
    focus.mode === 'current'
      ? focus.selection
      : focus.mode === 'relationship'
        ? { kind: 'relationship', edgeId: focus.edgeRef }
        : nodeRefs?.length
          ? {
              kind: 'entities',
              nodeIds: nodeRefs,
              primaryId: nodeRefs[0]!,
              attributeName: null,
            }
          : { kind: 'none' };
  const { kind, ...description } = describeSelectionContext(graph, selection);
  if (
    kind === 'relationship' &&
    'missingRef' in description &&
    description.missingRef
  )
    return missing(description.missingRef);
  if ('missingRefs' in description && description.missingRefs?.[0])
    return missing(description.missingRefs[0]);
  if (kind === 'relationship' || kind === 'entities') {
    const { missingRefs: _missingRefs, ...context } = description;
    return result({ selection, ...context });
  }
  const details = 'details' in description ? description.details : undefined;
  const entity = details?.entity;
  const contextRef =
    'entities' in description
      ? description.entities?.[0]?.contextRef
      : undefined;
  const ref = entity?.id ?? null;
  const evidences = document.entities.filter(isEvidenceEntity);
  const keyData =
    ref === null
      ? []
      : buildKeyDataLedger(document).entries.filter(
          (entry) => entry.entityRef === ref,
        );
  const facts =
    ref === null ? null : analyzeEntityFocusFacts(graph, ref, keyData);
  const suggestedNextStep = facts && suggestNextQuestion(facts);

  const context = {
    selection,
    ...(entity && !gapSlotFocus && relatedStoryContext(document, entity.id)),
    ...(gapSlotFocus &&
      gapFlow &&
      slot &&
      gapStep && {
        gapSlotFocus: {
          ...gapSlotFocus,
          category: slot.category,
          storyId: gapStep.storyId,
          stepId: gapStep.stepId,
          status: gapStep.acceptanceStatus,
          source: gapFlow.source,
          suggestedOperators: operatorsByGap[slot.kind],
        },
      }),
    ...(details && {
      attributeName: details.attributeName,
      context: details.context,
      incomingRelations: details.incomingRelations,
      outgoingRelations: details.outgoingRelations,
      derivationRules: details.derivationRules,
      fulfillmentPair: details.fulfillmentPair,
    }),
    ...(whatIf?.request.id === ref && { whatIf }),
    entity:
      entity === undefined
        ? null
        : {
            ...entity,
            ...(isCapabilityRole(entity) && {
              capabilities: entity.capabilities ?? [],
              capabilityBindings: details?.capabilityBindings,
            }),
            ...(contextRef !== undefined && { contextRef }),
          },
    flowReadiness: facts && {
      stage: facts.stage,
      context: facts.context,
      contract: facts.contract,
      parties: facts.parties,
      negotiationRounds: facts.negotiationRounds,
      channelResponses: facts.channelResponses,
      fulfillments: facts.fulfillments,
      subjectMatters: facts.subjectMatters,
      isTerminalHandoff: facts.isTerminalHandoff,
      externalConfirmations: facts.externalConfirmations,
      socketRoleRefs: facts.socketRoleRefs,
      ...(suggestedNextStep && { suggestedNextStep }),
    },
    keyData,
    evidences: evidences.map((evidence) => ({
      id: evidence.id,
      label: evidence.label,
      stage: graph.evidenceStageOf(evidence) ?? null,
    })),
    participants: document.entities
      .filter(isParticipantEntity)
      .map(({ id, label, kind, contextRef }) => ({
        id,
        label,
        kind,
        contextRef,
      })),
    contexts: document.entities
      .filter(isContextEntity)
      .map(({ id, label, kind }) => ({ id, label, kind })),
  };
  return result(context);
}
