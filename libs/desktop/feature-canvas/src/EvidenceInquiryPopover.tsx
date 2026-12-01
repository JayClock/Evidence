import { useId, useRef, type ReactNode } from 'react';
import {
  Button,
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
} from '@evidence-poc/desktop-ui-kit';

export interface CanvasInquiry {
  open: boolean;
  onClose: () => void;
  content: ReactNode;
}

export const EvidenceInquiryPopover = ({
  label,
  inquiry,
  onOpen,
}: {
  label: string;
  inquiry: CanvasInquiry;
  onOpen?: () => void;
}) => {
  const panelId = useId();
  const titleId = useId();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const active = inquiry.open;
  return (
    <Popover open={active} onOpenChange={(open) => !open && inquiry.onClose()}>
      <PopoverAnchor asChild>
        <Button
          ref={trigger}
          type="button"
          size="xs"
          variant="outline"
          aria-label={`展开 AI 问询：${label}`}
          aria-haspopup="dialog"
          aria-expanded={active}
          aria-controls={active ? panelId : undefined}
          disabled={!onOpen && !active}
          onClick={active ? inquiry.onClose : onOpen}
        >
          展开 AI 问询
        </Button>
      </PopoverAnchor>
      {active ? (
        <PopoverContent
          id={panelId}
          aria-labelledby={titleId}
          side="top"
          align="end"
          sideOffset={12}
          collisionPadding={12}
          updatePositionStrategy="always"
          data-workbench-chrome=""
          data-evidence-inquiry=""
          data-evidence-capture-hide=""
          className="nodrag nopan nowheel flex h-[min(28rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
          onOpenAutoFocus={(event) => {
            const field = document
              .getElementById(panelId)
              ?.querySelector<HTMLTextAreaElement>('textarea:not(:disabled)');
            if (field !== undefined && field !== null) {
              event.preventDefault();
              field.focus({ preventScroll: true });
            }
          }}
          onEscapeKeyDown={(event) => {
            if (event.isComposing || event.keyCode === 229) {
              event.preventDefault();
              return;
            }
          }}
          onInteractOutside={(event) => {
            // Reviewing a patch leaves the conversation available for the next question.
            if (
              event.target instanceof Element &&
              event.target.closest('[data-patch-review]')
            )
              event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (document.activeElement === document.body)
              trigger.current?.focus();
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1.5">
            <span id={titleId} className="truncate text-xs font-semibold">
              选区问询：{label}
            </span>
            <PopoverClose asChild>
              <Button type="button" variant="ghost" size="xs">
                关闭
              </Button>
            </PopoverClose>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">{inquiry.content}</div>
        </PopoverContent>
      ) : null}
    </Popover>
  );
};
