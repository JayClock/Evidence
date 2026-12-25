import { useId, useState, type ReactNode, type Ref } from 'react';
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
  expanded,
  onExpandedChange,
  triggerRef,
  onAcceptance,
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
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  triggerRef: Ref<HTMLButtonElement>;
  onAcceptance?: (storyId: string) => void;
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
  const listId = useId();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const blockers = findings.filter(({ blocking }) => blocking);
  const suggestions = findings.filter(({ blocking }) => !blocking);
  const checkedStories =
    stories?.filter(({ exampleReady }) => exampleReady !== undefined) ?? [];
  const completeExamples = checkedStories.filter(
    ({ total, exampleReady }) => total > 0 && exampleReady === total,
  ).length;
  const summary = checking
    ? '正在检查模型…'
    : error
      ? '模型检查未完成'
      : blockers.length
        ? `${blockers.length} 项阻断交付`
        : ready
          ? '模型检查通过'
          : '模型待检查';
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
  const passed = ready && !checking && blockers.length === 0 && !error;
  const StatusIcon = passed ? CircleCheck : CircleAlert;
  return (
    <section
      aria-label="交付前检查"
      className="border-b border-border px-3 pt-1.5 pb-3 text-xs @lg/delivery-main:px-5"
    >
      <div className="rounded-lg border border-border bg-muted/40 px-3">
        <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-2">
          <span
            role="status"
            className={cn(
              'flex items-center gap-1 font-medium',
              passed ? 'text-success' : 'text-muted-foreground',
            )}
          >
            <StatusIcon aria-hidden="true" className="size-4" />
            {summary}
          </span>
          <Button
            ref={triggerRef}
            size="xs"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => onExpandedChange(!expanded)}
          >
            交付前检查
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)',
                expanded && 'rotate-180',
              )}
            />
          </Button>
          <Button
            className="ml-auto"
            size="xs"
            variant="outline"
            onClick={onCheck}
            disabled={checking}
          >
            重新检查
          </Button>
        </div>
        {error && (
          <p role="alert" className="pb-2 text-destructive">
            {error}
          </p>
        )}
        <DisclosureContent id={listId} open={expanded}>
          {context}
          <div className="pb-2 text-muted-foreground">
            <strong className="font-medium text-foreground">离线演练</strong>
            {' · '}
            {ready && checkedStories.length
              ? `${completeExamples}/${checkedStories.length} 个已核对流程的示例完整`
              : '示例待核对'}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 text-muted-foreground">
            <span>
              {assumptionCount} 条待确认口径 · {exampleCount} 项示例缺口 ·{' '}
              {ruleCount} 项规则问题
            </span>
            {suggestions.length > 0 && (
              <Button
                size="xs"
                variant="ghost"
                className="text-primary"
                aria-expanded={showSuggestions}
                onClick={() => setShowSuggestions(!showSuggestions)}
              >
                建议完善 · {suggestions.length}
                <ChevronDown
                  aria-hidden="true"
                  className={cn(showSuggestions && 'rotate-180')}
                />
              </Button>
            )}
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
          </div>
          {stories && stories.length > 0 && (
            <ul className="divide-y divide-border border-t border-border">
              {stories.map(
                ({
                  id,
                  title,
                  total,
                  exampleReady,
                  routeCount,
                  compiled,
                  blocked,
                }) => (
                  <li
                    key={id}
                    className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 py-1 tabular-nums"
                  >
                    <span className="text-[13px] font-semibold wrap-anywhere">
                      {title}
                    </span>
                    <span className="flex flex-wrap gap-x-2 text-muted-foreground">
                      <span>
                        {exampleReady === undefined
                          ? '示例待检查'
                          : `演练示例 ${exampleReady} / ${total} 步`}
                      </span>
                      <span>
                        HTTP 绑定 {routeCount} / {total} 步
                      </span>
                      {compiled !== undefined && (
                        <span>
                          可联调前缀 {compiled} / {total} 步
                        </span>
                      )}
                      {blocked && (
                        <span className="font-medium text-warning">
                          有待处理项
                        </span>
                      )}
                    </span>
                    {onAcceptance && (
                      <Button
                        className="ml-auto text-primary"
                        variant="ghost"
                        size="xs"
                        onClick={() => onAcceptance(id)}
                        aria-label={`查看验收 · ${title}`}
                      >
                        查看验收 <ArrowUpRight aria-hidden="true" />
                      </Button>
                    )}
                  </li>
                ),
              )}
            </ul>
          )}
          {[
            { title: '阻断交付', items: blockers },
            { title: '建议完善', items: showSuggestions ? suggestions : [] },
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
      </div>
    </section>
  );
}
