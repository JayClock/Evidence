import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown, LoaderCircle, PencilLine, X } from 'lucide-react';
import {
  Button,
  Collapsible,
  CollapsibleDisclosure,
  CollapsibleTrigger,
} from '@evidence/desktop-ui-kit';

// Adapted from https://r.assistant-ui.com/elements-approval-card.json and
// https://r.assistant-ui.com/elements-receipt-focus.json.
export function ApprovalCard({
  title,
  children,
  state,
  allowLabel,
  status,
  onAllowOnce,
  onDeny,
}: {
  title: string;
  children: ReactNode;
  state: 'request' | 'running' | 'done' | 'denied' | 'stale' | 'failed';
  allowLabel: string;
  status?: string;
  onAllowOnce?: () => void;
  onDeny: () => void;
}) {
  const titleId = useId();
  const receipt = useRef<HTMLParagraphElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (state !== 'request' && restoreFocus.current) {
      restoreFocus.current = false;
      if (document.activeElement === document.body)
        receipt.current?.focus({ preventScroll: true });
    }
  }, [state]);
  const Icon =
    state === 'running' ? LoaderCircle : state === 'done' ? Check : X;
  return (
    <section
      aria-labelledby={titleId}
      data-slot="approval-card"
      data-state={state}
      className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs"
    >
      <h4 id={titleId} className="font-semibold">
        {title}
      </h4>
      {children}
      {state === 'request' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            size="xs"
            variant="ghost"
            onClick={(event) => {
              restoreFocus.current =
                event.currentTarget === document.activeElement;
              onDeny();
            }}
          >
            不采纳
          </Button>
          <Button
            size="xs"
            disabled={!onAllowOnce}
            onClick={(event) => {
              restoreFocus.current =
                event.currentTarget === document.activeElement;
              onAllowOnce?.();
            }}
          >
            {allowLabel}
          </Button>
        </div>
      ) : (
        <p
          ref={receipt}
          tabIndex={-1}
          role={state === 'failed' ? 'alert' : 'status'}
          className="flex items-center gap-2 text-muted-foreground"
        >
          <Icon
            aria-hidden
            className={
              state === 'running' ? 'size-4 motion-safe:animate-spin' : 'size-4'
            }
          />
          {status}
        </p>
      )}
    </section>
  );
}

// https://r.assistant-ui.com/elements-sources.json
// The host supplies workbench actions through the content slot.
export function ReviewSources({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  if (!count) return null;
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button size="xs" variant="ghost">
          核实依据（{count}）
          <ChevronDown aria-hidden />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleDisclosure unmount>
        <ul className="space-y-1">{children}</ul>
      </CollapsibleDisclosure>
    </Collapsible>
  );
}

// https://r.assistant-ui.com/elements-draft-restore.json
export function DraftRestore({
  draft,
  onRestore,
  onDiscard,
  label = '取回原话',
  discardLabel = '丢弃原话',
}: {
  draft: string;
  onRestore: () => void;
  onDiscard?: () => void;
  label?: string;
  discardLabel?: string;
}) {
  return (
    <div
      className="flex min-w-0 items-center gap-2 text-xs"
      data-slot="draft-restore"
    >
      <PencilLine
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span
        className="min-w-0 flex-1 truncate text-muted-foreground"
        title={draft}
      >
        {draft}
      </span>
      <Button size="xs" variant="ghost" onClick={onRestore}>
        {label}
      </Button>
      {onDiscard && (
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={discardLabel}
          onClick={onDiscard}
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
