import type { DomainAcceptanceStep } from '@evidence/acceptance-compiler';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  Button,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  acceptanceCaseKey,
  acceptanceCasesOf,
  type AcceptanceCaseFilter,
  type AcceptanceCaseSelection,
} from '../../model/acceptanceCases';
import type { AcceptanceReceipts } from '../../model/acceptanceReceipts';
import { NegativeCaseEvidence } from './RouteNegativeChecks';

const filters = {
  all: '全部',
  positive: '正向',
  negative: '反例',
} satisfies Record<AcceptanceCaseFilter, string>;

const allFlowsValue = 'all';
const flowOptionPrefix = 'flow:';

export interface DeliveryAcceptanceCaseState {
  filter: AcceptanceCaseFilter;
  selection?: AcceptanceCaseSelection;
  expanded?: boolean;
  prerequisitesExpanded?: boolean;
}

type AcceptanceCase = ReturnType<typeof acceptanceCasesOf>['cases'][number];

function receiptLabel(item: AcceptanceCase) {
  const { receipt } = item;
  if (!receipt) return item.inSession ? '无当前回执' : '未运行';
  const outcome = receipt.skipped ? '已跳过' : receipt.passed ? '通过' : '失败';
  return receipt.status === undefined
    ? outcome
    : `${outcome} · HTTP ${receipt.status}`;
}

function caseTypeLabel(item: AcceptanceCase) {
  if (item.type === 'positive') return '正向';
  return item.evidence.origin === 'derived' ? '自动派生' : '规则反例';
}

