import { useId, useLayoutEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  CircleCheck,
  CircleAlert,
  Sparkles,
} from 'lucide-react';
import { Button, DisclosureContent, cn } from '@evidence/desktop-ui-kit';
import type { HealthAction } from '../../model/modelHealthFindings';

export interface PreflightFinding {
  id: string;
  label: string;
  blocking: boolean;
  story?: { sequence: number; flowId?: string };
  category?: 'example' | 'rule' | 'assumption';
  detail?: string;
  routeIds?: readonly string[];
  repair?: 'example' | 'rule' | 'retry' | 'inquiry' | 'simulate';
}

export interface PreflightStoryProgress {
  id: string;
  title: string;
  total: number;
  exampleReady?: number;
  routeCount: number;
  compiled?: number;
  blocked: boolean;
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
  expandRequest,
  stories,
  error,
  context,
  busy,
  onCheck,
  onRepairBlockers,
  onAction,
  canLocate,
  canDebug,
  canRestore,
}: {
  findings: readonly Finding[];
  checking: boolean;
  ready: boolean;
  initiallyExpanded?: boolean;
  expandRequest?: number;
  stories?: readonly PreflightStoryProgress[];
  error?: string | null;
  context?: ReactNode;
  busy?: boolean;
  onCheck: () => void;
  onRepairBlockers?: () => void;
  onAction?: (action: HealthAction, finding: Finding) => void;
  canLocate?: (finding: Finding) => boolean;
  canDebug?: (finding: Finding) => boolean;
  canRestore?: boolean;
}) {
  const [expanded, setExpanded] = useState(
    initiallyExpanded ?? expandRequest !== undefined,
  );
  // A fresh check entry opens its list, while subsequent toggles stay local.
  useLayoutEffect(() => {
    if (expandRequest !== undefined) setExpanded(true);
  }, [expandRequest]);
  const listId = useId();
  const blockers = findings.filter(({ blocking }) => blocking);
  const suggestions = findings.filter(({ blocking }) => !blocking);
  const summary = checking
    ? '正在检查…'
    : blockers.length
      ? `${blockers.length} 项阻断交付`
      : ready
        ? '未发现交付阻断'
        : '待校验';
  const assumptionCount = blockers.filter(
    ({ category }) => category === 'assumption',
  ).length;
  const exampleCount = new Set(
    blockers
      .filter(({ category }) => category === 'example')
      .map(({ story, id }) =>
        story?.flowId ? `${story.flowId}#${story.sequence}` : id,
      ),
  ).size;
  const ruleCount = blockers.filter(
    ({ category }) => category === 'rule',
  ).length;
  return (
    <section
      aria-label="交付前检查"
      className={cn(
        'px-[22px] pt-2 text-xs',
        stories ? 'pb-9' : 'border-b border-border pb-2',
      )}
    >
      {context}
      {stories ? (
        <>
          <div className="min-h-[82px] space-y-2 rounded-lg bg-muted/60 p-2.5">
            <h2 className="text-[13px] font-semibold" role="status">
              {summary}
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {assumptionCount} 条待确认口径 · {exampleCount} 项示例缺口 ·{' '}
              {ruleCount} 项规则问题
            </p>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </div>
          <ul className="mt-2 divide-y divide-border border-t border-border">
            {stories.map(
              ({
                id,
                title,
                total,
                exampleReady,
                routeCount,
                compiled,
                blocked,
              }) => {
                const complete =
                  ready && !checking && !blocked && compiled === total;
                const Icon = complete ? CircleCheck : CircleAlert;
                return (
                  <li
                    key={id}
                    className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2 tabular-nums"
                  >
                    <span className="flex items-center gap-2 text-[13px] font-semibold">
                      <Icon
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {title}
                    </span>
                    <span className="flex flex-wrap gap-x-2 text-muted-foreground">
                      <span>
                        {exampleReady === undefined
                          ? '示例待检查'
                          : `示例 ${exampleReady} / ${total} 步`}
                      </span>
                      {(!complete || routeCount !== total) && (
                        <span>
                          路由 {routeCount} / {total}
                        </span>
                      )}
                      {!complete && compiled !== undefined && (
                        <span>
                          已编译 {compiled} / {total}
                        </span>
                      )}
                      {complete && (
                        <span className="font-medium text-success">已就绪</span>
                      )}
                      {blocked && (
                        <span className="font-medium text-warning">
                          有待处理项
                        </span>
                      )}
                    </span>
                  </li>
                );
              },
            )}
          </ul>
        </>
      ) : (
        <h2 className="text-sm font-semibold">
          交付前检查{' '}
          <span
            role="status"
            className="text-xs font-normal text-muted-foreground"
          >
            {summary}
          </span>
        </h2>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Button
          size="xs"
          variant="outline"
          onClick={onCheck}
          disabled={checking}
        >
          重新检查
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
            {expanded ? '收起检查清单' : '展开检查清单'}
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
      {stories && (
        <p className="mt-2 text-muted-foreground">
          复查当前项目的模型和交付预览。
        </p>
      )}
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
                          {item.detail && (
                            <span className="block text-muted-foreground">
                              {item.detail}
                            </span>
                          )}
                          {item.category === 'assumption' &&
                            !canLocate?.(item) && (
                              <span className="block text-muted-foreground">
                                这条口径没有可定位的故事步骤。
                              </span>
                            )}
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
                            {canDebug?.(item) && (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => onAction('debug', item)}
                              >
                                联调此步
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
