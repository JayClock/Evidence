import { Button } from '@evidence-poc/desktop-ui-kit';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';
import { BreachOutcomeDisclosure } from './BreachOutcomeForm';

export const StorySandboxPane = ({
  playback,
  aiConfigured,
  reviewPending,
  onOpenBranchEntity,
  onReturnToCanvas,
  onPlayBranch,
}: {
  playback: StoryPlaybackController;
  aiConfigured: boolean;
  reviewPending: boolean;
  onOpenBranchEntity?: (nodeId: string) => void;
  onReturnToCanvas: () => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
}) => {
  const { promotedBranch, step, extractedDraft } = playback;
  const branchFlow = promotedBranch?.flow;
  return (
    <div className="flex flex-col gap-3">
      <WhatIfSection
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
      {!reviewPending && promotedBranch ? (
        <>
          {branchFlow && (
            <Button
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
    </div>
  );
};
