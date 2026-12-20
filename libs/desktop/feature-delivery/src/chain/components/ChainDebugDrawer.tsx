import type { ReactNode } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@evidence/desktop-ui-kit';

export function ChainDebugDrawer({
  open,
  onOpenChange,
  onCloseAutoFocus,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  children: ReactNode;
}) {
  return (
    <Sheet modal={false} open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-workbench-chain-debug=""
        className="top-(--spacing-topbar-height) flex h-auto w-[min(94vw,var(--spacing-chain-debug-sheet-width))] max-w-none flex-col gap-0 p-0"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          const environment =
            event.target instanceof Element
              ? event.target.closest<HTMLDialogElement>('dialog[open]')
              : null;
          if (!environment) return;
          event.preventDefault();
          environment.close();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetTitle className="border-b border-border px-4 py-3 text-sm">
          链式联调
        </SheetTitle>
        <SheetDescription className="sr-only">
          查看契约示例及运行当前步骤的正向和负向用例
        </SheetDescription>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
