import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { X } from 'lucide-react';

import { cn } from '../../utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) => (
  <DialogPrimitive.Overlay
    data-slot="dialog-overlay"
    data-surface-motion="scrim"
    className={cn('fixed inset-0 z-50 bg-foreground/22', className)}
    {...props}
  />
);

export const DialogContent = ({
  className,
  children,
  showClose = true,
  fullScreen = false,
  instant = false,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  /** The command palette draws its own header and keeps the corner free. */
  showClose?: boolean;
  fullScreen?: boolean;
  /** Command surfaces open and release focus without waiting for motion. */
  instant?: boolean;
}) => (
  <DialogPortal>
    {fullScreen ? null : (
      <DialogOverlay data-surface-motion={instant ? undefined : 'scrim'} />
    )}
    <DialogPrimitive.Content
      data-slot="dialog-content"
      data-surface-motion={instant || fullScreen ? undefined : 'dialog'}
      className={cn(
        fullScreen
          ? 'fixed inset-0 z-50 bg-surface outline-none'
          : [
              'fixed top-1/2 left-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2',
              'rounded-dialog border border-border bg-surface shadow-overlay',
            ],
        className,
      )}
      {...props}
    >
      {children}
      {showClose ? (
        <DialogPrimitive.Close
          aria-label="关闭"
          className="absolute top-2.5 right-2.5 grid size-control-xs place-items-center rounded text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" />
        </DialogPrimitive.Close>
      ) : null}
    </DialogPrimitive.Content>
  </DialogPortal>
);

export const DialogHeader = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div
    data-slot="dialog-header"
    className={cn('flex flex-col gap-0.5 px-4 pt-3.5 pb-2', className)}
    {...props}
  />
);

export const DialogFooter = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div
    data-slot="dialog-footer"
    className={cn(
      'flex items-center justify-end gap-1.5 border-t border-border px-4 py-2.5',
      className,
    )}
    {...props}
  />
);

export const DialogTitle = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) => (
  <DialogPrimitive.Title
    data-slot="dialog-title"
    className={cn('text-[13px] font-medium text-foreground', className)}
    {...props}
  />
);

export const DialogDescription = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) => (
  <DialogPrimitive.Description
    data-slot="dialog-description"
    className={cn('text-[11px] text-muted-foreground', className)}
    {...props}
  />
);
