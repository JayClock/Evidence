import { useEffect, useRef, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Search } from 'lucide-react';
import {
  Checkbox,
  cn,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@evidence/desktop-ui-kit';

import { ledgerColumns, LedgerRowActions } from './domainLedgerColumns';
import type { useEntityLedger } from './useEntityLedger';
import type { LedgerCategory } from './entityLedgerProjection';

const CATEGORY_OPTIONS = [
  ['all', '全部对象'],
  ['evidence', '业务凭证'],
  ['bound_route', '已绑定接口'],
] as const satisfies readonly (readonly [LedgerCategory, string])[];
const EMPTY_MESSAGES: Record<LedgerCategory, string> = {
  all: '当前暂无业务对象。',
  evidence: '当前暂无业务凭证。',
  bound_route: '当前暂无已绑定接口的业务对象。',
};
const HEADER_HEIGHT = 34;
const ROW_HEIGHT = 38;

interface DomainLedgerTableProps {
  ledger: ReturnType<typeof useEntityLedger>;
  selectedNodeId: string | null;
  returnRowId?: string;
  onRevealOnGraph: (entityId: string) => void;
  renderStoryAction?: (entityId: string) => ReactNode;
}

export const DomainLedgerTable = ({
  ledger,
  selectedNodeId,
  returnRowId,
  onRevealOnGraph,
  renderStoryAction,
}: DomainLedgerTableProps) => {
  const {
    category,
    setCategory,
    query,
    setQuery,
    counts,
    rows,
    showTechnical,
    setShowTechnical,
    bindingsKnown,
  } = ledger;
  const scrollRef = useRef<HTMLDivElement>(null);
  const table = useReactTable({
    data: rows,
    columns: ledgerColumns,
    state: {
      columnSizing: renderStoryAction ? { actions: 285 } : {},
      columnVisibility: {
        id: showTechnical,
        name: showTechnical,
        routes: showTechnical,
        derivedCount: showTechnical,
        fieldCount: showTechnical,
        invariants: showTechnical,
      },
    },
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  });
  const bodyRows = table.getRowModel().rows;
  const leaves = table.getVisibleLeafColumns();
  const virtualizer = useVirtualizer({
    count: bodyRows.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: (index) => bodyRows[index]?.id ?? index,
    estimateSize: () => ROW_HEIGHT,
    paddingStart: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
    overscan: 10,
    initialRect: { width: 1200, height: 640 },
  });
  const anchorId = returnRowId ?? selectedNodeId;
  const selectedIndex = rows.findIndex(({ id }) => id === anchorId);
  useEffect(() => {
    if (selectedIndex >= 0)
      virtualizer.scrollToIndex(selectedIndex, { align: 'auto' });
    else virtualizer.scrollToOffset(0);
  }, [category, query, selectedIndex, virtualizer]);

  const items = virtualizer.getVirtualItems();
  const restoredRow = useRef<string>(undefined);
  useEffect(() => {
    if (!returnRowId) {
      restoredRow.current = undefined;
      return;
    }
    if (restoredRow.current === returnRowId || selectedIndex < 0) return;
    const row = Array.from(
      scrollRef.current?.querySelectorAll<HTMLElement>('[data-ledger-row]') ??
        [],
    ).find(({ dataset }) => dataset.ledgerRow === returnRowId);
    if (!row) return;
    restoredRow.current = returnRowId;
    row.focus({ preventScroll: true });
  }, [items, returnRowId, selectedIndex]);
  const before = (items[0]?.start ?? HEADER_HEIGHT) - HEADER_HEIGHT;
  const after =
    virtualizer.getTotalSize() - (items.at(-1)?.end ?? HEADER_HEIGHT);

  return (
    <Tabs
      asChild
      value={category}
      onValueChange={(value) => setCategory(value as LedgerCategory)}
    >
      <section
        aria-label="业务总台账"
        data-region="domain-ledger"
        className="flex h-full min-h-0 w-full min-w-0 flex-col gap-2.5 bg-surface px-4 pb-4 pt-3"
      >
        <div className="relative shrink-0">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-[7px] size-4 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="筛选业务对象"
            placeholder="筛选名称、ID、字段、接口、角色、领域或故事…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-[30px] w-full ps-8"
          />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 max-w-full overflow-x-auto">
            <TabsList aria-label="台账筛选" className="h-[30px] rounded-md">
              {CATEGORY_OPTIONS.map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="whitespace-nowrap"
                >
                  {label} (
                  {value === 'bound_route' && !bindingsKnown
                    ? '—'
                    : counts[value]}
                  )
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <label
            className="ml-auto flex items-center gap-1.5 text-xs"
            title="ID、英文名、接口、字段与规则"
          >
            <Checkbox
              checked={showTechnical}
              onCheckedChange={(checked) => setShowTechnical(checked === true)}
            />
            显示技术列
          </label>
        </div>

        {!bindingsKnown && (
          <p role="status" className="text-xs text-muted-foreground">
            正在确认接口绑定，当前状态未知。
          </p>
        )}
        {returnRowId &&
          selectedIndex === -1 &&
          (bindingsKnown || category !== 'bound_route') && (
            <p role="status" className="text-xs text-muted-foreground">
              原对象已移除或不在当前筛选结果中。
            </p>
          )}

        <TabsContent
          value={category}
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-auto scroll-pt-[34px] rounded-md border border-border bg-surface focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <table
            aria-rowcount={rows.length + 1}
            className="w-full table-fixed border-separate border-spacing-0 text-left text-xs text-foreground"
            style={{ minWidth: table.getTotalSize() }}
          >
            <caption className="sr-only">业务总台账</caption>
            <colgroup>
              {leaves.map((column) => (
                <col
                  key={column.id}
                  style={
                    column.id === 'invariants'
                      ? undefined
                      : { width: column.getSize() }
                  }
                />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-20 bg-background">
              {table.getHeaderGroups().map((group) => (
                <tr
                  key={group.id}
                  aria-rowindex={1}
                  style={{ height: HEADER_HEIGHT }}
                >
                  {group.headers.map((header) => (
                    <th
                      key={header.id}
                      scope="col"
                      className={cn(
                        'border-b border-border px-3 text-[11px] font-semibold text-muted-foreground',
                        header.column.id === 'label' &&
                          'sticky left-0 z-10 bg-background',
                      )}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              <SpacerRow height={before} columns={leaves.length} />
              {items.map((item) => {
                const row = bodyRows[item.index];
                if (row === undefined) return null;
                const selected = row.id === anchorId;
                return (
                  <tr
                    key={row.id}
                    aria-rowindex={item.index + 2}
                    data-ledger-row={row.id}
                    data-selected={selected || undefined}
                    tabIndex={row.id === returnRowId ? -1 : undefined}
                    className={cn(
                      selected
                        ? 'bg-accent'
                        : item.index % 2 === 0
                          ? 'bg-surface'
                          : 'bg-muted/40',
                      !selected && 'hover:bg-background',
                    )}
                    style={{ height: ROW_HEIGHT }}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const isRowHeader = cell.column.id === 'label';
                      const Cell = isRowHeader ? 'th' : 'td';
                      return (
                        <Cell
                          key={cell.id}
                          scope={isRowHeader ? 'row' : undefined}
                          className={cn(
                            'truncate border-b border-muted px-3',
                            isRowHeader &&
                              'sticky left-0 z-10 bg-inherit font-normal',
                            isRowHeader &&
                              selected &&
                              'shadow-[inset_2px_0_var(--color-primary)]',
                          )}
                        >
                          {cell.column.id === 'actions' ? (
                            <LedgerRowActions
                              row={row.original}
                              onRevealOnGraph={onRevealOnGraph}
                              renderStoryAction={renderStoryAction}
                            />
                          ) : (
                            flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )
                          )}
                        </Cell>
                      );
                    })}
                  </tr>
                );
              })}
              <SpacerRow height={after} columns={leaves.length} />
            </tbody>
          </table>
          {rows.length === 0 &&
          (bindingsKnown || category !== 'bound_route') ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              {query.trim()
                ? '未找到匹配的业务对象。'
                : EMPTY_MESSAGES[category]}
            </p>
          ) : null}
        </TabsContent>
        <p role="status" className="sr-only">
          {rows.length} 个匹配的业务对象
        </p>
      </section>
    </Tabs>
  );
};

const SpacerRow = ({ height, columns }: { height: number; columns: number }) =>
  height > 0 ? (
    <tr aria-hidden="true">
      <td colSpan={columns} className="p-0" style={{ height }} />
    </tr>
  ) : null;
