import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  Button,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { useId, useMemo, useState } from 'react';
import {
  acceptanceCaseKey,
  acceptanceCasesOf,
  type AcceptanceCaseFilter,
  type AcceptanceCaseSelection,
  type DomainAcceptanceStep,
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
}: {
  analysis: LiveDeliveryPreview;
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
  const target = active?.target;
  const routeLabel = (item: AcceptanceCase) =>
    item.route && `${item.route.method} ${item.route.path}`;
  return (
    <details
      open={expanded}
      onToggle={(event) => {
        if (event.target === event.currentTarget)
          onExpanded(event.currentTarget.open);
      }}
      className="m-2 rounded-md border border-border bg-surface px-3 py-2 text-xs"
    >
      <summary className="cursor-pointer font-medium">
        Bruno 验收用例 · {counts.all} 项
      </summary>
      {expanded && (
        <div className="mt-3 grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {standaloneTitle ? (
              <h3 className="font-medium wrap-anywhere">{standaloneTitle}</h3>
            ) : onSelectStory ? (
              <div className="flex min-w-0 items-center gap-2">
                <label htmlFor={flowSelectId}>验收流程</label>
                <SelectField
                  id={flowSelectId}
                  size="xs"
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
                  className="min-w-0 max-w-60"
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
              className="flex-wrap"
            >
              {(['all', 'positive', 'negative'] as const).map((filter) => (
                <ToggleGroupItem key={filter} value={filter}>
                  {filters[filter]} · {counts[filter]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-3 @min-[48rem]/delivery-main:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            {cases.length ? (
              <ul
                aria-label="验收用例"
                className="grid min-w-0 content-start divide-y divide-border"
              >
                {cases.map((item) => (
                  <li key={acceptanceCaseKey(item.selection)}>
                    <Button
                      size="xs"
                      variant="ghost"
                      aria-pressed={item === active}
                      className="h-auto w-full flex-col items-start whitespace-normal wrap-anywhere py-1.5 text-start aria-pressed:bg-accent"
                      onClick={() => {
                        if (item !== active || !state.selection)
                          update({
                            filter: state.filter,
                            selection: item.selection,
                          });
                      }}
                    >
                      <span>
                        {caseTypeLabel(item)} ·{' '}
                        {item.sequence !== undefined &&
                          `第 ${item.sequence} 步 · `}
                        {item.title}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
                        {storyId === null && (
                          <span>{flowTitles.get(item.selection.storyId)}</span>
                        )}
                        {item.route && <code>{routeLabel(item)}</code>}
                        {item.expectedStatus !== undefined && (
                          <span>预期 HTTP {item.expectedStatus}</span>
                        )}
                        <span>本次联调 · {receiptLabel(item)}</span>
                      </span>
                      {item.unavailableReason && (
                        <span className="text-muted-foreground">
                          {item.unavailableReason}
                        </span>
                      )}
                    </Button>
                  </li>
                ))}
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
            {active ? (
              <div className="grid min-w-0 content-start gap-2 border-border @min-[48rem]/delivery-main:border-s @min-[48rem]/delivery-main:ps-3">
                <h3 className="font-semibold wrap-anywhere">{active.title}</h3>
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
                <div className="flex flex-wrap gap-2">
                  {(active.type === 'negative' || active.compiled) && (
                    <Button
                      size="xs"
                      variant="outline"
                      aria-expanded={state.expanded ?? false}
                      onClick={() =>
                        update({
                          ...state,
                          selection: active.selection,
                          expanded: !state.expanded,
                        })
                      }
                    >
                      {state.expanded ? '收起详情' : '查看详情'}
                    </Button>
                  )}
                  {!stale && target && onDebugStep && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        if (!state.selection)
                          update({ ...state, selection: active.selection });
                        onDebugStep(target.storyId, target.intent);
                      }}
                    >
                      打开联调
                    </Button>
                  )}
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
                      onPrerequisitesExpanded={(prerequisitesExpanded) =>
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
                        <code>{JSON.stringify(active.compiled, null, 2)}</code>
                      </pre>
                    )
                  ))}
              </div>
            ) : selectedKey ? (
              <p role="status" className="text-muted-foreground">
                所选验收用例已失效，请重新选择。
              </p>
            ) : null}
          </div>
        </div>
      )}
    </details>
  );
}
