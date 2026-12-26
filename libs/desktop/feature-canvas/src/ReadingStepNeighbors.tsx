import { FileText } from 'lucide-react';
import { Button, CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import type { ReadingStepLayout } from './state/readingStepLayout';

export function ReadingStepNeighbors({
  neighbors,
  onSelect,
}: {
  neighbors: ReadingStepLayout['neighbors'];
  onSelect: (sequence: number) => void;
}) {
  return neighbors.map(({ step, y, label, earlier }, index) => {
    const gap = index === 0 ? 49 : 45;
    return (
      <div
        key={step.sequence}
        className="pointer-events-none absolute w-full"
        style={{ top: y }}
      >
        <svg
          aria-hidden="true"
          className="absolute left-[177px] overflow-visible text-neutral-dot"
          style={{ bottom: 0, height: gap }}
          width="2"
        >
          <path
            d={`M1 0V${gap - 4}`}
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray={earlier ? '4 4' : undefined}
          />
          <path
            d={earlier ? 'M1 0l-4 8h8Z' : `M1 ${gap - 3}l-4 -8h8Z`}
            fill="currentColor"
          />
        </svg>
        <span className="absolute bottom-4 left-[192px] w-max text-xs text-muted-foreground">
          {label}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={`定位第 ${step.sequence} 步：${step.workObjectLabel}`}
          disabled={step.progressState === 'blocked'}
          className="nopan pointer-events-auto absolute left-[88px] z-10 h-[46px] w-[180px] border-domain-evidence-border/40 bg-domain-evidence-business text-sm font-semibold text-domain-evidence hover:border-primary hover:bg-domain-evidence-subtle"
          style={{ borderRadius: CATEGORY_TOKENS.evidence.radius }}
          onClick={() => onSelect(step.sequence)}
        >
          <FileText aria-hidden="true" className="size-4" />
          <span className="truncate" title={step.workObjectLabel}>
            {step.workObjectLabel}
          </span>
        </Button>
      </div>
    );
  });
}
