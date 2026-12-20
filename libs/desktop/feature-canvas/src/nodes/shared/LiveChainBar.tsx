import { Button } from '@evidence/desktop-ui-kit';
import type { LiveChainStatus } from '@evidence/canvas-interaction';
import { useCanvasChainPresentation } from '../../CanvasChainPresentation';
import { chainStatusStyle } from './chainStatusStyle';

export function LiveChainBar({
  step,
  status,
}: {
  step: NonNullable<
    ReturnType<ReturnType<typeof useCanvasChainPresentation>['stepOf']>
  >;
  status: LiveChainStatus;
}) {
  const chain = useCanvasChainPresentation();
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
      data-live-chain-bar=""
      className="nodrag nopan relative z-2 col-start-1 row-start-2 mx-1 flex h-6 min-w-0 items-center justify-between gap-1 rounded-b border-t border-border bg-surface px-2 text-[10px] tabular-nums"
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
      {(chain.openStep || chain.runTo) && (
        <Button
          size="xs"
          variant={step.receipt || !step.url ? 'outline' : 'default'}
          disabled={chain.busy}
          onClick={(event) => {
            event.stopPropagation();
            if (chain.openStep) chain.openStep(step);
            else {
              chain.focusStep(step.ref, step.entityId);
              chain.runTo?.(step.ref);
            }
          }}
        >
          {chain.openStep ? '查看联调' : chain.runLabel?.(step)}
        </Button>
      )}
    </div>
  );
}
