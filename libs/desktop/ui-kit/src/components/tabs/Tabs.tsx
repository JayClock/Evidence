import * as Primitive from '@radix-ui/react-tabs';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export const Tabs = Primitive.Root;
export const TabsContent = Primitive.Content;
export function TabsList({
  variant = 'segmented',
  className,
  ...props
}: ComponentProps<typeof Primitive.List> & {
  variant?: 'segmented' | 'underline' | 'pills' | 'plain';
}) {
  return (
    <Primitive.List
      data-variant={variant}
      className={cn(
        'group/tabs flex shrink-0 items-center gap-0.5',
        variant === 'segmented' && 'w-fit rounded-md bg-muted p-0.5',
        variant === 'underline' && 'border-b border-border',
        variant === 'pills' && 'gap-1',
        className,
      )}
      {...props}
    />
  );
}
export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        'inline-flex h-7 items-center justify-center gap-1 rounded px-2 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=active]:text-primary',
        'group-data-[variant=segmented]/tabs:data-[state=active]:bg-surface group-data-[variant=segmented]/tabs:data-[state=active]:shadow-sm',
        'group-data-[variant=underline]/tabs:rounded-none group-data-[variant=underline]/tabs:border-b-2 group-data-[variant=underline]/tabs:border-transparent group-data-[variant=underline]/tabs:data-[state=active]:border-primary',
        'group-data-[variant=pills]/tabs:h-6 group-data-[variant=pills]/tabs:rounded-md group-data-[variant=pills]/tabs:px-2.5 group-data-[variant=pills]/tabs:data-[state=active]:bg-muted group-data-[variant=pills]/tabs:data-[state=active]:font-semibold group-data-[variant=pills]/tabs:data-[state=active]:text-foreground',
        className,
      )}
      {...props}
    />
  );
}
