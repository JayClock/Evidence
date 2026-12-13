import type { DomainModelDocument } from '../model/document.js';
import { addIssue, type IssueContext, type ModelIndex } from './modelIndex.js';

export function validateStoryReview(
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
  ids: Set<string>,
): void {
  const steps = new Map(
    document.stories.map((story) => [
      story.id,
      new Set(story.steps.map(({ id }) => id)),
    ]),
  );
  const check = (
    ok: boolean,
    ref: string,
    path: (string | number)[],
    id: string,
  ) => {
    if (!ok)
      addIssue(
        ctx,
        'story.reviewReference',
        path,
        `Invalid review reference '${ref}'.`,
        id,
      );
  };
  const checkTarget = (
    { storyId, stepId }: { storyId: string; stepId?: string },
    path: (string | number)[],
    id: string,
  ) => {
    check(steps.has(storyId), storyId, [...path, 'storyId'], id);
    if (stepId !== undefined)
      check(
        steps.get(storyId)?.has(stepId) === true,
        stepId,
        [...path, 'stepId'],
        id,
      );
  };
  for (const collection of ['assumptions', 'disputes'] as const) {
    for (const [i, { id }] of (document[collection] ?? []).entries()) {
      if (ids.has(id))
        addIssue(
          ctx,
          'id.duplicate',
          [collection, i, 'id'],
          `duplicate id '${id}' across model sources.`,
          id,
        );
      ids.add(id);
    }
  }
  const assumptions = new Map(
    (document.assumptions ?? []).map((item) => [item.id, item]),
  );
  for (const [i, assumption] of (document.assumptions ?? []).entries()) {
    for (const [j, target] of assumption.targetRefs.entries()) {
      const path = ['assumptions', i, 'targetRefs', j];
      checkTarget(target, path, assumption.id);
      for (const [k, id] of (target.entityIds ?? []).entries())
        check(
          index.entities.has(id),
          id,
          [...path, 'entityIds', k],
          assumption.id,
        );
      for (const [k, id] of (target.ruleIds ?? []).entries())
        check(index.rules.has(id), id, [...path, 'ruleIds', k], assumption.id);
    }
  }
  for (const [i, story] of document.stories.entries()) {
    const seen = new Set<string>();
    for (const [j, id] of (story.assumptionRefs ?? []).entries()) {
      check(
        assumptions.has(id) && !seen.has(id),
        id,
        ['stories', i, 'assumptionRefs', j],
        story.id,
      );
      seen.add(id);
    }
  }
  for (const [i, dispute] of (document.disputes ?? []).entries()) {
    if (dispute.fieldTarget)
      checkTarget(
        dispute.fieldTarget.targetStepRef,
        ['disputes', i, 'fieldTarget', 'targetStepRef'],
        dispute.id,
      );
    for (const [j, item] of dispute.evidenceChain.entries())
      checkTarget(
        item.stepRef,
        ['disputes', i, 'evidenceChain', j, 'stepRef'],
        dispute.id,
      );
  }
}
