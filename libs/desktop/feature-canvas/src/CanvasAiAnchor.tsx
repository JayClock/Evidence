import { useId, type CSSProperties, type ReactNode } from 'react';
import {
  Button,
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
} from '@evidence-poc/desktop-ui-kit';

export const CanvasAiAnchor = ({
  id,
  label,
  anchor,
  children,
  onClose,
}: {
  id: string;
  label: string;
  anchor: CSSProperties;
  children: ReactNode;
  onClose: () => void;
}) => {
  const titleId = useId();
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor asChild>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={anchor}
        />
      </PopoverAnchor>
      <PopoverContent
        id={id}
        aria-labelledby={titleId}
        side="right"
        align="center"
        sideOffset={10}
        collisionPadding={12}
        updatePositionStrategy="always"
        data-workbench-chrome=""
        data-canvas-ai="anchored"
        data-evidence-capture-hide=""
        className="nodrag nopan nowheel flex h-[min(25rem,var(--radix-popover-content-available-height))] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
        onOpenAutoFocus={(event) => {
          const field = document
            .getElementById(id)
            ?.querySelector<HTMLTextAreaElement>('textarea:not(:disabled)');
          if (!field) return;
          event.preventDefault();
          field.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={(event) => {
          if (event.isComposing || event.keyCode === 229) {
            event.preventDefault();
            return;
          }
          // Radix handles Escape on document capture, ahead of the input.
          const field = event.target;
          if (
            field instanceof HTMLInputElement &&
            field.hasAttribute('data-canvas-composer') &&
            field.value
          ) {
            event.preventDefault();
            field.blur();
          }
        }}
        onInteractOutside={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest(
              '[data-canvas-ai-trigger], [data-patch-review], [data-workbench-chrome]',
            )
          )
            event.preventDefault();
        }}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <h2 id={titleId} className="truncate text-xs font-semibold">
            选区问询：{label}
          </h2>
          <PopoverClose asChild>
            <Button type="button" variant="ghost" size="xs">
              关闭
            </Button>
          </PopoverClose>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </PopoverContent>
    </Popover>
  );
};
