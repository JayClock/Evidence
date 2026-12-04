import { useLayoutEffect, useRef } from 'react';
import { Button, FLOW_SEGMENT_LABELS } from '@evidence-poc/desktop-ui-kit';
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
  const partySuffix = (labels: readonly string[]) =>
    labels.length ? `（${labels.join('、')}）` : '';
  const recipient = callout.recipientLabel
    ? `向${callout.recipientLabel}${partySuffix(callout.recipientParties)}`
    : '';
  const action =
    callout.actionPhrase ?? `${callout.action}《${callout.workObjectLabel}》`;
  return (
    <section
      ref={ref}
      aria-label="当前步叙事"
      data-callout-side={placement.side}
      className="nodrag nopan nowheel pointer-events-auto max-h-48 overflow-y-auto rounded-lg border border-border bg-surface px-3 py-2 text-xs text-secondary-foreground shadow-hud"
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
        <span className="font-semibold text-primary">
          第 {callout.label} 步 ·{' '}
        </span>
        <strong>{callout.actorLabel}</strong>
        {partySuffix(callout.actorParties)}
        {recipient}
        {action}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1 empty:hidden">
        {callout.inherited && <span>{FLOW_SEGMENT_LABELS.shared}</span>}
        {callout.playedRoleLabels.length > 0 ? (
          <span className="font-semibold text-primary">
            扮演
            {callout.playedRoleLabels.map((label) => `《${label}》`).join('、')}
          </span>
        ) : (
          callout.crossContract && (
            <span className="font-semibold text-primary">跨合同变化点</span>
          )
        )}
        {callout.deadline && (
          <span className="text-warning">违约临界 · {callout.deadline}</span>
        )}
        {callout.breached && (
          <span className="font-semibold text-destructive">触发违约</span>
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
