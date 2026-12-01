import * as Primitive from '@radix-ui/react-scroll-area';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export function ScrollArea({
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className={cn('relative min-h-0 overflow-hidden', className)}
      {...props}
    >
      <Primitive.Viewport
        disableImplicitContentElement
        className="size-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* A vertical viewport must constrain long directory labels to its width. */}
        <Primitive.Content style={{ display: 'block' }}>
          {children}
        </Primitive.Content>
      </Primitive.Viewport>
      <Primitive.Scrollbar
        orientation="vertical"
        className="flex w-2 touch-none p-0.5 select-none"
      >
        <Primitive.Thumb className="flex-1 rounded-full bg-border-strong" />
      </Primitive.Scrollbar>
    </Primitive.Root>
  );
}