export function DeliveryAcceptancePreview({
  analysis,
  storyId,
  standaloneTitle,
  expanded: expandedOverride,
  onExpanded,
  onSelectStory,
  caseState,
  onCaseStateChange,
  acceptanceReceipts,
  domainSteps,
  stale = false,
  onDebugStep,
  scenarioAction,
}: {
  analysis: LiveDeliveryPreview;
  scenarioAction?: ReactNode;
  storyId: string | null;
  standaloneTitle?: string | undefined;
  expanded?: boolean | undefined;
  onExpanded: (expanded: boolean) => void;
  onSelectStory?: ((storyId: string | null) => void) | undefined;
  caseState?: DeliveryAcceptanceCaseState | undefined;
  onCaseStateChange?:
    | ((state: DeliveryAcceptanceCaseState) => void)
    | undefined;
  acceptanceReceipts?: AcceptanceReceipts | null | undefined;
  domainSteps?: readonly DomainAcceptanceStep[] | undefined;
  stale?: boolean;
  onDebugStep?:
    | ((storyId: string, intent: ChainStepOpenIntent) => void)
    | undefined;
}) {
  const [localState, setLocalState] = useState<DeliveryAcceptanceCaseState>({
    filter: 'all',
  });
  const state = caseState ?? localState;
  const update = onCaseStateChange ?? setLocalState;
  const flowSelectId = useId();
  const expanded = expandedOverride ?? !!standaloneTitle;
  const { cases, counts, flows } = useMemo(
    () =>
      acceptanceCasesOf(analysis, {
        storyId,
        filter: state.filter,
        receipts: stale ? null : acceptanceReceipts,
        domainSteps,
      }),
    [analysis, storyId, state.filter, stale, acceptanceReceipts, domainSteps],
  );
  const selectedKey = state.selection && acceptanceCaseKey(state.selection);
  const active = selectedKey
    ? cases.find((item) => acceptanceCaseKey(item.selection) === selectedKey)
    : cases[0];
  const flowTitles = new Map(flows.map(({ id, title }) => [id, title]));
  const selectFilter = (filter: AcceptanceCaseFilter) => {
    if (active && (filter === 'all' || filter === active.type)) {
      update({ ...state, filter });
    } else {
      update({ filter });
    }
  };
  const selectFlow = (id: string | null) => {
    update({ filter: state.filter });
    onSelectStory?.(id);
  };
  const readiness = analysis.storyReadiness?.find(
    (flow) => flow.storyId === storyId,
  );
  const compiledCount = analysis.acceptanceFlows?.find(
    (flow) => flow.id === storyId,
  )?.steps.length;
  const routeLabel = (item: AcceptanceCase) =>
    item.route && `${item.route.method} ${item.route.path}`;
  return (
    <details
      open={expanded}
      onToggle={(event) => {
        if (event.target === event.currentTarget)
          onExpanded(event.currentTarget.open);
      }}
      className="relative mx-3 min-h-16 pt-3 text-xs @lg/delivery-main:mx-5"
    >
      <summary className="cursor-pointer py-2 text-muted-foreground @min-[44rem]/delivery-main:absolute @min-[44rem]/delivery-main:top-5 @min-[44rem]/delivery-main:right-0">
        Bruno 验收用例 · {counts.all} 项
      </summary>
      {expanded && (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-h-12 flex-wrap items-center gap-2 @min-[44rem]/delivery-main:pe-40">
            {standaloneTitle ? (
              <h3 className="font-medium wrap-anywhere">{standaloneTitle}</h3>
            ) : onSelectStory ? (
              <div className="flex min-w-0 items-center gap-2">
                <label className="sr-only" htmlFor={flowSelectId}>
                  验收流程
                </label>
                <SelectField
                  id={flowSelectId}
                  size="sm"
                  value={
                    storyId === null
                      ? allFlowsValue
                      : flowOptionPrefix + storyId
                  }
                  onValueChange={(value) =>
                    selectFlow(
                      value === allFlowsValue
                        ? null
                        : value.slice(flowOptionPrefix.length),
                    )
                  }
                  className="w-56 max-w-full min-w-0"
                >
                  <SelectItem value={allFlowsValue}>全部流程</SelectItem>
                  {flows.map(({ id, title }) => (
                    <SelectItem key={id} value={flowOptionPrefix + id}>
                      {title}
                    </SelectItem>
                  ))}
                </SelectField>
              </div>
            ) : null}
            <ToggleGroup
              type="single"
              aria-label="验收用例类型"
              value={state.filter}
              onValueChange={(value) => {
                if (
                  value === 'all' ||
                  value === 'positive' ||
                  value === 'negative'
                )
                  selectFilter(value);
              }}
              className="flex-wrap bg-transparent"
            >
              {(['all', 'positive', 'negative'] as const).map((filter) => (
                <ToggleGroupItem key={filter} value={filter}>
                  {filters[filter]} · {counts[filter]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="min-w-0">
            {cases.length ? (
              <ul
                aria-label="验收用例"
                className="divide-y divide-border border-b border-border"
              >
                {cases.map((item, index) => {
                  const selected = item === active;
                  const target = item.target;
                  const select = () => {
                    if (!selected || !state.selection)
                      update({
                        filter: state.filter,
                        selection: item.selection,
                      });
                  };
                  return (
                    <li key={acceptanceCaseKey(item.selection)}>
                      <div className="flex min-h-[68px] flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <button
                          type="button"
                          aria-pressed={selected}
                          aria-label={[
                            storyId === null &&
                              flowTitles.get(item.selection.storyId),
                            caseTypeLabel(item),
                            item.sequence !== undefined &&
                              '第 ' + item.sequence + ' 步',
                            item.title,
                            routeLabel(item),
                            item.expectedStatus !== undefined &&
                              '预期 HTTP ' + item.expectedStatus,
                            '本次联调 ' + receiptLabel(item),
                            item.unavailableReason,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          className="grid min-w-0 flex-1 basis-48 gap-2 rounded text-left wrap-anywhere hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={select}
                        >
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px]">
                            <span
                              className="font-semibold tabular-nums"
                              aria-hidden="true"
                            >
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <strong
                              className={
                                selected && state.selection
                                  ? 'text-primary'
                                  : undefined
                              }
                            >
                              {item.title}
                            </strong>
                            <span className="text-muted-foreground">
                              {caseTypeLabel(item)}
                            </span>
                            {storyId === null && (
                              <span>
                                {flowTitles.get(item.selection.storyId)}
                              </span>
                            )}
                            <span className="text-muted-foreground">
                              {item.expectedStatus !== undefined
                                ? '预期 HTTP ' + item.expectedStatus
                                : '预期未生成'}
                            </span>
                            <span className="text-muted-foreground">
                              {receiptLabel(item)}
                            </span>
                          </span>
                          {item.route && (
                            <span className="text-muted-foreground">
                              {routeLabel(item)}
                            </span>
                          )}
                          {item.unavailableReason && (
                            <span className="text-muted-foreground">
                              {item.unavailableReason}
                            </span>
                          )}
                        </button>
                        <div className="ms-auto flex flex-wrap items-center gap-2">
                          {selected &&
                            (item.type === 'negative' || item.compiled) && (
                              <Button
                                size="xs"
                                variant="ghost"
                                aria-expanded={state.expanded ?? false}
                                onClick={() =>
                                  update({
                                    ...state,
                                    selection: item.selection,
                                    expanded: !state.expanded,
                                  })
                                }
                              >
                                {state.expanded ? '收起详情' : '查看详情'}
                              </Button>
                            )}
                          {!stale &&
                            target &&
                            onDebugStep &&
                            (item.type === 'negative' || item.compiled) && (
                              <Button
                                size="xs"
                                variant="ghost"
                                className="text-primary"
                                aria-label={
                                  selected
                                    ? '打开联调'
                                    : '打开联调 · 用例 ' + (index + 1)
                                }
                                onClick={() => {
                                  select();
                                  onDebugStep(target.storyId, target.intent);
                                }}
                              >
                                打开联调 <ArrowUpRight aria-hidden="true" />
                              </Button>
                            )}
                        </div>
                      </div>
                      {selected && (
                        <div
                          className={
                            state.expanded
                              ? 'grid min-w-0 gap-3 rounded-md bg-muted/40 p-3'
                              : 'sr-only'
                          }
                        >
                          <div className="grid grid-cols-2 gap-3">
                            <section aria-label="预期结果">
                              <h4 className="font-medium">预期结果</h4>
                              <p>
                                {active.expectedStatus !== undefined
                                  ? `HTTP ${active.expectedStatus}`
                                  : '未生成'}
                                {' · '}
                                {active.type === 'negative'
                                  ? caseTypeLabel(active)
                                  : active.compiled
                                    ? '编译投影'
                                    : '故事声明'}
                              </p>
                            </section>
                            <section aria-label="本次联调">
                              <h4 className="font-medium">本次联调</h4>
                              <p>{receiptLabel(active)}</p>
                            </section>
                          </div>
                          {state.expanded &&
                            (active.type === 'negative' ? (
                              <NegativeCaseEvidence
                                key={acceptanceCaseKey(active.selection)}
                                item={active.evidence}
                                stale={stale}
                                prerequisitesExpanded={
                                  state.prerequisitesExpanded ?? false
                                }
                                onPrerequisitesExpanded={(
                                  prerequisitesExpanded,
                                ) =>
                                  update({
                                    ...state,
                                    selection: active.selection,
                                    prerequisitesExpanded,
                                  })
                                }
                              />
                            ) : (
                              active.compiled && (
                                <pre
                                  aria-label="编译验收请求"
                                  tabIndex={0}
                                  className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2"
                                >
                                  <code>
                                    {JSON.stringify(active.compiled, null, 2)}
                                  </code>
                                </pre>
                              )
                            ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-wrap items-start gap-2 text-muted-foreground">
                <p>没有符合筛选条件的验收用例。</p>
                {(state.filter !== 'all' ||
                  (storyId && !standaloneTitle && onSelectStory)) && (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      update({ filter: 'all' });
                      if (counts.all === 0 && !standaloneTitle)
                        onSelectStory?.(null);
                    }}
                  >
                    重置用例筛选
                  </Button>
                )}
              </div>
            )}
            {!active && selectedKey && (
              <p role="status" className="text-muted-foreground">
                所选验收用例已失效，请重新选择。
              </p>
            )}
          </div>
          <footer className="sticky bottom-0 flex min-h-14 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface py-2 font-medium tabular-nums">
            <span>
              {[
                compiledCount !== undefined &&
                  '已编译 ' + compiledCount + ' 步',
                readiness &&
                  '可执行前缀 ' + readiness.compiledPrefixLength + ' 步',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {scenarioAction}
          </footer>
        </div>
      )}
    </details>
  );
}
