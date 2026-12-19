import { useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './Dialog.js';
import { Button } from '../button/Button.js';
import { cn } from '../../utils.js';

const widths = {
  md: 'max-w-[580px]',
  lg: 'max-w-[620px]',
  settings:
    'h-(--spacing-settings-modal-height) max-w-(--spacing-settings-modal-width) gap-0 overflow-hidden rounded-xl p-0',
};

/** Workbench.pen form dialogs share chrome without changing other overlays. */
export const WorkbenchDialog = ({
  size,
  open = true,
  onExited,
  title,
  description,
  busy,
  headerAccessory,
  onClose,
  children,
}: {
  size: keyof typeof widths;
  open?: boolean;
  onExited?: () => void;
  title: string;
  description: string;
  busy: boolean;
  headerAccessory?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) => {
  const invoker = useRef<HTMLElement | null>(null);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent
        data-workbench-dialog=""
        className={cn(
          'flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col gap-5 border-border p-6',
          widths[size],
        )}
        showClose={false}
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (
            busy ||
            event.repeat ||
            event.isComposing ||
            event.keyCode === 229
          )
            event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          // The app also opens these dialogs from shortcuts and shared state,
          // so there is no Radix DialogTrigger to restore focus to.
          const active = document.activeElement;
          invoker.current = active instanceof HTMLElement ? active : null;
          const content = event.target;
          const firstField =
            content instanceof HTMLElement
              ? content.querySelector<HTMLElement>('[data-dialog-autofocus]')
              : null;
          if (firstField) {
            event.preventDefault();
            firstField.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (
            invoker.current?.isConnected &&
            !document.querySelector('[role="dialog"][data-state="open"]')
          )
            invoker.current.focus();
          onExited?.();
        }}
      >
        <DialogHeader
          className={cn(
            'shrink-0 gap-1 p-0',
            size === 'settings' &&
              'h-14 justify-center border-b border-border px-5',
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-base font-bold">{title}</DialogTitle>
            <div className="flex min-w-0 items-center gap-3">
              {headerAccessory}
              <DialogClose asChild>
                <Button
                  aria-label="关闭"
                  disabled={busy}
                  size={size === 'settings' ? 'icon' : 'icon-xs'}
                  type="button"
                  variant="ghost"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </Button>
              </DialogClose>
            </div>
          </div>
          <DialogDescription
            className={cn(
              'text-xs text-muted-foreground',
              size === 'settings' && 'sr-only',
            )}
          >
            {description}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
};
