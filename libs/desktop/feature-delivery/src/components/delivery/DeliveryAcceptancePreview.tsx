import type { DomainAcceptanceStep } from '@evidence/acceptance-compiler';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { groupDefinedBy, type DomainModelDocument } from '@evidence/schema';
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
  locateSelection?: boolean;
}

type AcceptanceCase = ReturnType<typeof acceptanceCasesOf>['cases'][number];

function receiptLabel(item: AcceptanceCase) {
  const { receipt } = item;
  if (!receipt) return item.inSession ? '无当前回执' : '未运行';
  const outcome = receipt.skipped
    ? '已跳过'
    : receipt.resultUnknown
      ? '结果未知'
      : receipt.passed
        ? '通过'
        : receipt.status === undefined
          ? '调用失败'
          : '断言未通过';
  return [
    item.prerequisiteReceipt
      ? '反例前置请求'
      : item.receiptSource === 'stub'
        ? '本地模拟回执'
        : item.receiptSource === 'backend'
          ? '服务实测回执'
          : undefined,
    outcome,
    receipt.status !== undefined && `HTTP ${receipt.status}`,
  ]
    .filter(Boolean)
    .join(' · ');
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
  document,
  visible = true,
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
  document?: DomainModelDocument | undefined;
  visible?: boolean;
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
  const flowSearchId = useId();
  const [flowSearch, setFlowSearch] = useState('');
  const [filterNotice, setFilterNotice] = useState('');
  const selectedRow = useRef<HTMLButtonElement>(null);
  const expanded = expandedOverride ?? !!standaloneTitle;
  const { cases, counts, flows, receiptsBySource } = useMemo(
    () =>
      acceptanceCasesOf(analysis, {
        storyId,
        filter: state.filter,
        receipts: stale ? null : acceptanceReceipts,
        domainSteps,
        document,
      }),
    [
      analysis,
      storyId,
      state.filter,
      stale,
      acceptanceReceipts,
      domainSteps,
      document,
    ],
  );
  const selectedKey = state.selection && acceptanceCaseKey(state.selection);
  const active = selectedKey
    ? cases.find((item) => acceptanceCaseKey(item.selection) === selectedKey)
    : cases[0];
  const activeExists = !!active;
  useLayoutEffect(() => {
    if (visible && expanded && state.locateSelection && activeExists) {
      selectedRow.current?.scrollIntoView?.({ block: 'nearest' });
      update({ ...state, locateSelection: false });
    }
  }, [visible, expanded, state, activeExists, update]);
  const flowTitles = new Map(flows.map(({ id, title }) => [id, title]));
  const query = flowSearch.trim().toLocaleLowerCase();
  const matchingFlows = query
    ? flows.filter(({ title, id }) =>
        [title, id].some((value) => value.toLocaleLowerCase().includes(query)),
      )
    : flows;
  const flowGroups = groupDefinedBy(matchingFlows, ({ group }) => group);
  const visibleFlows = matchingFlows.length;
  const selectFilter = (filter: AcceptanceCaseFilter) => {
    setFilterNotice('');
    if (active && (filter === 'all' || filter === active.type)) {
      update({ ...state, filter, locateSelection: false });
    } else {
      update({ filter });
    }
  };
  const selectFlow = (id: string | null) => {
    setFlowSearch('');
    onSelectStory?.(id);
    const filter =
      state.filter !== 'all' &&
      counts[state.filter] &&
      acceptanceCasesOf(analysis, {
        storyId: id,
        filter: state.filter,
        document,
      }).cases.length
        ? state.filter
        : 'all';
    setFilterNotice(
      filter === state.filter
        ? ''
        : `「${filters[state.filter]}」筛选无匹配用例，已显示全部用例。`,
    );
    update({ filter });
  };
  const readiness = analysis.storyReadiness?.find(
    (flow) => flow.storyId === storyId,
  );
  const compiledCount = analysis.acceptanceFlows ? counts.requests : undefined;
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
            {onSelectStory ? (
              <div
                role="search"
                aria-label="定位验收流程"
                className="flex min-w-0 flex-wrap items-center gap-2"
              >
                <label className="sr-only" htmlFor={flowSelectId}>
                  验收流程
                </label>
                <Select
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
                >
                  <SelectTrigger
                    id={flowSelectId}
                    size="sm"
                    className="w-48 max-w-full"
                  >
                    <SelectValue>
                      {storyId === null
                        ? '全部流程'
                        : (flowTitles.get(storyId) ??
                          standaloneTitle ??
                          storyId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={allFlowsValue}>全部流程</SelectItem>
                    {[...flowGroups].map(([group, items]) => (
                      <SelectGroup key={group} aria-label={group}>
                        <div
                          aria-hidden="true"
                          className="px-2 pt-2 text-[11px] text-muted-foreground"
                        >
                          {group}
                        </div>
                        {items.map(({ id, title }) => (
                          <SelectItem
                            key={id}
                            value={flowOptionPrefix + id}
                            title={id}
                          >
                            {title}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                {flows.length > 1 && (
                  <>
                    <label htmlFor={flowSearchId} className="sr-only">
                      搜索验收流程
                    </label>
                    <input
                      id={flowSearchId}
                      type="search"
                      value={flowSearch}
                      onChange={(event) =>
                        setFlowSearch(event.currentTarget.value)
                      }
                      placeholder="搜索流程名称"
                      autoCorrect="off"
                      spellCheck={false}
                      className="h-control w-36 max-w-full rounded-control border border-input bg-surface px-2 text-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    {query && (
                      <span role="status" className="text-muted-foreground">
                        {visibleFlows ? `${visibleFlows} 个流程` : '未找到流程'}
                      </span>
                    )}
                  </>
                )}
              </div>
            ) : standaloneTitle ? (
              <h3 className="font-medium wrap-anywhere">{standaloneTitle}</h3>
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
          {filterNotice && (
            <p role="status" className="text-muted-foreground">
              {filterNotice}
            </p>
          )}
          <dl className="grid gap-x-4 gap-y-2 rounded-md border border-border bg-muted/40 px-3 py-2 @lg/delivery-main:grid-cols-2">
            <div>
              <dt className="font-medium">验收准备</dt>
              <dd className="text-muted-foreground">
                {[
                  counts.businessSteps + ' 个业务步骤',
                  compiledCount !== undefined &&
                    compiledCount + ' 条已编译 HTTP 请求',
                  counts.negative + ' 个反例',
                  readiness &&
                    '可执行前缀 ' + readiness.compiledPrefixLength + ' 步',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="font-medium">服务实测</dt>
              <dd className="text-muted-foreground">
                {receiptsBySource.backend
                  ? `${receiptsBySource.backend} 条服务实测回执`
                  : '无当前后端回执'}
                {receiptsBySource.stub > 0 &&
                  ` · ${receiptsBySource.stub} 条本地模拟回执`}
              </dd>
              {!receiptsBySource.backend && onDebugStep && (
                <dd className="text-muted-foreground">
                  在联调环境选择测试后端，发送请求后查看回执。
                </dd>
              )}
            </div>
          </dl>
          <div className="min-w-0">
            {cases.length ? (
              <ul
                aria-label="验收用例"
                className="divide-y divide-border border-b border-border"
              >
                {cases.map((item, index) => {
                  const selected = item === active;
                  const target = item.target;
                  const flowId = item.selection.storyId;
                  const showFlow =
                    storyId === null &&
                    cases[index - 1]?.selection.storyId !== flowId;
                  const select = () => {
                    if (!selected || !state.selection)
                      update({
                        filter: state.filter,
                        selection: item.selection,
                      });
                  };
                  return (
                    <li key={acceptanceCaseKey(item.selection)}>
                      {showFlow && (
                        <h3 className="border-b border-border bg-muted/40 px-2 py-1.5 font-semibold wrap-anywhere">
                          {flowTitles.get(flowId) ?? flowId}
                        </h3>
                      )}
                      <div className="flex min-h-[68px] flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <button
                          ref={selected ? selectedRow : undefined}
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
                            '执行回执 ' + receiptLabel(item),
                            item.unavailableReason,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          className="grid min-w-0 flex-1 basis-48 gap-2 rounded text-left wrap-anywhere hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={select}
                        >
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px]">
                            {item.sequence !== undefined && (
                              <span className="font-medium tabular-nums">
                                {item.type === 'negative' ? '源自第 ' : '第 '}
                                {item.sequence} 步
                              </span>
                            )}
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
                              {item.type === 'positive'
                                ? item.compiled
                                  ? '正向 HTTP 请求'
                                  : '业务步'
                                : caseTypeLabel(item)}
                            </span>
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
                                    locateSelection: false,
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
                            <section aria-label="执行回执">
                              <h4 className="font-medium">执行回执</h4>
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
                                    locateSelection: false,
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
                      selectFilter('all');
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
          {scenarioAction && (
            <footer className="sticky bottom-0 flex min-h-14 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface py-2">
              {scenarioAction}
            </footer>
          )}
        </div>
      )}
    </details>
  );
}
