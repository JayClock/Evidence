import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { Badge, Button } from '@evidence/desktop-ui-kit';

export interface DeliveryFrontierTarget {
  storyId: string;
  stepId: string;
  sequence: number;
  assumptionId?: string;
}

const gapLabels = {
  assumption: '待拍板',
  hardening: '待契约校验',
  modeling: '结构待补齐',
  example: '演练数据待补齐',
} as const;

export function DeliveryFrontierPane({
  analysis,
  current,
  onJumpToAssumption,
}: {
  analysis: LiveDeliveryPreview | null;
  current: boolean;
  onJumpToAssumption?: (target: DeliveryFrontierTarget) => void;
}) {
  const readiness = analysis?.storyReadiness;
  const truncated =
    readiness?.filter(
      ({ frontierStepId, template }) => frontierStepId && !template,
    ) ?? [];
  return (
    <aside
      aria-label="验收前沿截断清单"
      className="min-h-0 min-w-0 overflow-y-auto overscroll-contain border-l border-border bg-surface p-4"
    >
      <h2 className="text-sm font-semibold">验收前沿截断清单</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        仅发布已拍板、已通过契约校验的连续前缀。
      </p>
      {truncated.length ? (
        <ul className="mt-3 space-y-3">
          {truncated.map((report) => {
            const flow = analysis?.storyFlows.find(
              ({ storyId }) => storyId === report.storyId,
            );
            return (
              <li
                key={report.storyId}
                className="rounded-md border border-border bg-background p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <h3 className="min-w-0 text-xs font-semibold wrap-anywhere">
                    {flow?.title ?? report.storyId}
                  </h3>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {report.compiledPrefixLength}/{report.totalSteps} 步已就绪
                  </span>
                </div>
                <ul className="mt-2 divide-y divide-border">
                  {report.steps
                    .filter(
                      ({ status }) =>
                        status === 'frontier' || status === 'waiting_upstream',
                    )
                    .map((step) => {
                      const binding = flow?.steps.find(
                        ({ sequence }) => sequence === step.stepSequence,
                      );
                      const gap =
                        step.ownGaps.find(({ assumptionId }) => assumptionId) ??
                        step.ownGaps[0];
                      const label = gap ? gapLabels[gap.category] : '等待上游';
                      return (
                        <li key={step.stepSequence} className="py-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            className="h-auto w-full justify-between gap-2 px-1.5 py-1 text-start whitespace-normal"
                            disabled={!current || !onJumpToAssumption}
                            onClick={() =>
                              onJumpToAssumption?.({
                                storyId: report.storyId,
                                stepId: step.stepId,
                                sequence: step.stepSequence,
                                assumptionId: gap?.assumptionId,
                              })
                            }
                          >
                            <span className="min-w-0 wrap-anywhere">
                              第 {step.stepSequence} 步
                              {binding?.workObjectLabel
                                ? ` · ${binding.workObjectLabel}`
                                : ''}
                            </span>
                            <Badge
                              variant={
                                step.status === 'frontier'
                                  ? 'warning'
                                  : 'outline'
                              }
                            >
                              {label}
                            </Badge>
                          </Button>
                          {gap && (
                            <p className="px-1.5 text-xs text-muted-foreground wrap-anywhere">
                              {gap.message}
                            </p>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">
          {!current || !readiness
            ? '验收前沿待更新。'
            : '当前没有被截断的验收步骤。'}
        </p>
      )}
    </aside>
  );
}
