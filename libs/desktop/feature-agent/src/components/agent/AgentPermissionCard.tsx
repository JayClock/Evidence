import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button, KbdChord } from '@evidence-poc/desktop-ui-kit';
import type {
  AgentPermissionOutcome,
  AgentPermissionRequest,
} from '@evidence-poc/desktop-contracts/agentIpc';

const summaryFields = [
  'rationale',
  'summary',
  'label',
  'description',
  'entityLabel',
  'title',
] as const;

const summarizeInput = (input: unknown) => {
  if (!input || typeof input !== 'object') return;
  const fields = input as Partial<
    Record<(typeof summaryFields)[number], unknown>
  >;
  for (const field of summaryFields) {
    const value = fields[field];
    if (typeof value === 'string' && value.trim())
      return value.trim().replace(/\s+/g, ' ');
  }
  return undefined;
};

const shortcutTargets =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [data-patch-review]:not([data-patch-placement="thread"])';
const openDialogs =
  ':is(dialog[open], [role="dialog"], [role="alertdialog"]):not([hidden], [data-state="closed"])';

export const AgentPermissionCard = ({
  request,
  resolve,
  shortcutEnabled,
}: {
  request: AgentPermissionRequest;
  resolve: (id: string, outcome: AgentPermissionOutcome) => Promise<void>;
  shortcutEnabled: boolean;
}) => {
  const heading = useId();
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const input =
    typeof request.input === 'string'
      ? request.input
      : JSON.stringify(request.input, null, 2);
  const summary = summarizeInput(request.input);
  const modelChange = request.modelChange !== false;
  const canAllow = request.options.some(({ kind }) => kind === 'allow_once');
  const choose = useCallback(
    async (outcome: AgentPermissionOutcome) => {
      if (submitting.current) return;
      submitting.current = true;
      setPending(true);
      setError('');
      try {
        await resolve(request.requestId, outcome);
      } catch {
        setError('无法提交审批，请重试。');
      } finally {
        submitting.current = false;
        setPending(false);
      }
    },
    [request.requestId, resolve],
  );
  useEffect(() => {
    if (!shortcutEnabled || pending) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      const outcome =
        event.key === 'Backspace'
          ? 'reject_once'
          : event.key === 'Enter' && canAllow
            ? 'allow_once'
            : null;
      if (!outcome) return;
      const target =
        event.target instanceof Element ? event.target : document.activeElement;
      if (
        target?.closest(shortcutTargets) ||
        document.querySelector(openDialogs)
      )
        return;

      event.preventDefault();
      void choose(outcome);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAllow, choose, shortcutEnabled, pending]);

  return (
    <section
      aria-labelledby={heading}
      className="flex flex-col gap-2 rounded-md border border-warning-border bg-warning-subtle p-3"
    >
      <h3
        id={heading}
        className="flex items-start gap-1.5 text-xs font-semibold"
        aria-live="polite"
      >
        <ShieldAlert
          aria-hidden="true"
          className="size-4 shrink-0 text-warning"
        />
        <span className="min-w-0 wrap-break-word">
          {modelChange ? '待审批模型修改' : '待审批助手操作'} · {request.title}
        </span>
      </h3>
      {summary ? (
        <p className="line-clamp-2 text-xs wrap-break-word text-secondary-foreground">
          {summary}
        </p>
      ) : null}
      {input ? (
        <details className="text-xs">
          <summary
            id={`${heading}-parameters`}
            className="w-fit cursor-pointer rounded text-muted-foreground focus-visible:outline-ring"
          >
            查看调用参数
          </summary>
          <pre
            role="region"
            aria-labelledby={`${heading}-parameters`}
            tabIndex={0}
            className="mt-1 max-h-40 overflow-auto rounded bg-surface p-2 break-all whitespace-pre-wrap focus-visible:outline-ring"
          >
            <code>{input}</code>
          </pre>
        </details>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          aria-keyshortcuts={
            shortcutEnabled ? 'Meta+Backspace Control+Backspace' : undefined
          }
          onClick={() => void choose('reject_once')}
        >
          拒绝
          {shortcutEnabled ? (
            <span aria-hidden="true">
              <KbdChord chord="⌘+⌫" />
            </span>
          ) : null}
        </Button>
        {canAllow ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={pending}
            aria-keyshortcuts={
              shortcutEnabled ? 'Meta+Enter Control+Enter' : undefined
            }
            onClick={() => void choose('allow_once')}
          >
            {modelChange ? '允许并应用' : '允许运行'}
            {shortcutEnabled ? (
              <span aria-hidden="true">
                <KbdChord chord="⌘+↵" />
              </span>
            ) : null}
          </Button>
        ) : null}
      </div>
    </section>
  );
};
