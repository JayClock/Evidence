import { useId, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  DisclosureContent,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence/desktop-ui-kit';
import type { TriageFilter, TriageItem } from '../../model/triageItems';

const keyOf = ({ kind, id }: TriageItem) => `${kind}:${id}`;
const chevron =
  'size-3 shrink-0 motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)';

export function TriageInboxSection({
  items,
  onSelect,
  collapseCount,
  activeItem,
  controls,
  onAskStep,
}: {
  items: readonly TriageItem[];
  onSelect: (item: TriageItem) => void;
  collapseCount: number;
  activeItem?: Pick<TriageItem, 'kind' | 'id'>;
  onAskStep?: () => void;
  controls?: {
    filter: TriageFilter;
    onFilter: (filter: TriageFilter) => void;
    onList: () => void;
    onDiscuss: () => void;
    onNext?: () => void;
  };
}) {
  const contentId = useId();
  const moreId = useId();
  const [listState, setListState] = useState({
    observed: items,
    rows: items,
    seen: items.length > 0,
  });
  const [disclosure, setDisclosure] = useState({
    collapseCount,
    open: true,
    more: false,
  });
  const open = disclosure.collapseCount === collapseCount && disclosure.open;
  const more = disclosure.collapseCount === collapseCount && disclosure.more;
  const liveById = new Map(items.map((item) => [keyOf(item), item]));

  if (items !== listState.observed) {
    // Leave a resolved row in its original slot until its exit finishes.
    const rows = [...items];
    listState.rows.forEach((row, index) => {
      if (!liveById.has(keyOf(row))) rows.splice(index, 0, row);
    });
    setListState({
      observed: items,
      rows,
      seen: listState.seen || items.length > 0,
    });
  }

  const filter = controls?.filter ?? 'all';
  const rows = listState.rows.filter(
    ({ kind }) => filter === 'all' || kind === filter,
  );
  const visibleCount = items.filter(
    ({ kind }) => filter === 'all' || kind === filter,
  ).length;
  if (!listState.seen && !onAskStep) return null;
  const hasMore = rows.length > 4;
  const clear = items.length === 0;
  const showEmpty = clear && rows.length === 0;

  const renderRow = (item: TriageItem) => {
    const key = keyOf(item);
    const active =
      liveById.has(key) &&
      activeItem?.kind === item.kind &&
      activeItem.id === item.id;
    return (
      <li key={key}>
        <DisclosureContent
          open={liveById.has(key)}
          onExited={() =>
            setListState((current) =>
              current.observed.some((live) => keyOf(live) === key)
                ? current
                : {
                    ...current,
                    rows: current.rows.filter((row) => keyOf(row) !== key),
                  },
            )
          }
        >
          <button
            type="button"
            disabled={!liveById.has(key)}
            onClick={() => {
              const live = liveById.get(key);
              if (live) onSelect(live);
            }}
            data-triage-kind={item.kind}
            data-triage-id={item.id}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'group flex w-full items-center gap-1 rounded px-1 py-1 text-start text-xs transition-[background-color,color] duration-(--duration-state) ease-(--ease-state) hover:bg-background focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary',
              active && 'bg-accent font-semibold text-primary hover:bg-accent',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate" title={item.title}>
                {item.title}
              </span>
              <span className="flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
                <span
                  className={cn(
                    'shrink-0 rounded px-1',
                    item.kind === 'assumption'
                      ? 'bg-warning-subtle text-warning'
                      : 'bg-info-subtle text-info',
                  )}
                >
                  {item.kind === 'assumption' ? '口径' : '争议'}
                </span>
                <span className="truncate" title={item.flowTitle}>
                  {item.flowTitle} · 第 {item.sequence} 步
                </span>
              </span>
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className="size-3 shrink-0 motion-safe:transition-[translate] duration-(--duration-state) ease-(--ease-state) motion-safe:group-hover:translate-[1.5px_-1.5px] motion-safe:group-focus-visible:translate-[1.5px_-1.5px]"
            />
          </button>
        </DisclosureContent>
      </li>
    );
  };

  return (
    <section
      aria-label="待确认收件箱"
      className="mb-2 rounded-lg border border-border bg-surface px-2.5 py-1.5"
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setDisclosure({ collapseCount, open: !open, more })}
          className="flex min-h-6 w-full items-center gap-2 rounded text-start text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(chevron, open && 'rotate-90')}
          />
          <span className="flex-1">待确认收件箱</span>
          <span className="rounded bg-muted/60 px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {items.length}
          </span>
        </button>
      </h3>
      <DisclosureContent
        id={contentId}
        open={open}
        className="pointer-coarse:grid-cols-1"
      >
        {controls && !clear && (
          <div className="flex flex-wrap items-center gap-1 py-1">
            <ToggleGroup
              type="single"
              aria-label="审阅筛选"
              value={filter}
              className="pointer-coarse:max-w-full pointer-coarse:flex-wrap *:touch-target"
              onValueChange={(value) => {
                if (value) controls.onFilter(value as TriageFilter);
              }}
            >
              <ToggleGroupItem value="all">全部</ToggleGroupItem>
              <ToggleGroupItem value="assumption">口径</ToggleGroupItem>
              <ToggleGroupItem value="dispute">争议</ToggleGroupItem>
            </ToggleGroup>
            {controls.onNext && (
              <Button size="xs" variant="ghost" onClick={controls.onNext}>
                下一项
              </Button>
            )}
          </div>
        )}
        {controls && !clear && !visibleCount && (
          <p role="status" className="px-1 text-xs text-muted-foreground">
            当前类别暂无待办，另有 {items.length} 项
            <Button
              size="xs"
              variant="ghost"
              className="touch-target"
              onClick={() => controls.onFilter('all')}
            >
              恢复全部
            </Button>
          </p>
        )}
        <ul>{(hasMore ? rows.slice(0, 3) : rows).map(renderRow)}</ul>
        {hasMore && (
          <>
            <DisclosureContent id={moreId} open={more}>
              <ul>{rows.slice(3).map(renderRow)}</ul>
            </DisclosureContent>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-expanded={more}
              aria-controls={moreId}
              onClick={() =>
                setDisclosure({ collapseCount, open: true, more: !more })
              }
            >
              {more ? '收起' : `展开其余 ${Math.max(0, visibleCount - 3)} 项`}
            </Button>
          </>
        )}
        <DisclosureContent open={showEmpty}>
          <p
            role="status"
            className="flex min-h-8 items-center gap-1.5 px-1 text-xs text-success"
          >
            <CheckCircle2 aria-hidden="true" className="size-3.5" />
            暂无待确认项
          </p>
          {(onAskStep || controls) && (
            <Button
              size="xs"
              variant="ghost"
              className="mb-1 px-1 text-primary"
              onClick={onAskStep ?? controls?.onDiscuss}
            >
              <Sparkles size={14} aria-hidden="true" data-icon="inline-start" />
              向 AI 提出本步骤疑问
            </Button>
          )}
        </DisclosureContent>
        {controls && listState.seen && (
          <div className="flex flex-wrap gap-1">
            <Button size="xs" variant="ghost" onClick={controls.onList}>
              完整清单
            </Button>
            {!clear && (
              <Button size="xs" variant="ghost" onClick={controls.onDiscuss}>
                {visibleCount ? '和 AI 审阅' : '向 AI 提问'}
              </Button>
            )}
          </div>
        )}
      </DisclosureContent>
    </section>
  );
}
