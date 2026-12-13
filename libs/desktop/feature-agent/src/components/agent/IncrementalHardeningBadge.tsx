import { cn } from '@evidence/desktop-ui-kit';

const states = {
  awaiting_decision: { label: '待拍板', color: 'bg-warning' },
  pending: { label: '待检查', color: 'bg-info' },
  stale: { label: '待重新检查', color: 'bg-warning' },
  working: { label: '检查中', color: 'bg-info' },
  ready: { label: '已就绪', color: 'bg-success' },
} as const;

export function IncrementalHardeningBadge({
  status,
}: {
  status: keyof typeof states;
}) {
  const { label, color } = states[status];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground">
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', color)} />
      {label}
    </span>
  );
}
