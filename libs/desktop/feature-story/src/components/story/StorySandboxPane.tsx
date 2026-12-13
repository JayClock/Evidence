import { useId, type RefObject } from 'react';
import { Button, cn } from '@evidence/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';

export const StorySandboxPane = ({
  playback,
  headingRef,
  aiConfigured,
  onOpenBranchEntity,
  onPlayBranch,
  onDiscussWhatIf,
  onConfigureAi,
}: {
  headingRef: RefObject<HTMLElement | null>;
  playback: StoryPlaybackController;
  aiConfigured: boolean;
  onOpenBranchEntity?: (nodeId: string) => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
}) => {
  const {
    step,
    whatIfCapability: capability,
    activeEvaluation,
    modeledOutcomes,
  } = playback;
  const headingId = useId();
  if (!capability || !step) return null;
  const availableForks = playback.forksByStep?.get(step.sequence) ?? [];
  if (
    capability.status === 'not_applicable' &&
    !modeledOutcomes.length &&
    !availableForks.length
  )
    return null;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-lg border p-3',
        activeEvaluation
          ? 'border-warning-border bg-warning-subtle'
          : 'border-border bg-surface',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id={headingId}
          tabIndex={-1}
          ref={headingRef}
          className="font-semibold"
        >
          如果这一步出现违约或超时？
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
      <WhatIfSection
        playback={playback}
        capability={capability}
        availableForks={availableForks}
        aiConfigured={aiConfigured}
        onDiscussWhatIf={onDiscussWhatIf}
        onConfigureAi={onConfigureAi}
        onPlayBranch={onPlayBranch}
        onOpenEntity={onOpenBranchEntity}
      />
    </section>
  );
};
