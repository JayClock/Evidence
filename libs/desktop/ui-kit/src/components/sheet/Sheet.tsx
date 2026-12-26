import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '../../utils';

/**
 * A panel that slides over the model instead of replacing it.
 *
 * The rail answers one field at a time; a contract with forty fields needs the
 * other question on a screen wide enough to hold columns. A sheet keeps the
 * canvas mounted underneath, so stepping back is a dismissal, not a route.
 */
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetPortal = DialogPrimitive.Portal;

export const SheetOverlay = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) => (
  <DialogPrimitive.Overlay
    data-slot="sheet-overlay"
    data-surface-motion="scrim"
    className={cn('fixed inset-0 z-50 bg-foreground/22', className)}
    {...props}
  />
);

const sheetVariants = cva(
  'fixed z-50 flex flex-col gap-0 border-border bg-surface shadow-overlay',
  {
    variants: {
      side: {
        right: 'inset-y-0 right-0 h-full w-full max-w-2xl border-l',
        left: 'inset-y-0 left-0 h-full w-full max-w-md border-r',
        bottom: 'inset-x-0 bottom-0 max-h-[80vh] w-full border-t',
        top: 'inset-x-0 top-0 max-h-[80vh] w-full border-b',
        center:
          'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-dialog border',
      },
    },
    defaultVariants: { side: 'right' },
  },
);

export interface SheetContentProps
  extends ComponentProps<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  overlayClassName?: string;
  showClose?: boolean;
}

export const SheetContent = ({
  className,
  overlayClassName,
  children,
  side = 'right',
  showClose = true,
  onEscapeKeyDown,
  ...props
}: SheetContentProps) => (
  <SheetPortal>
    <SheetOverlay className={overlayClassName} />
    <DialogPrimitive.Content
      data-slot="sheet-content"
      data-surface-motion={side === 'center' ? 'dialog' : 'sheet'}
      data-side={side}
      className={cn(sheetVariants({ side }), className)}
      onEscapeKeyDown={(event) => {
        if (event.repeat || event.isComposing || event.keyCode === 229)
          event.preventDefault();
        else onEscapeKeyDown?.(event);
      }}
      {...props}
    >
      {children}
      {showClose ? (
        <DialogPrimitive.Close
          aria-label="关闭"
          className="absolute top-3 right-3 grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" />
        </DialogPrimitive.Close>
      ) : null}
    </DialogPrimitive.Content>
  </SheetPortal>
);

export const SheetHeader = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    data-slot="sheet-header"
    className={cn(
      'flex shrink-0 flex-col gap-0.5 border-b border-border px-4 py-3 pr-10',
      className,
    )}
    {...props}
  />
);

export const SheetBody = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    data-slot="sheet-body"
    className={cn('min-h-0 flex-1 overflow-y-auto px-4 py-3', className)}
    {...props}
  />
);

export const SheetTitle = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) => (
  <DialogPrimitive.Title
    data-slot="sheet-title"
    className={cn('text-[13px] font-medium text-foreground', className)}
    {...props}
  />
);

export const SheetDescription = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) => (
  <DialogPrimitive.Description
    data-slot="sheet-description"
    className={cn('text-[11px] text-muted-foreground', className)}
    {...props}
  />
);
