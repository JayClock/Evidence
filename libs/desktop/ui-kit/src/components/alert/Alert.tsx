import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../../utils';

export const alertVariants = cva(
  'grid w-full grid-cols-[0_1fr] gap-y-0.5 rounded-md border px-3 py-2 text-xs wrap-break-word has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 [&>svg]:row-start-1 [&>svg]:size-4',
  {
    variants: {
      variant: {
        default: 'border-border bg-muted text-foreground',
        success: 'border-success-border bg-success-subtle text-success',
        destructive:
          'border-destructive-border bg-destructive-subtle text-destructive',
        warning: 'border-warning-border bg-warning-subtle text-warning',
        info: 'border-info-border bg-info-subtle text-info',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export const Alert = ({
  className,
  variant,
  role = variant === 'destructive' ? 'alert' : 'status',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof alertVariants>) => (
  <div
    data-slot="alert"
    role={role}
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
);

export const AlertTitle = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    data-slot="alert-title"
    className={cn('col-start-2 min-w-0 font-medium', className)}
    {...props}
  />
);

export const AlertDescription = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div
    data-slot="alert-description"
    className={cn('col-start-2 min-w-0', className)}
    {...props}
  />
);
