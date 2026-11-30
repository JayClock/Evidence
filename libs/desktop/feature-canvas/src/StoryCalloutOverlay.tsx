import { useLayoutEffect, useRef } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type {
  CalloutPlacementResult,
  FlowActiveCallout,
  FlowForkChip,
} from '@evidence-poc/evidence-canvas-interaction';

export const CALLOUT_WIDTH = 272;
export const calloutScale = (zoom: number) =>
  Math.max(0.72, Math.min(2, 1 / zoom));

export function StoryCalloutOverlay({
  callout,
  placement,
  scale,
  width,
  onHeightChange,
  onExploreStep,
  onSelectFork,
  onExpandContext,
}: {
  callout: FlowActiveCallout;
  placement: CalloutPlacementResult;
  scale: number;
  width: number;
  onHeightChange?: (height: number) => void;
  onExploreStep?: () => void;
  onSelectFork?: (fork: FlowForkChip) => void;
  onExpandContext?: (id: string) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !onHeightChange) return;
    const measure = () => {
      if (element.offsetHeight > 0) onHeightChange(element.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [onHeightChange]);
  const { rect } = placement;
  const { collapsedActorContextId } = callout;
  const action =
    callout.actionPhrase ??
    `${callout.rejectedStatus ? '尝试' : ''}${callout.recipientLabel ? '向' + callout.recipientLabel : ''}${callout.action}《${callout.workObjectLabel}》`;
  return (
    <section
      ref={ref}
      aria-label="当前步叙事"
      data-callout-side={placement.side}
      className="nodrag nopan nowheel pointer-events-auto max-h-48 overflow-y-auto rounded-lg border border-workbench-border bg-evidence-panel px-3 py-2 text-xs text-workbench-body shadow-hud"
      style={
        rect
          ? {
              position: 'absolute',
              zIndex: 7,
              left: rect.x,
              top: rect.y,
              width,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }
          : { width, maxWidth: '100%' }
      }
    >
      <p aria-live="polite" aria-atomic="true" className="break-words">
        <span className="mr-1.5 font-semibold text-evidence-accent">
          #{callout.label}
        </span>
        <strong>{callout.actorLabel}</strong>
        {callout.partyLabel && `（${callout.partyLabel}）`}
        {action}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1 empty:hidden">
        {callout.inherited && <span>继承步</span>}
        {callout.rejectedStatus !== undefined && (
          <span className="text-red-700">
            预期拒绝 {callout.rejectedStatus}
          </span>
        )}
        {callout.breached && (
          <span className="font-semibold text-red-700">触发违约</span>
        )}
        {callout.blocked && <span>已冻结</span>}
        {callout.canExploreStep && onExploreStep && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onExploreStep}
          >
            推演此步
          </Button>
        )}
        {collapsedActorContextId && onExpandContext && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onExpandContext(collapsedActorContextId)}
          >
            展开执行方上下文
          </Button>
        )}
        {onSelectFork &&
          callout.forks.map((fork) => (
            <Button
              key={fork.flowId}
              type="button"
              variant="outline"
              size="xs"
              className="max-w-full"
              title={fork.reason ?? fork.title}
              onClick={() => onSelectFork(fork)}
            >
              <span className="truncate">分支 · {fork.title}</span>
            </Button>
          ))}
      </div>
    </section>
  );
}
