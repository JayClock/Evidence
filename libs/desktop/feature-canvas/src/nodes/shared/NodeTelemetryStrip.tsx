import type { CardSummary } from '../../cardSummary';

export function NodeTelemetryStrip({
  summary,
  routeLabel,
}: {
  summary: CardSummary;
  routeLabel?: string;
}) {
  return (
    <div
      data-node-telemetry=""
      className="flex h-6 shrink-0 items-center justify-between gap-1 rounded-b-[inherit] border-t border-border bg-muted/45 px-2 font-mono text-[9px] whitespace-nowrap text-secondary-foreground tabular-nums"
    >
      <span className="truncate" title={routeLabel}>
        {routeLabel ??
          (summary.totalAttributes
            ? `核心 ${summary.keyDataCount}/${summary.totalAttributes}`
            : '0 字段')}
      </span>
      <span className="flex min-w-0 gap-2">
        {summary.rules.length > 0 && (
          <span className="truncate" title={summary.rules.join('、')}>
            CEL {summary.rules.length}
          </span>
        )}
        {summary.derivedCount > 0 && (
          <span className="truncate">
            <span aria-hidden="true">🔒 </span>派生 {summary.derivedCount}
          </span>
        )}
      </span>
    </div>
  );
}
