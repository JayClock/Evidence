import { useId, useState } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type {
  AgentPermissionOutcome,
  AgentPermissionRequest,
} from '@evidence-poc/desktop-contracts/agentIpc';

export const AgentPermissionCard = ({
  request,
  resolve,
}: {
  request: AgentPermissionRequest;
  resolve: (id: string, outcome: AgentPermissionOutcome) => Promise<void>;
}) => {
  const heading = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const input =
    request.input === undefined
      ? undefined
      : typeof request.input === 'string'
        ? request.input
        : JSON.stringify(request.input, null, 2);
  const summary =
    input && input.length > 1600 ? `${input.slice(0, 1600)}…` : input;
  const choose = async (outcome: AgentPermissionOutcome) => {
    setPending(true);
    setError('');
    try {
      await resolve(request.requestId, outcome);
    } catch {
      setError('无法提交审批，请重试。');
    } finally {
      setPending(false);
    }
  };
  return (
    <section
      aria-labelledby={heading}
      className="flex flex-col gap-2 rounded-md border border-warning-border bg-warning-subtle p-3"
    >
      <h3
        id={heading}
        className="break-all text-xs font-semibold"
        aria-live="polite"
      >
        工具审批 · {request.title}
      </h3>
      {summary ? (
        <pre className="max-h-24 overflow-auto text-xs break-all whitespace-pre-wrap">
          {summary}
        </pre>
      ) : null}
      {summary !== input ? (
        <details className="text-xs">
          <summary className="cursor-pointer">查看完整参数</summary>
          <pre className="mt-1 max-h-40 overflow-auto break-all whitespace-pre-wrap">
            {input}
          </pre>
        </details>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => void choose('reject_once')}
        >
          拒绝
        </Button>
        {request.options.some(({ kind }) => kind === 'allow_once') ? (
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => void choose('allow_once')}
          >
            允许本次
          </Button>
        ) : null}
      </div>
    </section>
  );
};
