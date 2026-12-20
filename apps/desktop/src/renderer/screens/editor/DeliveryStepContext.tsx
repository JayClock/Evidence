import type { HealthFinding } from '@evidence/desktop-feature-delivery';
import type { DeliveryStoryStepBinding } from '@evidence/desktop-contracts/delivery';
import { Button } from '@evidence/desktop-ui-kit';

export function stepFindings(items: readonly HealthFinding[] = []) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function localStatus(
  items: readonly HealthFinding[],
  sequence: number,
  frontier?: number,
) {
  if (items.some((item) => item.blocking && item.category === 'rule'))
    return '本步未通过规则校验。';
  if (items.some((item) => item.category === 'example'))
    return '本步示例有缺口。';
  if (items.some((item) => item.blocking)) return '本步有交付阻断。';
  if (frontier !== undefined && frontier < sequence)
    return '本步等待前序第 ' + frontier + ' 步通过。';
  return '本步没有局部校验阻断。';
}

export function DeliveryStepContext({
  title,
  binding,
  route,
  findings,
  frontier,
  progress,
  pending,
  current,
  onLocate,
  onDebug,
  hasExample,
}: {
  title: string;
  binding?: DeliveryStoryStepBinding;
  route?: string;
  findings: readonly HealthFinding[];
  frontier?: number;
  progress?: { total: number; exampleReady?: number; compiled?: number };
  pending: number;
  current: boolean;
  hasExample?: boolean;
  onLocate?: () => void;
  onDebug?: () => void;
}) {
  return (
    <section
      aria-label="当前流程交付诊断"
      className="mb-2 space-y-1 rounded-lg border border-border p-2.5 text-[13px]"
    >
      <h2 className="font-semibold">
        {title}
        {binding &&
          ' · 第 ' + binding.sequence + ' 步 · ' + binding.workObjectLabel}
      </h2>
      {binding && (
        <p className="wrap-anywhere text-muted-foreground">
          {route ?? binding.bindingError ?? '未绑定接口'} ·{' '}
          {hasExample === undefined
            ? '示例待检查'
            : hasExample
              ? '本步示例完整'
              : '本步示例有缺口'}
        </p>
      )}
      <p>
        {current && binding
          ? localStatus(findings, binding.sequence, frontier)
          : '正在核对本步。'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {progress?.exampleReady !== undefined && (
          <span>
            示例 {progress.exampleReady}/{progress.total}
          </span>
        )}
        {progress?.compiled !== undefined && (
          <span>可执行前缀 {progress.compiled} 步</span>
        )}
        <span>本流程待确认口径 {pending} 项</span>
        {frontier !== undefined && <span>流程验收前沿在第 {frontier} 步</span>}
        {onLocate && (
          <Button size="xs" variant="outline" onClick={onLocate}>
            定位前沿
          </Button>
        )}
        {onDebug && (
          <Button size="xs" variant="outline" onClick={onDebug}>
            联调此步
          </Button>
        )}
      </div>
    </section>
  );
}
