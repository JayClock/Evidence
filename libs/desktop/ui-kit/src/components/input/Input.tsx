import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

const inputVariants = cva(
  'min-w-0 rounded-control border border-input bg-surface px-2 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/30',
  {
    variants: {
      size: {
        sm: 'h-control text-control',
        md: 'h-control-md text-control-md',
      },
    },
    defaultVariants: { size: 'sm' },
  },
);
export function Input({
  size,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'size'> & VariantProps<typeof inputVariants>) {
  return (
    <input
      data-slot="input"
      className={cn(inputVariants({ size }), className)}
      {...props}
    />
  );
}
