import type { StoryReviewRequest } from '@evidence/model-session/story-review';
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
import { Code, ListFilter, X } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  BusinessComparisonRow as Row,
  ComparisonSource,
  VariationComparisonFilter,
  VariationComparisonRestoreState,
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

// A fork is the run between two aligned steps. Render its independent lists
// in their own columns without inventing any matches between their items.
function comparisonSections(rows: readonly Row[]) {
  const sections: (
    | { row: Row }
    | { key: string; base: Row[]; variant: Row[] }
  )[] = [];
  let fork: Row[] = [];
  const flush = () => {
    const base = fork.filter((row) => row.base);
    const variant = fork.filter((row) => row.variant);
    if (base.length && variant.length)
      sections.push({ key: fork[0].key, base, variant });
    else for (const row of fork) sections.push({ row });
    fork = [];
  };
  for (const row of rows) {
    if (row.kind === 'variation_fork') fork.push(row);
    else {
      flush();
      sections.push({ row });
    }
  }
  flush();
  return sections;
}

export function VariationComparisonView({
  baseStoryId,
  baseTitle,
  variantTitle,
  examples,
  variantId,
  invalidCandidate,
  rows,
  resultAvailable,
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
  onViewConcept,
  onDraft,
}: {
  baseStoryId: string;
  baseTitle: string;
  variantTitle?: string;
  examples: readonly { id: string; title: string }[];
  variantId?: string;
  invalidCandidate: boolean;
  rows: readonly Row[];
  resultAvailable: boolean;
  loading: boolean;
  error?: string;
  busy: boolean;
  engineering: boolean;
  restoreState?: VariationComparisonRestoreState;
  originStepRef?: string;
  onBack: () => void;
  onSelect: (id: string) => void;
  onRetry?: () => void;
  onVisit: (target: VariationComparisonVisitTarget) => boolean;
  onViewConcept?: (
    entityId: string,
    attribute: string | undefined,
    location: { flowId: string; stepKey: string },
    restoreState: VariationComparisonRestoreState,
  ) => void;
  onDraft: (
    task: string,
    kind?: Extract<StoryReviewRequest, { kind: 'variation' }>['variationKind'],
  ) => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const select = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const differenceToggle = useRef<HTMLButtonElement>(null);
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

  const sourceKey =
    originStepRef &&
    rows.find(({ base }) => base?.stepRef === originStepRef)?.key;
  const firstKey = sourceKey ?? rows[0]?.key;
  const differenceOnly = filter === 'differences';
  const allSections = useMemo(() => comparisonSections(rows), [rows]);
  const differingRowKeys = useMemo(
    () =>
      rows.filter(({ hasDifferences }) => hasDifferences).map(({ key }) => key),
    [rows],
  );
  const sections = allSections.filter((section) => {
    if (filter === 'all') return true;
    if (differenceOnly)
      return !('row' in section) || section.row.hasDifferences;
    return (
      ('row' in section ? section.row.classification : 'single') === filter
    );
  });
  const initial = allSections.find((section) =>
    'row' in section
      ? section.row.key === firstKey
      : section.base.some(({ key }) => key === firstKey) ||
        section.variant.some(({ key }) => key === firstKey),
  );
  const openRows =
    expanded.rows ??
    (differenceOnly
      ? differingRowKeys
      : initial && !('row' in initial)
        ? [initial.base, initial.variant].map(
            (column) =>
              (column.find(({ key }) => key === firstKey) ?? column[0]).key,
          )
        : firstKey
          ? [firstKey]
          : []);
  const ready = !!variantId && resultAvailable && !loading && !error;
  const unverifiedCount = rows.filter(
    ({ classification }) => classification === 'unverified',
  ).length;
  const titles =
    baseTitle === variantTitle
      ? { base: `${baseTitle}（主例）`, variant: `${variantTitle}（对照例）` }
      : { base: baseTitle, variant: variantTitle ?? '对照例' };

  useLayoutEffect(() => {
    if (!viewport.current?.contains(document.activeElement))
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
    container.scrollLeft = saved.scroll.left ?? 0;
    const actions = Array.from(
      selected?.querySelectorAll<HTMLElement>('[data-variation-side]') ?? [],
    );
    const original = actions.find(
      (item) =>
        item.dataset['variationSide'] === saved.selected.side &&
        item.dataset['variationField'] === saved.selected.fieldName &&
        item.dataset['variationAction'] === saved.selected.action &&
        item.dataset['variationSource'] === saved.selected.sourceStepRef &&
        item.dataset['variationSourceField'] === saved.selected.sourceFieldName,
    );
    const step = actions.find(
      (item) =>
        item.dataset['variationSide'] === saved.selected.side &&
        !item.dataset['variationField'] &&
        !item.dataset['variationSource'] &&
        item.dataset['variationAction'] === saved.selected.action,
    );
    if (!original) {
      setRestoreMessage(
        step
          ? saved.selected.sourceStepRef
            ? '原来源已无法定位，可查看这一步。'
            : '原字段已无法定位，可查看这一步。'
          : '原对照位置已变化，请重新选择步骤。',
      );
    }
    (
      original ??
      step ??
      selected?.querySelector<HTMLElement>('[data-variation-row-toggle]') ??
      (saved.filter === 'differences' ? differenceToggle.current : null) ??
      container.querySelector<HTMLElement>('[data-state="on"][role="radio"]') ??
      back.current
    )?.focus({ preventScroll: true });
  }, [error, ready, variantId, rows]);

  const visit = (
    row: Row,
    side: VariationComparisonSide,
    fieldName?: string,
    action?: 'glossary',
    source?: ComparisonSource,
  ) => {
    const entry = row[side];
    const target = source ?? entry?.target;
    const container = viewport.current;
    if (!target || !variantId || !container) return;
    const elements = rowElements(container);
    const viewportTop = container.getBoundingClientRect().top;
    const anchor =
      elements.find(
        (item) => item.getBoundingClientRect().bottom > viewportTop,
      ) ?? elements.find((item) => item.dataset['variationRow'] === row.key);
    const selected = {
      rowKey: row.key,
      side,
      fieldName,
      ...(action && { action }),
      ...(source && {
        sourceStepRef: source.stepRef,
        sourceFieldName: source.fieldName,
      }),
    };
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
        ...(container.scrollLeft && { left: container.scrollLeft }),
      },
    } satisfies VariationComparisonRestoreState;
    if (action === 'glossary') {
      if (entry?.conceptEntityId)
        onViewConcept?.(
          entry.conceptEntityId,
          fieldName,
          { flowId: target.flowId, stepKey: target.stepRef },
          restoreState,
        );
      return;
    }
    if (
      !onVisit({
        flowId: target.flowId,
        stepRef: target.stepRef,
        side,
        fieldName: source ? source.fieldName : fieldName,
        variantStoryId: variantId,
        restoreState,
      })
    )
      setVisitError(selected);
  };

  const renderRow = (row: Row, independent = false) => (
    <VariationComparisonRow
      key={row.key}
      row={row}
      independent={independent}
      titles={titles}
      source={row.key === sourceKey}
      engineering={localEngineering}
      differenceOnly={differenceOnly}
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
      onLocateSource={(side, source, fieldName) =>
        visit(row, side, fieldName, undefined, source)
      }
      onViewConcept={
        onViewConcept &&
        ((side, fieldName) => visit(row, side, fieldName, 'glossary'))
      }
    />
  );

  return (
    <section
      ref={viewport}
      aria-label="双例同屏对照"
      className="@container flex h-full min-h-0 flex-col overflow-auto bg-surface text-sm"
    >
      <header className="sticky top-0 z-10 shrink-0 bg-surface">
        <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border px-3 @min-[480px]:min-h-[52px] @min-[480px]:px-5">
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
        <div className="space-y-2 px-3 py-2 @min-[480px]:px-5 @min-[480px]:py-3">
          <div className="grid grid-cols-2 items-center gap-x-2">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 text-xs text-muted-foreground">
                主例
              </span>
              <strong className="truncate" title={baseTitle}>
                {baseTitle}
              </strong>
            </div>
            {examples.length > 0 && (
              <div className="flex min-w-0 items-center gap-2">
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
                    className="min-w-0"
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              {ready && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    ref={differenceToggle}
                    type="button"
                    size="sm"
                    variant={differenceOnly ? 'default' : 'outline'}
                    aria-pressed={differenceOnly}
                    onClick={() => {
                      setFilter(differenceOnly ? 'all' : 'differences');
                      setExpanded((state) => ({ ...state, rows: undefined }));
                    }}
                  >
                    <ListFilter aria-hidden="true" data-icon="inline-start" />
                    只看差异 {differingRowKeys.length}
                  </Button>
                  <ToggleGroup
                    type="single"
                    aria-label="对照范围"
                    value={differenceOnly ? '' : filter}
                    className="max-w-full flex-wrap bg-transparent p-0"
                    onValueChange={(value) => {
                      if (!value) return;
                      setFilter(value as (typeof filters)[number]);
                      if (differenceOnly)
                        setExpanded((state) => ({ ...state, rows: undefined }));
                    }}
                  >
                    {filters.map((id) => (
                      <ToggleGroupItem
                        key={id}
                        value={id}
                        className="h-control border border-transparent data-[state=on]:border-border data-[state=on]:shadow-none"
                      >
                        {id === 'all' ? '全部' : classificationLabels[id]}{' '}
                        {id === 'all'
                          ? rows.length
                          : rows.filter(
                              ({ classification }) => classification === id,
                            ).length}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                aria-pressed={localEngineering}
                className="ml-auto"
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
          {invalidCandidate && (
            <p role="status" className="text-xs text-warning">
              所选第二例已不可用。
              {examples.length > 0 ? '请重新选择。' : '可以补写第二例。'}
            </p>
          )}
          {(loading || error) && (
            <div className="flex items-center gap-2">
              {loading && <p role="status">正在加载对照故事…</p>}
              {error && (
                <>
                  <p role="alert" className="text-destructive">
                    无法加载对照 · {error}
                  </p>
                  {onRetry && (
                    <Button
                      ref={retry}
                      size="xs"
                      variant="outline"
                      onClick={onRetry}
                    >
                      重试
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
          {ready && differenceOnly && rows.length > differingRowKeys.length && (
            <p role="status" className="text-xs text-muted-foreground">
              已收起 {rows.length - differingRowKeys.length}{' '}
              步共同上下文，查看全部可展开。
            </p>
          )}
          {ready && unverifiedCount > 0 && !differenceOnly && (
            <p className="text-xs text-muted-foreground">
              有 {unverifiedCount} 步待核对，在「全部」中查看。
            </p>
          )}
          {restoreMessage && (
            <p role="status" className="text-xs">
              {restoreMessage}
            </p>
          )}
        </div>
      </header>
      <div className="flex w-full flex-1 flex-col gap-2 px-3 pb-2 @min-[480px]:px-5">
        {examples.length === 0 && (
          <Empty>
            <EmptyTitle>暂无可对照的第二例</EmptyTitle>
          </Empty>
        )}
        {sections.map((section) => {
          if ('row' in section) return renderRow(section.row);
          return (
            <div
              key={section.key}
              className="grid grid-cols-1 gap-2 @min-[640px]:grid-cols-2"
            >
              {[section.base, section.variant].map((column) => (
                <div key={column[0].key} className="min-w-0 space-y-2">
                  {column.map((row) => renderRow(row, true))}
                </div>
              ))}
            </div>
          );
        })}
        {ready && sections.length === 0 && (
          <Empty>
            <EmptyTitle>
              {differenceOnly ? '两例暂无已知差异' : '此范围没有对应步骤'}
            </EmptyTitle>
            {filter !== 'all' && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  setFilter('all');
                  if (differenceOnly)
                    setExpanded((state) => ({ ...state, rows: undefined }));
                }}
              >
                查看全部
              </Button>
            )}
          </Empty>
        )}
      </div>
      <footer className="sticky bottom-0 z-10 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-2 @min-[480px]:min-h-14 @min-[480px]:px-5">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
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
          {(variantId || invalidCandidate) && (
            <Button size="sm" variant="outline" onClick={onBack}>
              暂不抽象
            </Button>
          )}
        </div>
        {(variantId || invalidCandidate) && (
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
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
              size="sm"
              variant="default"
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
          </div>
        )}
      </footer>
    </section>
  );
}
