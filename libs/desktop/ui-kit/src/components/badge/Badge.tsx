import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../../utils';

export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-full border px-1.5 py-px text-[10px] leading-4 font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-white',
        destructive: 'border-transparent bg-destructive text-white',
        secondary: 'border-border bg-background text-muted-foreground',
        outline: 'border-border bg-surface text-muted-foreground',
        businessMode: 'border-border bg-muted text-secondary-foreground',
        devMode: 'border-dev-border bg-dev-subtle text-dev-accent',
        evidence:
          'border-domain-evidence-border bg-domain-evidence-subtle text-domain-evidence',
        participant:
          'border-domain-participant-border bg-domain-participant-subtle text-domain-participant',
        role: 'border-domain-role-border bg-domain-role-subtle text-domain-role',
        success: 'border-success-border bg-success-subtle text-success',
        warning: 'border-warning-border bg-warning-subtle text-warning',
        info: 'border-info-border bg-info-subtle text-info',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
);

export interface BadgeProps
  extends ComponentProps<'span'>,
    VariantProps<typeof badgeVariants> {}

/** A short, non-interactive status word: counts, staleness, contract kinds. */
export const Badge = ({ className, variant, ...props }: BadgeProps) => (
  <span
    data-slot="badge"
    className={cn(badgeVariants({ variant }), className)}
    {...props}
  />
);
