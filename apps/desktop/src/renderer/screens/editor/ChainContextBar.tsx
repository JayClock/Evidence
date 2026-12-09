import { GitBranch, RotateCcw } from 'lucide-react';
import { Button, SelectField, SelectItem } from '@evidence/desktop-ui-kit';
import { useLiveChain } from '@evidence/desktop-feature-canvas';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { ChainTargetSwitch } from './ChainTargetSwitch';

export function ChainContextBar({
  flows,
  flowId,
  chooseFlow,
}: {
  flows?: LiveDeliveryPreview['storyFlows'];
  flowId?: string;
  chooseFlow: (id: string) => void;
}) {
  const chain = useLiveChain();
  return (
    <div className="flex shrink-0 min-w-0 items-center gap-1.5">
      {chain.enabled && <ChainTargetSwitch />}
      {!!flows?.length && (
        <SelectField
          size="xs"
          aria-label="联调业务流"
          value={flowId ?? ''}
          className="min-w-0 flex-1"
          onValueChange={chooseFlow}
        >
          {flows.map(({ storyId, title, kind }) => (
            <SelectItem key={storyId} value={storyId}>
              <span className="flex min-w-0 items-center gap-1.5" title={title}>
                {kind === 'breach_branch' ? (
                  <GitBranch
                    aria-hidden="true"
                    className="size-3 shrink-0 text-warning"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-dev-accent"
                  />
                )}
                <span className="truncate">{title}</span>
              </span>
            </SelectItem>
          ))}
        </SelectField>
      )}
      {chain.enabled && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="shrink-0"
          aria-label="重置会话"
          title="重置会话（不会回滚真实后端数据）"
          disabled={!chain.snapshot || chain.busy}
          onClick={chain.reset}
        >
          <RotateCcw aria-hidden="true" className="size-3" />
        </Button>
      )}
    </div>
  );
}
