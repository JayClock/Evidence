import { useLiveChain } from '@evidence/desktop-feature-canvas';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { StoryPlaybackController } from '@evidence/desktop-feature-story';
import type { FlowPrefixProgress } from '@evidence/model-core';

export type ChainReadiness =
  | 'executable'
  | 'beyond_frontier'
  | 'uncompiled_story'
  | 'structural_only';

export interface ActiveChainTarget {
  sequence: number;
  ref: string;
  entityId: string;
}

export function useActiveChainStep({
  analysis,
  flowId,
  target,
  domain,
  story,
}: {
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  target?: ActiveChainTarget;
  domain?: boolean;
  story: StoryPlaybackController;
}) {
  const { snapshot } = useLiveChain();
  const activeFlow = !domain
    ? analysis?.storyFlows.find(({ storyId }) => storyId === flowId)
    : undefined;
  const activeBinding = target
    ? activeFlow?.steps.find(
        ({ ref, sequence }) =>
          ref === target.ref && sequence === target.sequence,
      )
    : activeFlow?.steps[0];
  const readiness = analysis?.storyReadiness?.find(
    ({ storyId }) => storyId === flowId,
  );
  const projection =
    !story.stale && story.projection?.flowId === flowId
      ? story.projection
      : undefined;
  const projectedProgress = projection?.prefixProgress;
  const progress: FlowPrefixProgress | undefined =
    readiness &&
    !(
      readiness.compiledPrefixLength === 0 &&
      projectedProgress?.compiledCount === 0 &&
      projectedProgress.frontierCategory !== undefined
    )
      ? {
          compiledCount: readiness.compiledPrefixLength,
          totalCount: readiness.totalSteps,
          frontierStepSequence: readiness.frontierStepSequence,
          frontierCategory: readiness.frontierCategory,
          modelingReadyPrefixLength: readiness.modelingReadyPrefixLength,
          rehearsalRange: projectedProgress?.rehearsalRange,
        }
      : projectedProgress;
  const sequence = target?.sequence ?? activeBinding?.sequence;
  const ref = target?.ref ?? activeBinding?.ref;
  const targetReadiness = readiness?.steps.find(
    ({ stepSequence }) => stepSequence === sequence,
  );
  const frontier = progress?.frontierStepSequence;
  const atOrBeyondFrontier = targetReadiness
    ? targetReadiness.status !== 'compiled'
    : !!(
        activeFlow &&
        sequence !== undefined &&
        frontier !== undefined &&
        sequence >= frontier
      );
  // A different occurrence of the same object is never a substitute for a pinned step.
  const step = !atOrBeyondFrontier
    ? ref
      ? snapshot?.steps.find((step) => step.ref === ref)
      : snapshot?.steps[0]
    : undefined;
  const readinessKind: ChainReadiness = step
    ? 'executable'
    : !flowId
      ? 'structural_only'
      : !domain &&
          analysis?.storyReadiness &&
          (readiness?.compiledPrefixLength ?? 0) === 0
        ? 'uncompiled_story'
        : 'beyond_frontier';
  return {
    step,
    targetKey: ref,
    readinessKind,
    progress,
    atOrBeyondFrontier,
    frontierGaps: [
      ...(projection?.gapSlots
        .filter(
          ({ stepSequence, category }) =>
            stepSequence === frontier && category === 'modeling',
        )
        .map(({ label }) => label) ?? []),
      ...(readiness?.steps
        .find(({ stepSequence }) => stepSequence === frontier)
        ?.ownGaps.filter(({ category }) => category === 'modeling')
        .map(({ message }) => message) ?? []),
    ],
    previousReadyStep: readiness?.steps.findLast(
      ({ status }) => status === 'compiled',
    )?.stepSequence,
  };
}
