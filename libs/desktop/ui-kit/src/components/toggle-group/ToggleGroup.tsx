import * as Primitive from '@radix-ui/react-toggle-group';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export function ToggleGroup({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-0.5 rounded-md bg-muted p-0.5',
        className,
      )}
      {...props}
    />
  );
}
export function ToggleGroupItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      className={cn(
        'inline-flex h-6 items-center justify-center gap-1 rounded px-2 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=on]:bg-surface data-[state=on]:text-primary data-[state=on]:shadow-sm',
        className,
      )}
      {...props}
    />
  );
}
