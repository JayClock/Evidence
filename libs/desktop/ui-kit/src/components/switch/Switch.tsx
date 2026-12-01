import * as Primitive from '@radix-ui/react-switch';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export function Switch({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className={cn(
        'inline-flex h-4 w-7 shrink-0 items-center rounded-full bg-neutral-dot p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <Primitive.Thumb className="size-3 rounded-full bg-surface transition-transform data-[state=checked]:translate-x-3" />
    </Primitive.Root>
  );
}
