import { useEffect, useEffectEvent } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type { FlowHighlightResult } from '@evidence-poc/evidence-canvas-interaction';
import { STORY_KIND_LABELS } from '@evidence-poc/evidence-schema';
import { FLOW_HIGHLIGHT_STYLES } from './colors';

export function FlowActiveBanner({
  flow,
  activeStep,
  previewStep,
  onSelectStep,
  onClear,
  shortcuts = true,
}: {
  flow: FlowHighlightResult;
  activeStep: number | null;
  previewStep: number | null;
  onSelectStep: (sequence: number) => void;
  onClear: () => void;
  shortcuts?: boolean;
}) {
  const count = flow.orderedSteps.length;
  const sequence = previewStep ?? activeStep;
  const step = sequence === null ? null : flow.orderedSteps[sequence - 1];
  const previous =
    activeStep !== null && activeStep > 1 ? activeStep - 1 : null;
  const next = (activeStep ?? 0) < count ? (activeStep ?? 0) + 1 : null;
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="dialog"],dialog,.cm-editor,[role="tablist"],[role="menu"]',
      )
    )
      return;
    switch (event.key) {
      case 'Escape':
        onClear();
        break;
      case 'ArrowLeft':
        if (previous !== null) onSelectStep(previous);
        break;
      case 'ArrowRight':
        if (next !== null) onSelectStep(next);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  useEffect(() => {
    if (!shortcuts) return;
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [shortcuts]);
  const kind = flow.storyKind === 'breach_branch' ? 'breach' : flow.storyKind;
  const kindLabel = STORY_KIND_LABELS[flow.storyKind];
  return (
    <div
      role="group"
      aria-label="当前业务流"
      data-canvas-control=""
      className="absolute top-24 left-1/2 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col items-center gap-1 text-xs"
    >
      <div className="flex max-w-full items-center gap-1 rounded-full border border-workbench-border bg-evidence-panel px-2 py-1 shadow-hud">
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: FLOW_HIGHLIGHT_STYLES[kind] }}
          title={kindLabel}
        >
          <span className="sr-only">{kindLabel}</span>
        </span>
        <strong className="min-w-0 truncate" title={flow.storyTitle}>
          {flow.storyTitle}
        </strong>
        <span className="shrink-0 text-workbench-muted tabular-nums">
          {step ? `${step.label}/${count}` : `${count} 步`}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="上一步"
          disabled={previous === null}
          onClick={() => previous !== null && onSelectStep(previous)}
        >
          <ArrowLeft aria-hidden="true" size={14} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="下一步"
          disabled={next === null}
          onClick={() => next !== null && onSelectStep(next)}
        >
          <ArrowRight aria-hidden="true" size={14} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="退出业务流高亮"
          aria-keyshortcuts="Escape"
          onClick={onClear}
        >
          <X aria-hidden="true" size={14} />
        </Button>
      </div>
      {step && (
        <p
          className="max-w-full truncate rounded-md bg-evidence-panel px-2 py-1 text-workbench-body shadow-sm"
          title={`${step.actorLabel} · ${step.activity}`}
        >
          {step.actorLabel} · {step.activity}
        </p>
      )}
    </div>
  );
}
