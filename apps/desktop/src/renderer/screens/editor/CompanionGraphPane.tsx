import type { ReactNode, RefObject } from 'react';
import { Table2, X } from 'lucide-react';
import {
  Button,
  KbdChord,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { CHORDS } from '../../state/commandRegistry';

export type CompanionGraphRange = 'step' | 'story';

export function CompanionGraphPane({
  open,
  overlay,
  blocked,
  closeOverlay,
  range,
  onRangeChange,
  stepIndex,
  onClose,
  contentRef,
  onOpenLedger,
  children,
}: {
  open: boolean;
  overlay: boolean;
  blocked?: boolean;
  closeOverlay?: ReactNode;
  range: CompanionGraphRange;
  onRangeChange?: (range: CompanionGraphRange) => void;
  stepIndex?: string;
  onClose: () => void;
  contentRef: RefObject<HTMLDivElement | null>;
  onOpenLedger: () => void;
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
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground">
          <span className="truncate">伴随四色图</span>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="xs"
              variant="outline"
              aria-haspopup="dialog"
              onClick={onOpenLedger}
              title="打开实体总台账"
            >
              <Table2 aria-hidden="true" /> 台账{' '}
              <span aria-hidden="true">
                <KbdChord chord={CHORDS.ledger} />
              </span>
            </Button>
            {closeOverlay || (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="关闭伴随图"
                onClick={onClose}
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        {onRangeChange && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-2.5 py-1">
            <ToggleGroup
              type="single"
              segmented
              aria-label="伴随图范围"
              value={range}
              onValueChange={(value) => {
                if (value === 'step' || value === 'story') onRangeChange(value);
              }}
            >
              <ToggleGroupItem
                value="step"
                disabled={!stepIndex}
                className="h-6 px-2 text-xs"
              >
                当前步
              </ToggleGroupItem>
              <ToggleGroupItem value="story" className="h-6 px-2 text-xs">
                全故事
              </ToggleGroupItem>
            </ToggleGroup>
            {stepIndex && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {stepIndex}
              </span>
            )}
          </div>
        )}
        <div className="relative min-h-0 flex-1">{children}</div>
      </div>
    </aside>
  );
}
