import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';

export const StorySandboxPane = ({
  playback,
  focusRequested,
  onFocused,
  aiConfigured,
  onOpenBranchEntity,
  onPlayBranch,
  onDiscussWhatIf,
  onConfigureAi,
}: {
  focusRequested: boolean;
  onFocused?: () => void;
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
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(focusRequested);
  const availableForks = step
    ? (playback.forksByStep?.get(step.sequence) ?? [])
    : [];
  useEffect(() => {
    if (!focusRequested || !capability) return;
    if (trigger.current) {
      setOpen(true);
      trigger.current.focus({ preventScroll: true });
      trigger.current.scrollIntoView?.({ block: 'nearest' });
    }
    onFocused?.();
  }, [capability, focusRequested, onFocused]);
  if (
    !capability ||
    (capability.status === 'not_applicable' &&
      !modeledOutcomes.length &&
      !availableForks.length)
  )
    return null;
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        'min-w-0 rounded-lg border',
        activeEvaluation
          ? 'border-warning-border bg-warning-subtle'
          : 'border-border bg-surface',
      )}
    >
      <h3 id={headingId}>
        <CollapsibleTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="sm"
            className="group h-auto w-full justify-between px-3 py-2 text-start whitespace-normal"
          >
            如果这一步出现违约或超时？
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 shrink-0 group-aria-expanded:rotate-180"
            />
          </Button>
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent asChild>
        <section
          aria-labelledby={headingId}
          className="flex min-w-0 flex-col gap-3 px-3 pb-3"
        >
          {activeEvaluation && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="self-end"
              onClick={() => {
                playback.resetSceneTrial();
                trigger.current?.focus();
              }}
            >
              恢复正常流
            </Button>
          )}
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
      </CollapsibleContent>
    </Collapsible>
  );
};
