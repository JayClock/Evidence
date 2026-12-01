import * as Primitive from '@radix-ui/react-context-menu';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';
import { menuContentClass, menuItemClass } from '../menuStyles';
export const ContextMenu = Primitive.Root;
export const ContextMenuTrigger = Primitive.Trigger;
export const ContextMenuGroup = Primitive.Group;
export function ContextMenuContent({
  className,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        className={cn(menuContentClass, className)}
        {...props}
      />
    </Primitive.Portal>
  );
}
export function ContextMenuItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item className={cn(menuItemClass, className)} {...props} />;
}
