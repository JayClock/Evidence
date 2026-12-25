import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import type { FlowStepTrace } from '@evidence/model-core';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';
import { BusinessRegressionSet } from './BusinessRegressionSet';

export const StorySandboxPane = ({
  playback,
  actions,
  focusRequested,
  onInteraction,
  onFocused,
  aiConfigured,
  onOpenBranchEntity,
  onPlayBranch,
  onOpenRequest,
  onDiscussWhatIf,
  onConfigureAi,
}: {
  actions?: ReactNode;
  focusRequested: boolean;
  onInteraction?: () => void;
  onFocused?: () => void;
  playback: StoryPlaybackController;
  aiConfigured: boolean;
  onOpenBranchEntity?: (nodeId: string) => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
  onOpenRequest: (request: FlowStepTrace) => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
}) => {
  const { step, whatIfCapability: capability, activeEvaluation } = playback;
  const headingId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(focusRequested);
  const availableForks = step
    ? (playback.forksByStep?.get(step.sequence) ?? [])
    : [];
  const { isWhatIfRequest, whatIfRequestTarget } = playback;
  const [nextRequest, setNextRequest] = useState<FlowStepTrace>();
  const selectRequest = (request: FlowStepTrace) => {
    playback.resetSceneTrial();
    setNextRequest(request);
  };
  useEffect(() => {
    if (!nextRequest) return;
    // Navigation reads the latest blocked steps after the previous trial resets.
    setNextRequest(undefined);
    onOpenRequest(nextRequest);
  }, [nextRequest, onOpenRequest]);
  const requestJump = useRef<number>(undefined);
  useEffect(() => {
    if (
      !focusRequested ||
      !step ||
      (isWhatIfRequest && !capability && !playback.stepError)
    )
      return;
    if (whatIfRequestTarget) {
      if (requestJump.current !== step.sequence) {
        requestJump.current = step.sequence;
        onOpenRequest(whatIfRequestTarget);
      }
      return;
    }
    setOpen(true);
    trigger.current?.focus({ preventScroll: true });
    trigger.current?.scrollIntoView?.({ block: 'nearest' });
    onFocused?.();
  }, [
    capability,
    focusRequested,
    isWhatIfRequest,
    onFocused,
    onOpenRequest,
    playback.stepError,
    step,
    whatIfRequestTarget,
  ]);
  if (!step || playback.stale || !playback.projection) {
    return actions ? (
      <footer className="flex min-h-[41px] items-center border-t border-border px-3">
        {actions}
      </footer>
    ) : null;
  }
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        onInteraction?.();
        if (next && whatIfRequestTarget) {
          onOpenRequest(whatIfRequestTarget);
          return;
        }
        setOpen(next);
        if (!next) playback.resetSceneTrial();
      }}
      className={cn(
        'min-w-0 rounded-b-[inherit] border-t',
        activeEvaluation
          ? 'border-warning-border bg-warning-subtle'
          : 'border-border bg-surface',
      )}
    >
      <div className="flex min-h-[41px] flex-wrap items-center justify-between gap-1 px-3">
        {actions}
        <h3 id={headingId} className="ms-auto *:touch-target">
          <CollapsibleTrigger asChild>
            <Button
              ref={trigger}
              variant="ghost"
              size="xs"
              className="group h-auto min-h-control-xs text-start whitespace-normal"
            >
              如果违约或超时
              {open && (
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 rotate-180"
                />
              )}
            </Button>
          </CollapsibleTrigger>
        </h3>
      </div>
      <CollapsibleContent asChild>
        <section
          aria-labelledby={headingId}
          className="flex min-w-0 flex-col gap-3 px-3 pb-3"
        >
          {(activeEvaluation ||
            playback.pendingWhatIfTrigger ||
            playback.evaluationError) && (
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
            onSelectRequest={selectRequest}
          />
          {playback.businessRegression && (
            <BusinessRegressionSet {...playback.businessRegression} />
          )}
        </section>
      </CollapsibleContent>
    </Collapsible>
  );
};
