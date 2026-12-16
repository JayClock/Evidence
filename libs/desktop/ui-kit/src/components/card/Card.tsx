import { Slot } from '@radix-ui/react-slot';
import type { ComponentProps } from 'react';

import { cn } from '../../utils';

interface CardProps extends ComponentProps<'div'> {
  /** Apply the surface to a semantic child, e.g. a button or an article. */
  asChild?: boolean;
  elevation?: 'flat' | 'story';
}

export const Card = ({
  asChild = false,
  elevation = 'flat',
  className,
  ...props
}: CardProps) => {
  const Component = asChild ? Slot : 'div';

  return (
    <Component
      data-slot="card"
      className={cn(
        'rounded-card border border-border bg-surface',
        elevation === 'story' && 'shadow-story-card',
        className,
      )}
      {...props}
    />
  );
};
