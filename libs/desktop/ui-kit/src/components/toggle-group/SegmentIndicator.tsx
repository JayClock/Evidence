import { Children, isValidElement, type ReactNode } from 'react';

/** Shared by controlled toggle groups and tab lists with equal-width items. */
export const segmentedTrack =
  'relative isolate inline-grid grid-cols-[repeat(var(--segment-count),minmax(0,1fr))]';

export function segmentPosition(
  children: ReactNode,
  value: string | undefined,
) {
  if (value === undefined) return;
  const items = Children.toArray(children).filter(
    (child) =>
      isValidElement<{ value: string }>(child) &&
      typeof child.props.value === 'string',
  );
  const index = items.findIndex(
    (child) =>
      isValidElement<{ value: string }>(child) && child.props.value === value,
  );
  return index >= 0
    ? { '--segment-count': items.length, '--segment-index': index }
    : undefined;
}

export function SegmentIndicator() {
  return (
    <span
      aria-hidden="true"
      data-slot="segment-indicator"
      className="pointer-events-none absolute inset-y-0.5 start-0.5 -z-10 w-[calc((100%-0.25rem)/var(--segment-count))] translate-x-[calc(var(--segment-index)*100%)] rounded bg-surface shadow-sm motion-safe:transition-[translate] duration-(--duration-state) ease-(--ease-state) rtl:-translate-x-[calc(var(--segment-index)*100%)]"
    />
  );
}
