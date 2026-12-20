import { useEffect, useMemo, useRef, type ReactNode } from 'react';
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

import { createLedgerColumns } from './domainLedgerColumns';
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
const HEADER_HEIGHT = 40;
const ROW_HEIGHT = 48;

interface DomainLedgerTableProps {
  ledger: ReturnType<typeof useEntityLedger>;
  selectedNodeId: string | null;
  onRevealOnGraph: (entityId: string) => void;
  renderStoryAction?: (entityId: string) => ReactNode;
}

export const DomainLedgerTable = ({
  ledger,
  selectedNodeId,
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
  } = ledger;
  const scrollRef = useRef<HTMLDivElement>(null);
  const columns = useMemo(
    () => createLedgerColumns(onRevealOnGraph, renderStoryAction),
    [onRevealOnGraph, renderStoryAction],
  );
  const table = useReactTable({
    data: rows,
    columns,
    state: {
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
  const selectedIndex = rows.findIndex(({ id }) => id === selectedNodeId);
  useEffect(() => {
    if (selectedIndex >= 0)
      virtualizer.scrollToIndex(selectedIndex, { align: 'auto' });
    else virtualizer.scrollToOffset(0);
  }, [category, query, selectedIndex, virtualizer]);

  const items = virtualizer.getVirtualItems();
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
        className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 bg-background px-4 py-6 lg:px-8"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-full overflow-x-auto">
            <TabsList aria-label="台账筛选" className="h-8 rounded-lg">
              {CATEGORY_OPTIONS.map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="whitespace-nowrap"
                >
                  {label} ({counts[value]})
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <label className="flex items-center gap-1.5 text-xs">
            <Checkbox
              checked={showTechnical}
              onCheckedChange={(checked) => setShowTechnical(checked === true)}
            />
            显示技术列（ID / 英文名 / 接口 / 字段 / 规则）
          </label>
          <div className="relative w-60 max-w-full">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-2.5 top-2 size-4 text-muted-foreground"
            />
            <Input
              type="search"
              size="md"
              aria-label="筛选业务对象"
              placeholder="筛选名称、ID、接口、角色或领域…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full ps-8"
            />
          </div>
        </div>

        <TabsContent
          value={category}
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-auto scroll-pt-10 rounded-lg border border-border bg-surface focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
                        'border-b border-border px-4 text-[11px] font-semibold text-muted-foreground',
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
                const selected = row.id === selectedNodeId;
                return (
                  <tr
                    key={row.id}
                    aria-rowindex={item.index + 2}
                    data-ledger-row={row.id}
                    data-selected={selected || undefined}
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
                            'truncate border-b border-muted px-4',
                            isRowHeader &&
                              'sticky left-0 z-10 bg-inherit font-normal',
                            isRowHeader &&
                              selected &&
                              'shadow-[inset_2px_0_var(--color-primary)]',
                          )}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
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
          {rows.length === 0 ? (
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
