import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

export function rejectionStoriesOf(document: DomainModelDocument) {
  const stories = new Map(document.stories.map((story) => [story.id, story]));
  const labels = new Map(document.entities.map(({ id, label }) => [id, label]));
  const rules = new Map(document.rules.map(({ id, label }) => [id, label]));
  return document.stories.flatMap((story) => {
    if (story.kind !== 'negative') return [];
    const { forkedFrom } = story;
    const parent = forkedFrom && stories.get(forkedFrom.storyId);
    const anchorStep = parent?.steps.find(
      ({ id }) => id === forkedFrom?.stepId,
    );
    const reason =
      forkedFrom?.reason ??
      (forkedFrom?.triggerRuleRef && rules.get(forkedFrom.triggerRuleRef));
    const anchor =
      parent && anchorStep
        ? `自「${parent.title}」第 ${anchorStep.sequence} 步分叉`
        : undefined;
    return [
      {
        id: story.id,
        title: story.title,
        description: story.description,
        forkedFrom,
        branchContext: [anchor, reason].filter(Boolean).join(' · '),
        steps: story.steps
          .toSorted((a, b) => a.sequence - b.sequence)
          .map((step) => {
            const error =
              step.expect?.['$.code'] ??
              step.expect?.['$["code"]'] ??
              step.expect?.capabilityError?.errorCode ??
              step.expect?.['$.error'];
            return {
              id: step.id,
              sequence: step.sequence,
              narration:
                step.narration ??
                `${labels.get(step.actorRef) ?? step.actorRef}${step.activity}《${labels.get(step.workObjectRef) ?? step.workObjectRef}》。`,
              expectedStatus: step.expectedStatus,
              errorCode: typeof error === 'string' ? error : undefined,
            };
          }),
      },
    ];
  });
}

export type RejectionStory = ReturnType<typeof rejectionStoriesOf>[number];
