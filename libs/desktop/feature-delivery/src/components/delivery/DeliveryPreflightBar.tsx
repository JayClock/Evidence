import { useId, useState } from 'react';
import { ArrowUpRight, ChevronDown, RefreshCw, Sparkles } from 'lucide-react';
import { Button, DisclosureContent, cn } from '@evidence/desktop-ui-kit';

export type PreflightAction = 'locate' | 'restore' | 'repair';

export interface PreflightFinding {
  id: string;
  label: string;
  blocking: boolean;
  story?: { sequence: number };
  routeIds?: readonly string[];
  repair?: 'example' | 'rule' | 'retry' | 'inquiry' | 'simulate';
}

const repairLabels = {
  example: 'AI 补全示例单据',
  rule: 'AI 修复规则',
  retry: '重新校验',
  inquiry: 'AI 协助澄清',
  simulate: '在画布中推演',
};

export function DeliveryPreflightBar<Finding extends PreflightFinding>({
  findings,
  checking,
  ready,
  initiallyExpanded,
  busy,
  onCheck,
  onRepairBlockers,
  onAction,
  canLocate,
  canRestore,
}: {
  findings: readonly Finding[];
  checking: boolean;
  ready: boolean;
  initiallyExpanded?: boolean;
  busy?: boolean;
  onCheck: () => void;
  onRepairBlockers?: () => void;
  onAction?: (action: PreflightAction, finding: Finding) => void;
  canLocate?: (finding: Finding) => boolean;
  canRestore?: boolean;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded ?? false);
  const listId = useId();
  const blockers = findings.filter(({ blocking }) => blocking);
  const suggestions = findings.filter(({ blocking }) => !blocking);
  const summary = blockers.length
    ? `${blockers.length} 项阻断交付`
    : checking
      ? '正在检查…'
      : ready
        ? '未发现交付阻断'
        : '待校验';
  return (
    <section
      aria-label="交付前检查"
      className="border-b border-border bg-surface px-[18px] py-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <span
            aria-hidden="true"
            className={cn(
              'size-2 rounded-full',
              blockers.length
                ? 'bg-destructive'
                : ready && !checking
                  ? 'bg-success'
                  : 'bg-warning',
            )}
          />
          交付前检查{' '}
          <span
            role="status"
            className="text-xs font-normal text-muted-foreground"
          >
            {summary}
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="xs"
            variant="outline"
            onClick={onCheck}
            disabled={checking}
          >
            <RefreshCw aria-hidden="true" /> 重新检查
          </Button>
          {blockers.length > 0 && onRepairBlockers && (
            <Button
              size="xs"
              variant="outline"
              onClick={onRepairBlockers}
              disabled={busy}
            >
              <Sparkles aria-hidden="true" /> 一键 AI 修复全部阻断
            </Button>
          )}
          {findings.length > 0 && (
            <Button
              size="xs"
              variant="ghost"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? '收起检查清单' : '展开检查清单'}{' '}
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)',
                  expanded && 'rotate-180',
                )}
              />
            </Button>
          )}
        </div>
      </div>
      {findings.length > 0 && (
        <DisclosureContent id={listId} open={expanded}>
          {[
            { title: '阻断交付', items: blockers },
            { title: '建议完善', items: suggestions },
          ].map(
            ({ title, items }) =>
              items.length > 0 && (
                <section
                  key={title}
                  aria-label={title}
                  className="mt-2 rounded-md border border-border"
                >
                  <h3 className="border-b border-border px-2 py-1.5 font-semibold">
                    {title} · {items.length}
                  </h3>
                  <ul className="divide-y divide-border">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5"
                      >
                        <p className="min-w-0 flex-1 wrap-anywhere">
                          {item.label}
                        </p>
                        {onAction && (
                          <div className="flex flex-wrap gap-1">
                            {canLocate?.(item) && (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => onAction('locate', item)}
                              >
                                {item.story
                                  ? `定位第 ${item.story.sequence} 步`
                                  : '在工程视角定位'}{' '}
                                <ArrowUpRight aria-hidden="true" />
                              </Button>
                            )}
                            {!!item.routeIds?.length && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={!canRestore || busy}
                                onClick={() => onAction('restore', item)}
                              >
                                恢复上游路由
                              </Button>
                            )}
                            {item.repair && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={
                                  item.repair === 'retry' ? checking : busy
                                }
                                onClick={() => onAction('repair', item)}
                              >
                                {repairLabels[item.repair]}
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </DisclosureContent>
      )}
    </section>
  );
}
