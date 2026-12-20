import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@evidence/desktop-ui-kit';
import type { FlowStepBadge } from '@evidence/canvas-interaction';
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
  const {
    activeFlowStep,
    onSelectFlowStep,
    onPreviewFlowStep,
    onFoldContext,
    explicitStoryNavigation,
  } = useCanvasInteraction();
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
  const choose = (sequence: number) => {
    onSelectFlowStep(sequence);
    for (const id of collapsedContextIds) onFoldContext?.(id, false);
  };
  const needsChoice = explicitStoryNavigation && available.length > 1;
  const button = (
    <button
      type="button"
      aria-label={`步骤 ${label}${folded ? '，展开上下文' : ''}`}
      aria-pressed={selected >= 0}
      disabled={!available.length}
      className="nodrag nopan flex h-5 min-w-5 items-center justify-center whitespace-nowrap rounded-full border-2 border-white px-1 text-[10px] font-bold tabular-nums text-white shadow-sm hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
        if (needsChoice) return;
        const index = folded
          ? Math.max(0, selected)
          : (selected + 1) % available.length;
        const target = available[index];
        if (!target) return;
        choose(target.sequence);
      }}
    >
      {label}
    </button>
  );
  if (needsChoice)
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
        <DropdownMenuContent
          aria-label="选择故事步骤"
          className="max-h-56 overflow-auto"
        >
          <DropdownMenuGroup>
            {available.map((step) => (
              <DropdownMenuItem
                key={step.sequence}
                onSelect={() => choose(step.sequence)}
              >
                {step.label} · {step.summary}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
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
