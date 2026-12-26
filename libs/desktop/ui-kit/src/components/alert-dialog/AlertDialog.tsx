import * as Primitive from '@radix-ui/react-alert-dialog';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';
import { DialogFooter, DialogHeader } from '../dialog/Dialog';

export const AlertDialog = Primitive.Root;
export const AlertDialogTrigger = Primitive.Trigger;
export const AlertDialogAction = Primitive.Action;
export const AlertDialogCancel = Primitive.Cancel;
export const AlertDialogFooter = DialogFooter;
export const AlertDialogHeader = DialogHeader;
export function AlertDialogContent({
  className,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay
        data-surface-motion="scrim"
        className="fixed inset-0 z-50 bg-foreground/22"
      />
      <Primitive.Content
        data-surface-motion="dialog"
        className={cn(
          'fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-dialog border border-border bg-popover shadow-overlay outline-none',
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
export function AlertDialogTitle({
  className,
  ...props
}: ComponentProps<typeof Primitive.Title>) {
  return (
    <Primitive.Title
      className={cn('text-sm font-semibold text-foreground', className)}
      {...props}
    />
  );
}
export function AlertDialogDescription({
  className,
  ...props
}: ComponentProps<typeof Primitive.Description>) {
  return (
    <Primitive.Description
      className={cn('text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}
