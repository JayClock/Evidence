import * as Primitive from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export function Checkbox({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center rounded border border-input bg-surface outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary',
        className,
      )}
      {...props}
    >
      <Primitive.Indicator className="group/check text-primary-foreground">
        <Check className="size-3 group-data-[state=indeterminate]/check:hidden" />
        <Minus className="hidden size-3 group-data-[state=indeterminate]/check:block" />
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
