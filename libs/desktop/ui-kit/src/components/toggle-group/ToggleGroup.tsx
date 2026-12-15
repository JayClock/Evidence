import * as Primitive from '@radix-ui/react-toggle-group';
import {
  Children,
  isValidElement,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { cn } from '../../utils';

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
  const items =
    segmented && props.type === 'single'
      ? Children.toArray(children).filter(
          (child) =>
            isValidElement<{ value: string }>(child) &&
            typeof child.props.value === 'string',
        )
      : [];
  const selected = items.findIndex(
    (child) =>
      isValidElement<{ value: string }>(child) &&
      child.props.value === props.value,
  );
  const hasThumb = selected >= 0;
  return (
    <Primitive.Root
      data-segmented={hasThumb || undefined}
      className={cn(
        'w-fit shrink-0 items-center rounded-md bg-muted p-0.5',
        hasThumb
          ? 'group/segments relative isolate inline-grid grid-cols-[repeat(var(--segment-count),minmax(0,1fr))]'
          : 'inline-flex gap-0.5',
        className,
      )}
      style={
        hasThumb
          ? ({
              ...style,
              '--segment-count': items.length,
              '--segment-index': selected,
            } as CSSProperties)
          : style
      }
      {...props}
    >
      {hasThumb ? (
        <span
          aria-hidden="true"
          data-slot="segment-indicator"
          className="pointer-events-none absolute inset-y-0.5 left-0.5 -z-10 w-[calc((100%-0.25rem)/var(--segment-count))] translate-x-[calc(var(--segment-index)*100%)] rounded bg-surface shadow-sm motion-safe:transition-[translate] duration-(--duration-state) ease-(--ease-state)"
        />
      ) : null}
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
        'inline-flex h-6 items-center justify-center gap-1 rounded px-2 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 transition-[color] duration-(--duration-state) ease-(--ease-state) data-[state=on]:bg-surface data-[state=on]:text-primary data-[state=on]:shadow-sm group-data-[segmented]/segments:data-[state=on]:bg-transparent group-data-[segmented]/segments:data-[state=on]:shadow-none',
        className,
      )}
      {...props}
    />
  );
}
