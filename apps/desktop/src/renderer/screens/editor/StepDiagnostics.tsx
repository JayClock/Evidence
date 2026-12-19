import { Sparkles } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import type { HealthFinding } from '@evidence/desktop-feature-delivery';

const labels = {
  example: 'AI 补全示例单据',
  rule: 'AI 修复规则',
  retry: '重新校验',
};

export function StepDiagnostics({
  items,
  onRepair,
  busy,
  checking,
}: {
  items: readonly HealthFinding[];
  onRepair: (item: HealthFinding) => void;
  busy: boolean;
  checking: boolean;
}) {
  return (
    <ul
      aria-label="本步交付诊断"
      className="mx-2.5 mb-2 grid gap-1 rounded-md border border-warning-border bg-warning-subtle px-2 py-1 text-xs text-warning"
    >
      {items.map((item) => {
        const repair = item.repair;
        return (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-1.5"
          >
            <span className="min-w-0 flex-1 wrap-anywhere">
              {item.detail ?? item.label}
            </span>
            {repair && repair in labels && (
              <Button
                size="xs"
                variant="outline"
                disabled={repair === 'retry' ? checking : busy}
                onClick={() => onRepair(item)}
              >
                {repair !== 'retry' && <Sparkles aria-hidden="true" />}
                {labels[repair as keyof typeof labels]}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
