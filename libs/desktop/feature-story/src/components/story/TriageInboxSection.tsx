import { useId, useState } from 'react';
import { ArrowUpRight, Check, ChevronRight } from 'lucide-react';
import { Button, DisclosureContent, cn } from '@evidence/desktop-ui-kit';
import type { TriageItem } from '../../model/triageItems';

const keyOf = ({ kind, id }: TriageItem) => `${kind}:${id}`;
const chevron =
  'size-3 shrink-0 motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)';

export function TriageInboxSection({
  items,
  onSelect,
  collapseCount,
  activeItem,
}: {
  items: readonly TriageItem[];
  onSelect: (item: TriageItem) => void;
  collapseCount: number;
  activeItem?: Pick<TriageItem, 'kind' | 'id'>;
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

  const { rows } = listState;
  if (!listState.seen) return null;
  const hasMore = rows.length > 4;
  const clear = items.length === 0;
  const showEmpty = clear && rows.length === 0;

  const renderRow = (item: TriageItem) => {
    const key = keyOf(item);
    const active = activeItem?.kind === item.kind && activeItem.id === item.id;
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
      className={cn(
        'mb-2 rounded-md border p-1.5 transition-[background-color,border-color] duration-(--duration-state)',
        clear
          ? 'border-success-border bg-success-subtle'
          : 'border-warning-border bg-warning-subtle',
      )}
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setDisclosure({ collapseCount, open: !open, more })}
          className={cn(
            'flex w-full items-center gap-1 rounded px-1 py-1 text-start text-xs font-semibold focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary',
            clear ? 'text-success' : 'text-warning',
          )}
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(chevron, open && 'rotate-90')}
          />
          <span className="flex-1">待确认收件箱</span>
          {clear && <Check aria-hidden="true" className="size-3" />}
          <span className="tabular-nums">{items.length}</span>
        </button>
      </h3>
      <DisclosureContent id={contentId} open={open}>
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
              {more ? '收起' : `展开其余 ${Math.max(0, items.length - 3)} 项`}
            </Button>
          </>
        )}
        <DisclosureContent open={showEmpty}>
          <p role="status" className="px-1 py-1 text-[11px] text-success">
            暂无待确认项
          </p>
        </DisclosureContent>
      </DisclosureContent>
    </section>
  );
}
