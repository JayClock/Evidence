import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { Badge, Button } from '@evidence/desktop-ui-kit';

export interface DeliveryFrontierTarget {
  storyId: string;
  stepId: string;
  sequence: number;
}

const gapLabels = {
  modeling: '结构待补齐',
  example: '演练数据待补齐',
} as const;

export function AcceptanceFrontierBanner({
  analysis,
  current,
  onJumpToFrontier,
}: {
  analysis: LiveDeliveryPreview | null;
  current: boolean;
  onJumpToFrontier?: (target: DeliveryFrontierTarget) => void;
}) {
  const readiness = analysis?.storyReadiness;
  const truncated =
    readiness?.filter(
      ({ frontierStepId, template }) => frontierStepId && !template,
    ) ?? [];
  if (!truncated.length) return null;
  return (
    <section
      aria-label="验收前沿截断清单"
      className="mx-3.5 mt-2.5 rounded-[10px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs"
    >
      <h2 className="font-semibold text-warning">
        验收前沿 · {truncated.length} 个业务流受阻
      </h2>
      <ul className="mt-1 divide-y divide-warning-border">
        {truncated.map((report) => {
          const flow = analysis?.storyFlows.find(
            ({ storyId }) => storyId === report.storyId,
          );
          const step = report.steps.find(
            ({ stepSequence }) => stepSequence === report.frontierStepSequence,
          );
          if (!step) return null;
          const binding = flow?.steps.find(
            ({ sequence }) => sequence === step.stepSequence,
          );
          const gap = step.ownGaps[0];
          return (
            <li
              key={report.storyId}
              className="flex flex-wrap items-center justify-between gap-1 py-1"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <strong className="font-medium">
                    {flow?.title ?? report.storyId} · 第 {step.stepSequence} 步
                    {binding?.workObjectLabel
                      ? ` · ${binding.workObjectLabel}`
                      : ''}
                  </strong>
                  {gap && (
                    <Badge variant="warning">
                      {gap.kind === 'rule_failure'
                        ? '规则校验失败'
                        : gapLabels[gap.category]}
                    </Badge>
                  )}
                  <span className="text-muted-foreground tabular-nums">
                    {report.compiledPrefixLength}/{report.totalSteps} 步已编译
                  </span>
                </div>
                {gap && (
                  <p className="mt-0.5 wrap-anywhere text-muted-foreground">
                    {gap.message}
                  </p>
                )}
              </div>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={!current || !onJumpToFrontier}
                onClick={() =>
                  onJumpToFrontier?.({
                    storyId: report.storyId,
                    stepId: step.stepId,
                    sequence: step.stepSequence,
                  })
                }
              >
                定位步骤 ↗
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
