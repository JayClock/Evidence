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

export function AcceptanceFrontierBanner({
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
  if (!truncated.length) return null;
  return (
    <section
      aria-label="验收前沿截断清单"
      className="mx-3.5 mt-2.5 max-h-[28vh] shrink-0 overflow-auto rounded-[10px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs"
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
          const gap =
            step.ownGaps.find(({ assumptionId }) => assumptionId) ??
            step.ownGaps[0];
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
                    <Badge variant="warning">{gapLabels[gap.category]}</Badge>
                  )}
                  <span className="text-muted-foreground tabular-nums">
                    {report.compiledPrefixLength}/{report.totalSteps} 步已就绪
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
                {gap?.assumptionId ? '回到画布拍板 ↗' : '定位步骤 ↗'}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
