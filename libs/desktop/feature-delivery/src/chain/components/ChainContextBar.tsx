import { GitBranch } from 'lucide-react';
import { SelectField, SelectItem } from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export function ChainContextBar({
  flows,
  readiness,
  flowId,
  chooseFlow,
}: {
  flows?: LiveDeliveryPreview['storyFlows'];
  readiness?: LiveDeliveryPreview['storyReadiness'];
  flowId?: string;
  chooseFlow: (id: string) => void;
}) {
  if (!flows?.length) return null;
  return (
    <div className="flex min-w-24 flex-1">
      <SelectField
        aria-label="联调业务流"
        placeholder="选择验收故事"
        value={flowId ?? ''}
        className="h-control-md min-w-0 flex-1 border-border shadow-xs"
        onValueChange={chooseFlow}
      >
        {flows.map(({ storyId, title, kind, steps }) => {
          const report = readiness?.find((item) => item.storyId === storyId);
          const count = report?.compiledPrefixLength ?? 0;
          const label =
            readiness &&
            `${count}/${report?.totalSteps ?? steps.length} ${report?.fullyReady ? '就绪' : count > 0 ? '部分' : '待补齐'}`;
          return (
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
  );
}
