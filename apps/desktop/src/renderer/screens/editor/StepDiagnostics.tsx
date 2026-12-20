import { Sparkles } from 'lucide-react';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import type { HealthFinding } from '@evidence/desktop-feature-delivery';

const labels = {
  example: 'AI 补全示例单据',
  rule: 'AI 修复规则',
  retry: '重新校验',
};

export function StepDiagnostics({
  items,
  inline,
  onRepair,
  busy,
  checking,
}: {
  inline: boolean;
  items: readonly HealthFinding[];
  onRepair: (item: HealthFinding) => void;
  busy: boolean;
  checking: boolean;
}) {
  const list = (
    <ul
      aria-label="本步交付诊断"
      className={cn(
        'grid gap-1 text-xs text-warning',
        inline &&
          'rounded-md border border-warning-border bg-warning-subtle px-2 py-1',
      )}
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
  return inline ? (
    list
  ) : (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs" className="text-warning">
          <Sparkles aria-hidden="true" className="size-3.5" /> 诊断建议{' '}
          {items.length}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="本步诊断建议" align="end" className="w-80">
        {list}
      </PopoverContent>
    </Popover>
  );
}
