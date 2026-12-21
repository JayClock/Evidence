import type { ReactNode, RefObject } from 'react';
import { BookOpen, Network, X } from 'lucide-react';
import {
  ariaShortcuts,
  commandKeys,
  Button,
  CATEGORY_TOKENS,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';

const LEGEND = ['context', 'participant', 'role', 'evidence'] as const;

export type CompanionGraphRange = 'step' | 'story';

export function CompanionGraphPane({
  open,
  overlay,
  blocked,
  closeOverlay,
  range,
  onRangeChange,
  stepIndex,
  stepCount,
  onClose,
  contentRef,
  onOpenGlossary,
  children,
}: {
  open: boolean;
  overlay: boolean;
  blocked?: boolean;
  closeOverlay?: ReactNode;
  range: CompanionGraphRange;
  onRangeChange?: (range: CompanionGraphRange) => void;
  stepIndex?: number;
  stepCount: number;
  onClose: () => void;
  contentRef: RefObject<HTMLDivElement | null>;
  onOpenGlossary: () => void;
  children: ReactNode;
}) {
  return (
    <aside
      id="workbench-canvas"
      aria-label="伴随四色图"
      data-workbench-pane=""
      data-state={open ? 'open' : 'closed'}
      inert={!open || blocked}
      aria-hidden={!open || blocked || undefined}
      className={
        overlay
          ? 'absolute inset-y-0 right-0 z-50 w-full pointer-events-none'
          : 'relative col-start-3 row-start-1 min-h-0 min-w-0 overflow-clip'
      }
    >
      <div
        ref={contentRef}
        className="pointer-events-auto absolute inset-y-0 right-0 flex min-h-0 flex-col border-l border-border bg-background"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-border bg-surface pl-5 pr-4">
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <Network
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="truncate">伴随四色图</span>
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-haspopup="dialog"
              aria-keyshortcuts={ariaShortcuts(commandKeys.glossary)}
              data-workbench-trigger="glossary"
              onClick={onOpenGlossary}
              title="业务概念词典"
              className="text-primary"
            >
              <BookOpen aria-hidden="true" data-icon="inline-start" />
              概念词典
            </Button>
            {closeOverlay || (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="关闭伴随图"
                onClick={onClose}
                className="text-muted-foreground"
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col bg-background">
          {onRangeChange && (
            <div className="flex shrink-0 items-center justify-between gap-2 bg-[radial-gradient(circle,var(--color-border-strong)_0.75px,transparent_0.95px)] bg-size-[16px_16px] px-[18px] pb-1 pt-4">
              <SelectField
                aria-label="伴随图范围"
                value={range}
                onValueChange={(value) => {
                  if (value === 'step' || value === 'story')
                    onRangeChange(value);
                }}
                className="h-[30px] rounded-md shadow-xs"
              >
                <SelectItem value="step" disabled={stepIndex === undefined}>
                  当前步骤
                </SelectItem>
                <SelectItem value="story">整个故事</SelectItem>
              </SelectField>
              <span className="text-xs tabular-nums text-muted-foreground">
                {range === 'step' && stepIndex !== undefined
                  ? `第 ${stepIndex} / ${stepCount} 步`
                  : `共 ${stepCount} 步`}
              </span>
            </div>
          )}
          <div className="relative min-h-0 flex-1">{children}</div>
        </div>
        <div
          aria-label="四色图图例"
          className="flex min-h-[53px] shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-border bg-surface px-2 py-2 text-[11px] text-muted-foreground"
        >
          {LEGEND.map((category) => {
            const { label, stroke, businessFill } = CATEGORY_TOKENS[category];
            return (
              <span
                key={label}
                className="inline-flex items-center gap-[5px] whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="size-[9px] rounded-[3px] border"
                  style={{ borderColor: stroke, backgroundColor: businessFill }}
                />
                {label}
              </span>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
