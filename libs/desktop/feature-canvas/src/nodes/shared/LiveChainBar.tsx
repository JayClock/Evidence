import { Button } from '@evidence/desktop-ui-kit';
import type { LiveChainStatus, Rect } from '@evidence/canvas-interaction';
import { chainRunLabel, type LiveChainValue } from '../../LiveChainContext';
import { chainStatusStyle } from './chainStatusStyle';

export function LiveChainBar({
  chain,
  step,
  status,
  box,
}: {
  chain: LiveChainValue;
  step: NonNullable<ReturnType<LiveChainValue['stepOf']>>;
  status?: LiveChainStatus;
  box: Rect;
}) {
  if (!status) return null;
  const guard =
    status === 'guard'
      ? step.caseIds
          .map((id) => chain.snapshot?.caseReceipts[id])
          .find((result) => result?.passed && (result.status ?? 0) >= 400)
      : undefined;
  const runReceipt = guard ?? step.receipt;
  const capturedId =
    typeof step.receipt?.body === 'object' &&
    step.receipt.body !== null &&
    'id' in step.receipt.body &&
    typeof step.receipt.body.id === 'string'
      ? step.receipt.body.id
      : undefined;
  return (
    <div
      className="nodrag nopan absolute z-2 flex items-center justify-between gap-1 rounded-b border-t border-border bg-surface px-2 text-[10px]"
      style={{
        left: box.x + 3,
        top: box.y + box.height - 27,
        width: box.width - 6,
        height: 26,
      }}
    >
      <span
        className="min-w-0 truncate font-semibold"
        style={{ color: chainStatusStyle[status][1] }}
        title={capturedId ? `捕获 ID：${capturedId}` : undefined}
      >
        {chainStatusStyle[status][0]}
        {runReceipt?.status && status !== 'async'
          ? ` · ${runReceipt.status}`
          : ''}
        {runReceipt ? ` · ${runReceipt.durationMs} ms` : ''}
        {capturedId ? ` · ${capturedId}` : ''}
      </span>
      <Button
        size="xs"
        variant={step.receipt || !step.url ? 'outline' : 'default'}
        disabled={chain.busy}
        onClick={(event) => {
          event.stopPropagation();
          chain.focusStep(step.ref, step.entityId);
          chain.runTo(step.ref);
        }}
      >
        {chainRunLabel(step)}
      </Button>
    </div>
  );
}
