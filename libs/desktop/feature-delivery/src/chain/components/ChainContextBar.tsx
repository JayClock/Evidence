import { GitBranch, RotateCcw } from 'lucide-react';
import { Button, SelectField, SelectItem } from '@evidence/desktop-ui-kit';
import type { ChainSession } from '../state/useChainSession';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { ChainTargetSwitch } from './ChainTargetSwitch';

export function ChainContextBar({
  flows,
  readiness,
  flowId,
  chooseFlow,
  chain,
}: {
  chain: Pick<
    ChainSession,
    'enabled' | 'target' | 'setTarget' | 'snapshot' | 'busy' | 'reset'
  >;
  flows?: LiveDeliveryPreview['storyFlows'];
  readiness?: LiveDeliveryPreview['storyReadiness'];
  flowId?: string;
  chooseFlow: (id: string) => void;
}) {
  return (
    <>
      <div className="flex shrink-0 min-w-0 items-center gap-1.5">
        <ChainTargetSwitch chain={chain} />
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
      </div>
      {!!flows?.length && (
        <div className="flex min-w-0">
          <SelectField
            size="xs"
            aria-label="联调业务流"
            placeholder="选择验收故事"
            value={flowId ?? ''}
            className="min-w-0 flex-1"
            onValueChange={chooseFlow}
          >
            {flows.map(({ storyId, title, kind, steps }) => {
              const report = readiness?.find(
                (item) => item.storyId === storyId,
              );
              const count = report?.compiledPrefixLength ?? 0;
              const label =
                readiness &&
                `${count}/${report?.totalSteps ?? steps.length} ${report?.fullyReady ? '就绪' : count > 0 ? '部分' : '待补齐'}`;
              return (
                <SelectItem key={storyId} value={storyId}>
                  <span
                    className="flex min-w-0 items-center gap-1.5"
                    title={title}
                  >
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
                    {label && (
                      <span className="shrink-0 text-muted-foreground">
                        {label}
                      </span>
                    )}
                  </span>
                </SelectItem>
              );
            })}
          </SelectField>
        </div>
      )}
    </>
  );
}
