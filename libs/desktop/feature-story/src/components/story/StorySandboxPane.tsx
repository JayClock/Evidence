import { useEffect, useId, useRef, type RefObject } from 'react';
import { Button, cn } from '@evidence-poc/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';

export const StorySandboxPane = ({
  playback,
  headingRef,
  aiConfigured,
  reviewPending,
  onOpenBranchEntity,
  onPlayBranch,
  onOpenRejection,
  onDiscussWhatIf,
  onConfigureAi,
}: {
  headingRef: RefObject<HTMLElement | null>;
  playback: StoryPlaybackController;
  aiConfigured: boolean;
  reviewPending: boolean;
  onOpenBranchEntity?: (nodeId: string) => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
  onOpenRejection?: ((storyId: string) => void) | undefined;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
}) => {
  const {
    step,
    whatIfCapability: capability,
    activeEvaluation,
    modeledOutcomes,
  } = playback;
  const sequence = step?.sequence;
  const headingId = useId();
  const jumpTarget = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (jumpTarget.current === undefined || jumpTarget.current !== sequence)
      return;
    jumpTarget.current = undefined;
    headingRef.current?.focus();
  }, [headingRef, sequence]);
  if (!capability || !step) return null;
  const availableForks = playback.forksByStep?.get(step.sequence) ?? [];
  const rejectionForks = playback.rejectionStories.filter(
    ({ forkedFrom }) =>
      forkedFrom?.storyId === step.storyId && forkedFrom.stepId === step.stepId,
  );
  const target = capability.status === 'not_applicable' && capability.target;
  const jumpOnly =
    capability.status === 'not_applicable' &&
    !modeledOutcomes.length &&
    !availableForks.length &&
    !rejectionForks.length;
  const setFocusTarget = (node: HTMLElement | null) => {
    headingRef.current = node;
  };
  const jump = target && (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
      <span>想推演对应履约的异常？</span>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        className="h-auto max-w-full wrap-anywhere whitespace-normal"
        ref={jumpOnly ? setFocusTarget : undefined}
        onClick={() => {
          jumpTarget.current = target.sequence;
          playback.jumpToStep(target.sequence);
        }}
      >
        前往《{target.entityLabel}》
      </Button>
    </div>
  );
  if (jumpOnly) return jump || null;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-lg border p-3',
        activeEvaluation
          ? 'border-warning-border bg-warning-subtle'
          : 'border-border bg-background',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id={headingId}
          tabIndex={-1}
          ref={setFocusTarget}
          className="font-semibold"
        >
          如果这一步没按约定发生？
        </h3>
        {activeEvaluation && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              playback.resetSceneTrial();
              headingRef.current?.focus();
            }}
          >
            恢复正常流
          </Button>
        )}
      </div>
      {jump}
      <WhatIfSection
        playback={playback}
        capability={capability}
        availableForks={availableForks}
        rejectionForks={rejectionForks}
        aiConfigured={aiConfigured}
        onDiscussWhatIf={reviewPending ? undefined : onDiscussWhatIf}
        onConfigureAi={onConfigureAi}
        onPlayBranch={reviewPending ? undefined : onPlayBranch}
        onOpenRejection={reviewPending ? undefined : onOpenRejection}
        onOpenEntity={reviewPending ? undefined : onOpenBranchEntity}
      />
    </section>
  );
};
