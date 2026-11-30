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
  const selected = sequences.indexOf(activeFlowStep ?? 0);
  const folded = collapsedContextIds.length > 0;
  const label = folded
    ? formatFlowSequences(sequences, true)
    : steps.map((s) => s.label).join(', ');
  const preview = () => onPreviewFlowStep(sequences[Math.max(0, selected)]!);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`步骤 ${label}${folded ? '，展开上下文' : ''}`}
          aria-pressed={selected >= 0}
          className="nodrag nopan flex h-5 min-w-5 items-center justify-center whitespace-nowrap rounded-full border-2 border-white px-1 text-[10px] font-bold tabular-nums text-white shadow-sm hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-evidence-ink"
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
              : (selected + 1) % steps.length;
            onSelectFlowStep(sequences[index]!);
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
