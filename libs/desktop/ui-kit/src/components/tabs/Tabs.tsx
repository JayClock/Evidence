import * as Primitive from '@radix-ui/react-tabs';
import type { ComponentProps, CSSProperties } from 'react';
import { cn } from '../../utils';
import {
  SegmentIndicator,
  segmentPosition,
  segmentedTrack,
} from '../toggle-group/SegmentIndicator';

export const Tabs = Primitive.Root;
export const TabsContent = Primitive.Content;
export function TabsList({
  variant = 'segmented',
  indicatorValue,
  className,
  style,
  children,
  ...props
}: ComponentProps<typeof Primitive.List> & {
  variant?: 'segmented' | 'underline' | 'pills' | 'plain';
  /** Opt a controlled segmented list into the sliding indicator. */
  indicatorValue?: string;
}) {
  const position =
    variant === 'segmented'
      ? segmentPosition(children, indicatorValue)
      : undefined;
  return (
    <Primitive.List
      data-variant={variant}
      data-segmented={position ? true : undefined}
      className={cn(
        'group/tabs shrink-0 items-center',
        position ? segmentedTrack : 'flex gap-0.5',
        variant === 'segmented' && 'w-fit rounded-md bg-muted p-0.5',
        variant === 'underline' && 'border-b border-border',
        variant === 'pills' && 'gap-1',
        className,
      )}
      style={position ? ({ ...style, ...position } as CSSProperties) : style}
      {...props}
    >
      {position && <SegmentIndicator />}
      {children}
    </Primitive.List>
  );
}
export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        'inline-flex h-control items-center justify-center gap-1 rounded px-2 text-control text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=active]:text-primary',
        'group-data-[variant=segmented]/tabs:data-[state=active]:bg-surface group-data-[variant=segmented]/tabs:data-[state=active]:shadow-sm',
        'group-data-[segmented]/tabs:data-[state=active]:bg-transparent group-data-[segmented]/tabs:data-[state=active]:shadow-none',
        'group-data-[variant=underline]/tabs:rounded-none group-data-[variant=underline]/tabs:border-b-2 group-data-[variant=underline]/tabs:border-transparent group-data-[variant=underline]/tabs:data-[state=active]:border-primary',
        'group-data-[variant=pills]/tabs:h-control-xs group-data-[variant=pills]/tabs:rounded-md group-data-[variant=pills]/tabs:px-2.5 group-data-[variant=pills]/tabs:data-[state=active]:bg-muted group-data-[variant=pills]/tabs:data-[state=active]:font-semibold group-data-[variant=pills]/tabs:data-[state=active]:text-foreground',
        className,
      )}
      {...props}
    />
  );
}
