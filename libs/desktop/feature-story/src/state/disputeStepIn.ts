import type { DisputePlayback } from '@evidence/schema';

/** Field disputes belong to their field. Other disputes follow the first visible item of evidence. */
export function disputeStepIn<Step extends { storyId: string; stepId: string }>(
  steps: readonly Step[],
  { fieldTarget, evidenceChain }: DisputePlayback,
): Step | undefined {
  const refs = fieldTarget
    ? [fieldTarget.targetStepRef]
    : evidenceChain.map(({ stepRef }) => stepRef);
  for (const ref of refs) {
    const step = steps.find(
      ({ storyId, stepId }) => storyId === ref.storyId && stepId === ref.stepId,
    );
    if (step) return step;
  }
  return undefined;
}
