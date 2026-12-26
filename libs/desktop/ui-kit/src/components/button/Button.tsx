import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../../utils';

/**
 * The desktop density ladder, expressed once.
 *
 * A modelling surface packs a lot of chrome into the top half of the window, so
 * the default control is 28px tall instead of the 36-40px a web form uses, and
 * the type scale is 11-13px. Every primitive in this library reads its height
 * from here rather than inventing one.
 */
export const controlVariants = cva(
  [
    'inline-flex shrink-0 items-center justify-center gap-control-gap whitespace-nowrap border font-[inherit]',
    'select-none transition-[background-color,border-color,color,scale] duration-(--duration-state) ease-(--ease-state) outline-none',
    'focus-visible:ring-2 focus-visible:ring-ring',
    'disabled:pointer-events-none disabled:opacity-40',
    "[&_svg]:shrink-0 [&>svg.lucide[width='24']:not([class*='size-'])]:size-3.5",
  ],
  {
    variants: {
      variant: {
        default:
          'border-primary bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover motion-safe:active:scale-[0.985]',
        delivery:
          'border-foreground bg-foreground text-primary-foreground hover:bg-secondary-foreground',
        secondary: 'border-border bg-background text-foreground hover:bg-muted',
        outline:
          'border-border bg-surface text-foreground hover:border-primary hover:bg-muted',
        ghost: [
          'border-transparent bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:text-foreground',
          'active:bg-accent active:text-primary',
          'aria-expanded:bg-accent aria-expanded:text-primary',
          'aria-pressed:bg-accent aria-pressed:text-primary',
          'data-[state=open]:bg-accent data-[state=open]:text-primary',
        ],
        destructive:
          'border-destructive-border bg-destructive-subtle text-destructive hover:bg-destructive-border/60 active:bg-destructive-border/60 motion-safe:active:scale-[0.985]',
      },
      size: {
        xs: 'h-control-xs min-h-control-xs rounded px-1.5 text-control-xs',
        sm: 'h-control rounded-control px-2 text-control',
        md: 'h-control-md rounded-control px-2.5 text-control-md',
        icon: 'size-control rounded-control p-0',
        'icon-xs': 'size-control-xs rounded p-0',
      },
    },
    compoundVariants: [{ variant: 'delivery', size: 'sm', class: 'px-2.5' }],
    defaultVariants: { variant: 'outline', size: 'sm' },
  },
);

export interface ButtonProps
  extends ComponentProps<'button'>,
    VariantProps<typeof controlVariants> {
  /** Renders the child element with the button classes instead of a `<button>`. */
  asChild?: boolean;
  /** Keeps the control disabled and shows a spinner after the label. */
  loading?: boolean;
}

const Spinner = () => (
  <span
    aria-hidden="true"
    data-slot="button-spinner"
    className="size-3 motion-safe:animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
  />
);

export const Button = ({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) => {
  const Component = asChild ? Slot : 'button';

  return (
    <Component
      data-slot="button"
      data-loading={loading ? 'true' : undefined}
      className={cn(controlVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading ? true : undefined}
      {...props}
    >
      {children}
      {loading ? <Spinner /> : null}
    </Component>
  );
};
