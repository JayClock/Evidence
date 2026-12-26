import { toFlowPrefixProgress } from '@evidence/acceptance-compiler';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type {
  BusinessStoryProjection,
  FlowPrefixProgress,
} from '@evidence/model-core';
import type { ActiveChainTarget } from './chainPlan';

export type ChainReadiness =
  | 'executable'
  | 'beyond_frontier'
  | 'uncompiled_story'
  | 'structural_only';

export function activeChainStepOf({
  analysis,
  flowId,
  target,
  domain,
  snapshot,
  projection,
  stale,
}: {
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  target?: ActiveChainTarget;
  domain?: boolean;
  snapshot?: ChainSnapshot;
  projection?: Pick<
    BusinessStoryProjection,
    'flowId' | 'prefixProgress' | 'gapSlots'
  >;
  stale: boolean;
}) {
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
  const currentProjection =
    !stale && projection?.flowId === flowId ? projection : undefined;
  const projectedProgress = currentProjection?.prefixProgress;
  const progress: FlowPrefixProgress | undefined =
    readiness &&
    !(
      readiness.compiledPrefixLength === 0 &&
      projectedProgress?.compiledCount === 0 &&
      projectedProgress.frontierCategory !== undefined
    )
      ? {
          ...toFlowPrefixProgress(readiness),
          rehearsalRange: projectedProgress?.rehearsalRange,
        }
      : projectedProgress;
  const sequence = target?.sequence ?? activeBinding?.sequence;
  const ref = target?.ref ?? activeBinding?.ref;
  const targetReadiness = readiness?.steps.find(
    ({ stepKey }) => stepKey === ref,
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
  const step =
    !atOrBeyondFrontier && snapshot && snapshot.flowId === flowId
      ? ref
        ? snapshot.steps.find((step) => step.ref === ref)
        : snapshot.steps[0]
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
      ...(currentProjection?.gapSlots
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
