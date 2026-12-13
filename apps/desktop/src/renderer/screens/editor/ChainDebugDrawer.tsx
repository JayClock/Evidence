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
  onEscape,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  onEscape: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet modal={false} open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-workbench-chain-debug=""
        className="top-11 flex h-auto w-[min(94vw,760px)] max-w-none flex-col gap-0 p-0"
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={onEscape}
      >
        <SheetTitle className="border-b border-border px-4 py-3 text-sm">
          工程检查
        </SheetTitle>
        <SheetDescription className="sr-only">
          查看契约、链式联调与模型健康
        </SheetDescription>
        <div className="min-h-0 flex-1">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
