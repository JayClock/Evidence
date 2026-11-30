import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@evidence-poc/desktop-ui-kit';
import type { FlowStepBadge } from '@evidence-poc/evidence-canvas-interaction';
import { useCanvasInteraction } from './CanvasInteractionContext';
import { formatFlowSequences } from './edgeLabels';

export function FlowSequenceBadge({
  steps,
  color,
  collapsedContextIds = [],
}: {
  steps: readonly FlowStepBadge[];
  color: string;
  collapsedContextIds?: readonly string[];
}) {
  const { activeFlowStep, onSelectFlowStep, onPreviewFlowStep, onFoldContext } =
    useCanvasInteraction();
  const sequences = steps.map((step) => step.sequence);
  const available = steps.filter((step) => step.progressState !== 'blocked');
  const selected = available.findIndex(
    (step) => step.sequence === activeFlowStep,
  );
  const folded = collapsedContextIds.length > 0;
  const label = folded
    ? formatFlowSequences(sequences, true)
    : steps.map((s) => s.label).join(', ');
  const preview = () =>
    onPreviewFlowStep(available[Math.max(0, selected)]?.sequence ?? null);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`步骤 ${label}${folded ? '，展开上下文' : ''}`}
          aria-pressed={selected >= 0}
          disabled={!available.length}
          className="nodrag nopan flex h-5 min-w-5 items-center justify-center whitespace-nowrap rounded-full border-2 border-white px-1 text-[10px] font-bold tabular-nums text-white shadow-sm hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-evidence-ink"
          style={{
            backgroundColor: color,
            pointerEvents: 'all',
            scale: 'var(--flow-inverse-zoom, 1)',
          }}
          onMouseEnter={preview}
          onMouseLeave={() => onPreviewFlowStep(null)}
          onFocus={preview}
          onBlur={() => onPreviewFlowStep(null)}
          onClick={(event) => {
            event.stopPropagation();
            const index = folded
              ? Math.max(0, selected)
              : (selected + 1) % available.length;
            const target = available[index];
            if (!target) return;
            onSelectFlowStep(target.sequence);
            for (const id of collapsedContextIds) onFoldContext?.(id, false);
          }}
        >
          {label}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">
        {steps.map((step) => (
          <span key={step.sequence} className="block">
            {step.label} · {step.summary}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}
