import type { CardSummary } from '../../cardSummary';
import { roleLabelStyle } from './NodeBadges';

export function NodeMetaFooter({
  summary,
  time,
}: {
  summary: CardSummary;
  time: string | null;
}) {
  const fields = summary.attributes.slice(0, 1);
  const remaining =
    summary.remainingAttributes + summary.attributes.length - fields.length;
  return (
    <div
      data-card-meta=""
      className="flex shrink-0 flex-col gap-0.5 border-t border-border bg-muted/45 px-2 py-1 text-[9px] leading-tight text-secondary-foreground tabular-nums"
    >
      {time !== null ? (
        <div className="truncate" title={time}>
          时间：{time}
        </div>
      ) : null}
      {fields.map((field) => (
        <div
          key={field.name}
          className="flex min-w-0 items-center gap-1 text-secondary-foreground"
          title={`${field.label}${field.valueType === undefined ? '' : `: ${field.valueType}`}`}
        >
          <span className="truncate font-mono">
            {field.name}
            {field.valueType === undefined ? '' : `: ${field.valueType}`}
            {field.key ? ' · 核心要素' : ''}
          </span>
          {field.derived && (
            <span
              role="img"
              aria-label="派生字段"
              title="按公式计算"
              className="shrink-0 text-info"
            >
              🔒
            </span>
          )}
        </div>
      ))}
      {fields.length === 0 ? <span>无属性</span> : null}
      {remaining > 0 ? <span>另有 {remaining} 个字段</span> : null}
      <div className="flex justify-between gap-1">
        <span>核心要素 {summary.keyDataCount}</span>
        {summary.rules.length ? (
          <span
            className="rounded px-1"
            style={roleLabelStyle}
            title={summary.rules.join('、')}
          >
            规则 {summary.rules.length}
          </span>
        ) : null}
      </div>
    </div>
  );
}
