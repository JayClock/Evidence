import * as Primitive from '@radix-ui/react-toggle-group';
import type { ComponentProps, CSSProperties } from 'react';
import { cn } from '../../utils';
import {
  SegmentIndicator,
  segmentPosition,
  segmentedTrack,
} from './SegmentIndicator';

type ToggleGroupProps = ComponentProps<typeof Primitive.Root> & {
  segmented?: boolean;
};

/** A controlled, single-value group can opt into an equal-width sliding thumb. */
export function ToggleGroup({
  className,
  children,
  segmented,
  style,
  ...props
}: ToggleGroupProps) {
  const position =
    segmented && props.type === 'single'
      ? segmentPosition(children, props.value)
      : undefined;
  return (
    <Primitive.Root
      data-segmented={position || undefined}
      className={cn(
        'w-fit shrink-0 items-center rounded-control bg-muted p-0.5',
        position ? cn('group/segments', segmentedTrack) : 'inline-flex gap-0.5',
        className,
      )}
      style={position ? ({ ...style, ...position } as CSSProperties) : style}
      {...props}
    >
      {position && <SegmentIndicator />}
      {children}
    </Primitive.Root>
  );
}
export function ToggleGroupItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      className={cn(
        'inline-flex h-control-xs items-center justify-center gap-1 rounded px-2 text-control text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 transition-[color] duration-(--duration-state) ease-(--ease-state) data-[state=on]:bg-surface data-[state=on]:text-primary data-[state=on]:shadow-sm group-data-[segmented]/segments:data-[state=on]:bg-transparent group-data-[segmented]/segments:data-[state=on]:shadow-none',
        className,
      )}
      {...props}
    />
  );
}
