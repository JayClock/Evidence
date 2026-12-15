import {
  canonicalStepRef,
  equalJsonData,
  type Assumption,
  type DisputePlayback,
  type DomainModelDocument,
} from '@evidence/schema';
import { createDomainGraph } from '../model/graph.js';

export function pendingAssumptionsOf(model: DomainModelDocument) {
  return (model.assumptions ?? [])
    .filter(({ status }) => status === 'ai_assumed')
    .map(({ id, summary, impact, targetRefs }) => ({
      id,
      summary,
      impact,
      storyIds: [
        ...new Set([
          ...targetRefs.map(({ storyId }) => storyId),
          ...model.stories
            .filter(({ assumptionRefs }) => assumptionRefs?.includes(id))
            .map(({ id }) => id),
        ]),
      ].sort(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export type PendingAssumption = ReturnType<typeof pendingAssumptionsOf>[number];

/** Indexes the review records against authored facts, before journey expansion. */
export function indexStoryReview(
  model: DomainModelDocument,
  graph = createDomainGraph(model),
) {
  const steps = new Map(
    model.stories.flatMap((story) =>
      story.steps.map(
        (step) =>
          [canonicalStepRef(story.id, step.id), { story, step }] as const,
      ),
    ),
  );
  const byStory = new Map<string, Assumption[]>();
  for (const assumption of model.assumptions ?? []) {
    const targetIds = new Set(
      assumption.targetRefs.map(({ storyId }) => storyId),
    );
    for (const story of model.stories) {
      if (
        !targetIds.has(story.id) &&
        !story.assumptionRefs?.includes(assumption.id)
      )
        continue;
      const records = byStory.get(story.id) ?? [];
      records.push(assumption);
      byStory.set(story.id, records);
    }
  }
  const rulesOf = (entityId: string) => graph.rulesAffecting(entityId);
  const ownAssumptions = (
    storyId: string,
    stepId: string,
  ): readonly Assumption[] => {
    const fact = steps.get(canonicalStepRef(storyId, stepId));
    if (!fact) return [];
    const entityId = fact.step.workObjectRef;
    return (byStory.get(storyId) ?? []).filter((assumption) => {
      const targets = assumption.targetRefs.filter(
        (target) => target.storyId === storyId,
      );
      return (
        targets.length === 0 ||
        targets.some((target) => {
          if (target.stepId !== undefined) return target.stepId === stepId;
          if (!target.entityIds?.length && !target.ruleIds?.length) return true;
          return (
            target.entityIds?.includes(entityId) ||
            rulesOf(entityId).some(({ id }) => target.ruleIds?.includes(id))
          );
        })
      );
    });
  };
  return { steps, ownAssumptions };
}

type ReviewIndex = ReturnType<typeof indexStoryReview>;

/** Read the proof value from the actual rehearsal receipt. */
export function projectDisputeEvidenceChain(
  index: ReviewIndex,
  dispute: DisputePlayback,
) {
  return dispute.evidenceChain.map((item) => {
    const fact = index.steps.get(
      canonicalStepRef(item.stepRef.storyId, item.stepRef.stepId),
    );
    const value =
      item.proofField === 'asOf'
        ? fact?.step.asOf
        : fact?.step.values[item.proofField];
    return {
      ...item,
      value,
      status:
        value === undefined
          ? ('missing' as const)
          : item.proofValue === undefined ||
              equalJsonData(value, item.proofValue)
            ? ('supported' as const)
            : ('different' as const),
    };
  });
}
