import { useEffect, useId, useRef, type RefObject } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';
import { BreachOutcomeDisclosure } from './BreachOutcomeForm';

export const StorySandboxPane = ({
  playback,
  headingRef,
  aiConfigured,
  reviewPending,
  onOpenBranchEntity,
  onReturnToCanvas,
  onPlayBranch,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  playback: StoryPlaybackController;
  aiConfigured: boolean;
  reviewPending: boolean;
  onOpenBranchEntity?: (nodeId: string) => void;
  onReturnToCanvas: () => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
}) => {
  const { promotedBranch, step, extractedDraft } = playback;
  const branchFlow = promotedBranch?.flow;
  const capability = playback.whatIfCapability;
  const sequence = step?.sequence;
  const headingId = useId();
  const jumpTarget = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (jumpTarget.current === undefined || jumpTarget.current !== sequence)
      return;
    jumpTarget.current = undefined;
    headingRef.current?.focus();
  }, [headingRef, sequence]);
  const hasTrial =
    capability &&
    (capability.status !== 'not_applicable' || !!capability.target);
  const forks =
    (!reviewPending && playback.ready && step
      ? playback.forksByStep?.get(step.sequence)
      : undefined) ?? [];
  const availableForks = forks.filter(
    ({ flow }) =>
      flow.flowId !== branchFlow?.flowId &&
      !playback.modeledOutcomes.some(
        ({ fork }) => fork?.flowId === flow.flowId,
      ),
  );
  const canShowPromoted =
    !reviewPending && promotedBranch && (branchFlow || onOpenBranchEntity);
  if (
    !hasTrial &&
    !availableForks.length &&
    !canShowPromoted &&
    !extractedDraft
  )
    return null;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-lg border border-warning-border bg-warning-subtle p-3"
    >
      <h3
        id={headingId}
        tabIndex={-1}
        ref={headingRef}
        className="font-semibold"
      >
        分支推演 (What-If)
      </h3>
      {hasTrial && (
        <WhatIfSection
          onJumpToRequest={(target) => {
            jumpTarget.current = target;
            playback.jumpToStep(target);
          }}
          playback={playback}
          aiConfigured={aiConfigured}
          onPlayBranch={onPlayBranch}
          onOpenEntity={reviewPending ? undefined : onOpenBranchEntity}
          onReviewRules={
            reviewPending
              ? undefined
              : () => {
                  if (step && onOpenBranchEntity)
                    onOpenBranchEntity(step.entityId);
                  else onReturnToCanvas();
                }
          }
        />
      )}
      {availableForks.map(({ flow, step: firstStep }) => (
        <Button
          variant="default"
          key={flow.flowId}
          className="self-start"
          aria-label={`切换至违约处置分支「${flow.flowTitle}」`}
          onClick={() => onPlayBranch(flow.flowId, firstStep)}
        >
          {availableForks.length === 1
            ? '切换至违约处置分支 →'
            : `${flow.flowTitle} →`}
        </Button>
      ))}
      {playback.promotionRequest &&
      !reviewPending &&
      !playback.extraction?.loading ? (
        <BreachOutcomeDisclosure
          key={`${playback.snapshotId}:${step?.storyId}:${step?.stepId}:${playback.activeEvaluation?.trigger.id ?? ''}:${extractedDraft?.kind ?? 'manual'}:${aiConfigured}`}
          playback={playback}
          extractedDraft={extractedDraft}
          initiallyExpanded={!!extractedDraft || !aiConfigured}
        />
      ) : (
        extractedDraft && (
          <div>
            <h4 className="font-medium">AI 对故事的理解</h4>
            <p>{extractedDraft.storySummary}</p>
            {step?.inherited && (
              <p>此幕继承自原故事，可在原故事的履约请求上固化分支。</p>
            )}
          </div>
        )
      )}
      {canShowPromoted ? (
        <>
          {branchFlow && (
            <Button
              variant="default"
              className="self-start"
              onClick={() =>
                onPlayBranch(branchFlow.flowId, promotedBranch.step)
              }
            >
              放映分支「{branchFlow.flowTitle}」
            </Button>
          )}
          {onOpenBranchEntity && (
            <Button
              className="self-start"
              onClick={() => onOpenBranchEntity(promotedBranch.entity.id)}
            >
              在画布查看「{promotedBranch.entity.label}」
            </Button>
          )}
        </>
      ) : null}
    </section>
  );
};
