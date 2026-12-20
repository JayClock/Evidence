import type { StoryReviewRequest } from '@evidence/schema';
import {
  Button,
  Empty,
  EmptyTitle,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { Code, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type {
  VariationComparisonFilter,
  VariationComparisonRestoreState,
  VariationComparisonRow as Row,
  VariationComparisonSelection,
  VariationComparisonSide,
  VariationComparisonVisitTarget,
} from '../../model/variationComparison';
import {
  classificationLabels,
  VariationComparisonRow,
} from './VariationComparisonRow';

const filters = ['all', 'changed', 'shared', 'single'] as const;
const rowElements = (viewport: HTMLElement) =>
  Array.from(viewport.querySelectorAll<HTMLElement>('[data-variation-row]'));
const toggleKey = (keys: readonly string[], key: string, add: boolean) =>
  add ? [...keys, key] : keys.filter((item) => item !== key);

export function VariationComparisonView({
  baseStoryId,
  baseTitle,
  variantTitle,
  examples,
  variantId,
  invalidCandidate,
  rows,
  loading,
  error,
  busy,
  engineering,
  restoreState,
  originStepRef,
  onBack,
  onSelect,
  onRetry,
  onVisit,
  onDraft,
}: {
  baseStoryId: string;
  baseTitle: string;
  variantTitle?: string;
  examples: readonly { id: string; title: string }[];
  variantId?: string;
  invalidCandidate: boolean;
  rows: readonly Row[];
  loading: boolean;
  error?: string;
  busy: boolean;
  engineering: boolean;
  restoreState?: VariationComparisonRestoreState;
  originStepRef?: string;
  onBack: () => void;
  onSelect: (id: string) => void;
  onRetry: () => void;
  onVisit: (target: VariationComparisonVisitTarget) => boolean;
  onDraft: (
    task: string,
    kind?: Extract<StoryReviewRequest, { kind: 'variation' }>['variationKind'],
  ) => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const select = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const pendingRestore = useRef(restoreState);
  const [filter, setFilter] = useState<VariationComparisonFilter>(
    restoreState?.filter ?? 'all',
  );
  const [localEngineering, setLocalEngineering] = useState(
    restoreState?.engineering ?? engineering,
  );
  const [expanded, setExpanded] = useState({
    variantId,
    rows: restoreState && variantId ? restoreState.expandedRowKeys : undefined,
    system: restoreState && variantId ? restoreState.expandedSystemRowKeys : [],
  });
  const [visitError, setVisitError] = useState<VariationComparisonSelection>();
  const [restoreMessage, setRestoreMessage] = useState<string>();
  if (expanded.variantId !== variantId) {
    setExpanded({ variantId, rows: undefined, system: [] });
    setVisitError(undefined);
    setRestoreMessage(undefined);
  }

  const sourceKey = rows.find(
    ({ base }) => base?.stepRef === originStepRef,
  )?.key;
  const firstKey = sourceKey ?? rows[0]?.key;
  const openRows = expanded.rows ?? (firstKey ? [firstKey] : []);
  const visible =
    filter === 'all'
      ? rows
      : rows.filter(({ classification }) => classification === filter);
  const ready = !!variantId && !loading && !error;
  const unverifiedCount = rows.filter(
    ({ classification }) => classification === 'unverified',
  ).length;
  const titles = { base: baseTitle, variant: variantTitle ?? '对照例' };

  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const saved = pendingRestore.current;
    const container = viewport.current;
    if (!saved || !container) return;
    if (!variantId || variantId !== saved.variantStoryId) {
      pendingRestore.current = undefined;
      (select.current ?? back.current)?.focus({ preventScroll: true });
      return;
    }
    if (!ready) {
      if (error && document.activeElement === back.current)
        retry.current?.focus({ preventScroll: true });
      return;
    }
    pendingRestore.current = undefined;
    const elements = rowElements(container);
    const selected = elements.find(
      (element) => element.dataset['variationRow'] === saved.selected.rowKey,
    );
    const scrollRow = elements.find(
      (element) => element.dataset['variationRow'] === saved.scroll.rowKey,
    );
    const anchor = scrollRow ?? selected;
    if (anchor)
      container.scrollTop +=
        anchor.getBoundingClientRect().top -
        container.getBoundingClientRect().top -
        (scrollRow ? saved.scroll.offset : 0);
    const actions = Array.from(
      selected?.querySelectorAll<HTMLElement>('[data-variation-side]') ?? [],
    );
    const original = actions.find(
      (item) =>
        item.dataset['variationSide'] === saved.selected.side &&
        item.dataset['variationField'] === saved.selected.fieldName,
    );
    const step = actions.find(
      (item) =>
        item.dataset['variationSide'] === saved.selected.side &&
        !item.dataset['variationField'],
    );
    if (!original) {
      setRestoreMessage(
        step
          ? '原字段已无法定位，可查看这一步。'
          : '原对照位置已变化，请重新选择步骤。',
      );
    }
    (
      original ??
      step ??
      selected?.querySelector<HTMLElement>('[data-variation-row-toggle]') ??
      container.querySelector<HTMLElement>('[data-state="on"][role="radio"]') ??
      back.current
    )?.focus({ preventScroll: true });
  }, [error, ready, variantId, rows]);

  const visit = (
    row: Row,
    side: VariationComparisonSide,
    fieldName?: string,
  ) => {
    const target = row[side]?.target;
    const container = viewport.current;
    if (!target || !variantId || !container) return;
    const elements = rowElements(container);
    const viewportTop = container.getBoundingClientRect().top;
    const anchor =
      elements.find(
        (item) => item.getBoundingClientRect().bottom > viewportTop,
      ) ?? elements.find((item) => item.dataset['variationRow'] === row.key);
    const selected = { rowKey: row.key, side, fieldName };
    const restoreState = {
      baseStoryId,
      variantStoryId: variantId,
      filter,
      engineering: localEngineering,
      expandedRowKeys: openRows,
      expandedSystemRowKeys: expanded.system,
      selected,
      scroll: {
        rowKey: anchor?.dataset['variationRow'] ?? row.key,
        offset: anchor ? anchor.getBoundingClientRect().top - viewportTop : 0,
      },
    } satisfies VariationComparisonRestoreState;
    if (
      !onVisit({
        ...target,
        side,
        fieldName,
        variantStoryId: variantId,
        restoreState,
      })
    )
      setVisitError(selected);
  };

  return (
    <section
      ref={viewport}
      aria-label="双例同屏对照"
      className="@container h-full overflow-auto bg-background text-sm"
    >
      <header className="sticky top-0 z-10 border-b border-border bg-surface px-5 py-3 max-[479px]:px-3 max-[479px]:py-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-semibold">双例同屏对照</h1>
          <Button
            ref={back}
            size="icon-xs"
            variant="ghost"
            aria-label="返回全景履约故事"
            title="返回全景履约故事"
            onClick={onBack}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-3 flex items-center gap-4 max-[479px]:mt-2 max-[479px]:gap-2">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">主例</span>
            <strong className="truncate">{baseTitle}</strong>
          </div>
          {examples.length > 0 && (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="shrink-0 text-xs text-muted-foreground">
                对照例
              </span>
              <Select
                value={variantId ?? ''}
                onValueChange={(id) => {
                  pendingRestore.current = undefined;
                  onSelect(id);
                }}
              >
                <SelectTrigger
                  ref={select}
                  aria-label="选择对照故事"
                  className="min-w-0 max-w-full flex-1"
                >
                  <SelectValue placeholder="请选择第二例" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {examples.map(({ id, title }) => (
                      <SelectItem key={id} value={id}>
                        {title}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        {variantId && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {ready && (
              <ToggleGroup
                type="single"
                aria-label="对照范围"
                value={filter}
                className="max-w-full flex-wrap"
                onValueChange={(value) => {
                  if (value) setFilter(value as VariationComparisonFilter);
                }}
              >
                {filters.map((id) => (
                  <ToggleGroupItem key={id} value={id}>
                    {id === 'all' ? '全部' : classificationLabels[id]}{' '}
                    {id === 'all'
                      ? rows.length
                      : rows.filter(
                          ({ classification }) => classification === id,
                        ).length}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
            <Button
              size="xs"
              variant="outline"
              aria-pressed={localEngineering}
              onClick={() => {
                pendingRestore.current = undefined;
                setLocalEngineering(!localEngineering);
              }}
            >
              <Code aria-hidden="true" data-icon="inline-start" />
              工程详情
            </Button>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground max-[479px]:hidden">
          签约前是否询价影响签约入口、订购数量与价格。共享履约按接口和规则判断，示例值可不同。
        </p>
        {invalidCandidate && (
          <p role="status" className="mt-2 text-xs text-warning">
            所选第二例已不可用。
            {examples.length > 0 ? '请重新选择。' : '可以补写第二例。'}
          </p>
        )}
        {(loading || error) && (
          <div className="mt-2 flex items-center gap-2">
            {loading && <p role="status">正在加载对照故事…</p>}
            {error && (
              <>
                <p role="alert" className="text-destructive">
                  无法加载对照 · {error}
                </p>
                <Button
                  ref={retry}
                  size="xs"
                  variant="outline"
                  onClick={onRetry}
                >
                  重试
                </Button>
              </>
            )}
          </div>
        )}
        {ready && unverifiedCount > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            有 {unverifiedCount} 步待核对，在「全部」中查看。
          </p>
        )}
        {restoreMessage && (
          <p role="status" className="mt-2 text-xs">
            {restoreMessage}
          </p>
        )}
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 bg-background px-5 py-2 max-[479px]:px-3">
        {examples.length === 0 && (
          <Empty>
            <EmptyTitle>暂无可对照的第二例</EmptyTitle>
          </Empty>
        )}
        {visible.map((row) => (
          <VariationComparisonRow
            key={row.key}
            row={row}
            titles={titles}
            source={row.key === sourceKey}
            engineering={localEngineering}
            expanded={openRows.includes(row.key)}
            systemExpanded={expanded.system.includes(row.key)}
            visitError={visitError?.rowKey === row.key ? visitError : undefined}
            onExpand={(open) =>
              setExpanded((state) => ({
                ...state,
                rows: toggleKey(openRows, row.key, open),
              }))
            }
            onExpandSystem={(open) =>
              setExpanded((state) => ({
                ...state,
                system: toggleKey(state.system, row.key, open),
              }))
            }
            onVisit={(side, fieldName) => visit(row, side, fieldName)}
          />
        ))}
        {ready && visible.length === 0 && (
          <Empty>
            <EmptyTitle>此范围没有对应步骤</EmptyTitle>
            {filter !== 'all' && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => setFilter('all')}
              >
                查看全部
              </Button>
            )}
          </Empty>
        )}
      </div>
      <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-5 py-3 max-[479px]:px-3 max-[479px]:py-2">
        <div className="flex flex-wrap gap-2">
          {(variantId || invalidCandidate) && (
            <>
              <Button
                size="xs"
                variant="outline"
                disabled={busy || !ready}
                onClick={() =>
                  onDraft(
                    '请起草抽离签约前渠道的方案，说明共用签约和履约步骤。',
                    'pre_contract',
                  )
                }
              >
                抽离签约前渠道
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={busy || !ready}
                onClick={() =>
                  onDraft(
                    '请起草复用履约的方案，核对可复用步骤、确认凭据、角色和依赖方向。',
                    'roleify_and_invert_dependency',
                  )
                }
              >
                复用履约
              </Button>
              <Button size="xs" variant="ghost" onClick={onBack}>
                暂不抽象
              </Button>
            </>
          )}
          {examples.length === 0 && (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() =>
                onDraft(
                  '请起草可对照的第二例，明确改变的输入及其与主例共用的履约事实。',
                )
              }
            >
              补写第二例
            </Button>
          )}
        </div>
      </footer>
    </section>
  );
}
