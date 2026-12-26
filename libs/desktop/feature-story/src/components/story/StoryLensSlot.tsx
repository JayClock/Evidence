import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@evidence/desktop-ui-kit';

function fieldIn(root: HTMLElement, name?: string) {
  if (name === undefined) return undefined;
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-story-field]'),
  ).find(
    (field) =>
      (field.dataset.storyField === name ||
        field.dataset.storyFieldAlias === name) &&
      !field.closest('[aria-hidden="true"]'),
  );
}

export function revealContractField(field: HTMLElement) {
  const scroller = field.closest<HTMLElement>(
    '[data-story-engineering-scroll]',
  );
  if (scroller) {
    const readingPort = scroller.getBoundingClientRect();
    const bounds = field.getBoundingClientRect();
    if (bounds.top < readingPort.top || bounds.height >= readingPort.height)
      scroller.scrollTop += bounds.top - readingPort.top;
    else if (bounds.bottom > readingPort.bottom)
      scroller.scrollTop += bounds.bottom - readingPort.bottom;
  }
}

export function StoryLensSlot({
  engineering,
  selectedField,
  trace,
  onTraceComplete,
  business,
  contract,
}: {
  engineering: boolean;
  selectedField?: string;
  trace?: { field?: string };
  onTraceComplete: () => void;
  business: ReactNode;
  contract: ReactNode;
}) {
  const receipt = useRef<HTMLDivElement>(null);
  const technical = useRef<HTMLDivElement>(null);
  const previousLens = useRef(engineering);
  const lastFocus = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const rememberFocus = () => {
      lastFocus.current = document.activeElement;
    };
    rememberFocus();
    document.addEventListener('focusin', rememberFocus);
    return () => document.removeEventListener('focusin', rememberFocus);
  }, []);

  useLayoutEffect(() => {
    if (previousLens.current === engineering) return;
    previousLens.current = engineering;
    const outgoing = engineering ? receipt.current : technical.current;
    const incoming = engineering ? technical.current : receipt.current;
    const focused =
      document.activeElement === document.body
        ? lastFocus.current
        : document.activeElement;
    if (
      !outgoing?.contains(focused) ||
      !incoming ||
      incoming.closest('[inert]')
    )
      return;
    const field = (focused as HTMLElement).closest<HTMLElement>(
      '[data-story-field]',
    );
    const match = fieldIn(incoming, field?.dataset.storyField ?? selectedField);
    const tab = incoming.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    (match ?? tab ?? incoming).focus({ preventScroll: true });
  }, [engineering, selectedField]);

  useLayoutEffect(() => {
    const panel = technical.current;
    if (!engineering || !trace || !panel) return;
    const field = fieldIn(panel, trace.field);
    const contract = panel.querySelector<HTMLElement>(
      '[data-engineering-contract]',
    );
    const target = field ?? contract ?? panel;
    if (field) revealContractField(field);
    target.focus({ preventScroll: true });
    onTraceComplete();
  }, [engineering, trace, onTraceComplete]);
  return (
    <div className="grid min-h-40 min-w-0 grid-cols-[minmax(0,1fr)]">
      <div
        ref={receipt}
        data-story-lens="business"
        tabIndex={-1}
        inert={engineering}
        aria-hidden={engineering || undefined}
        className={cn(
          'col-start-1 row-start-1 min-w-0',
          engineering && 'invisible',
        )}
      >
        {business}
      </div>
      <div
        ref={technical}
        data-story-lens="engineering"
        tabIndex={-1}
        inert={!engineering}
        aria-hidden={!engineering || undefined}
        className={cn(
          'col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto overscroll-contain [contain:size]',
          !engineering && 'invisible',
        )}
      >
        {contract}
      </div>
    </div>
  );
}
