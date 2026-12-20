import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Download } from 'lucide-react';
import { Button, cn, Empty, EmptyTitle } from '@evidence/desktop-ui-kit';

import { downloadLedgerCsv } from './domainLedgerCsv';
import type { LedgerEntityRow } from './entityLedgerProjection';
import {
  ObjectName,
  ObjectRowActions,
  objectListColumns,
} from './objectListColumns';

const HEADER_HEIGHT = 34;
const ROW_HEIGHT = 38;
const INITIAL_VIEWPORT = { width: 1060, height: 480 };
const coreRowModel = getCoreRowModel<LedgerEntityRow>();

interface ListScrollPosition {
  top: number;
  left: number;
}

interface ObjectListViewProps {
  rows: LedgerEntityRow[];
  projectName: string;
  showTechnical: boolean;
  bindingsKnown: boolean;
  toolbarFilters?: ReactNode;
  emptyMessage?: string | null;
  selectedRowId?: string;
  focusedRowId?: string;
  scrollPosition?: ListScrollPosition;
  onScrollPositionChange?: (position: ListScrollPosition) => void;
  onMissingFocusedRow?: () => void;
  onSelect: (entityId: string) => void;
  onRevealOnGraph: (entityId: string) => void;
  renderStoryAction?: (entityId: string) => ReactNode;
}

export function ObjectListView({
  rows,
  projectName,
  showTechnical,
  bindingsKnown,
  toolbarFilters,
  emptyMessage = '未找到匹配的业务对象。',
  selectedRowId,
  focusedRowId,
  scrollPosition,
  onScrollPositionChange,
  onMissingFocusedRow,
  onSelect,
  onRevealOnGraph,
  renderStoryAction,
}: ObjectListViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowToFocus = useRef<HTMLTableRowElement>(null);
  const initialPosition = useRef(scrollPosition);
  const handledFocus = useRef<string>(undefined);
  const captionId = useId();
  const table = useReactTable({
    data: rows,
    columns: objectListColumns,
    state: {
      columnSizing: renderStoryAction ? { actions: 290 } : {},
      columnVisibility: {
        id: showTechnical,
        name: showTechnical,
        routes: showTechnical,
        derivedCount: showTechnical,
        fieldCount: showTechnical,
        invariants: showTechnical,
      },
    },
    getCoreRowModel: coreRowModel,
    getRowId: (row) => row.id,
  });
  const bodyRows = table.getRowModel().rows;
  const leaves = table.getVisibleLeafColumns();
  const getItemKey = useCallback(
    (index: number) => bodyRows[index].id,
    [bodyRows],
  );
  const virtualizer = useVirtualizer({
    count: bodyRows.length,
    getScrollElement: () => scrollRef.current,
    getItemKey,
    estimateSize: () => ROW_HEIGHT,
    paddingStart: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
    overscan: 10,
    initialRect: INITIAL_VIEWPORT,
    initialOffset: () => initialPosition.current?.top ?? 0,
  });
  const items = virtualizer.getVirtualItems();
  const bindingFilterPending = !bindingsKnown && emptyMessage === null;
  const focusIndex = focusedRowId
    ? (table.getRowModel().rowsById[focusedRowId]?.index ?? -1)
    : -1;
  const focusTargetMissing =
    focusedRowId !== undefined && focusIndex === -1 && !bindingFilterPending;

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current;
    if (scrollElement && initialPosition.current) {
      scrollElement.scrollLeft = initialPosition.current.left;
    }
  }, []);

  useLayoutEffect(() => {
    if (
      focusedRowId &&
      handledFocus.current !== focusedRowId &&
      focusIndex >= 0
    ) {
      virtualizer.scrollToIndex(focusIndex, { align: 'auto' });
    }
  }, [focusedRowId, focusIndex, virtualizer]);

  useLayoutEffect(() => {
    if (!focusedRowId) {
      handledFocus.current = undefined;
    } else if (handledFocus.current !== focusedRowId && rowToFocus.current) {
      handledFocus.current = focusedRowId;
      rowToFocus.current.focus({ preventScroll: true });
    }
  }, [focusedRowId, items]);

  useEffect(() => {
    if (focusTargetMissing && handledFocus.current !== focusedRowId) {
      handledFocus.current = focusedRowId;
      onMissingFocusedRow?.();
    }
  }, [focusedRowId, focusTargetMissing, onMissingFocusedRow]);

  const before = (items[0]?.start ?? HEADER_HEIGHT) - HEADER_HEIGHT;
  const after =
    virtualizer.getTotalSize() - (items.at(-1)?.end ?? HEADER_HEIGHT);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col gap-2 bg-surface px-4 pb-4 pt-3">
      <ObjectListToolbar
        rows={rows}
        projectName={projectName}
        bindingsKnown={bindingsKnown}
        bindingFilterPending={bindingFilterPending}
        filters={toolbarFilters}
      />
      {focusTargetMissing && (
        <p role="status" className="text-xs text-muted-foreground">
          原对象已移除或不在当前筛选结果中。
        </p>
      )}
      <div
        ref={scrollRef}
        data-glossary-list-scroll=""
        role="region"
        aria-labelledby={captionId}
        tabIndex={0}
        onScroll={
          onScrollPositionChange &&
          ((event) => {
            const { scrollTop, scrollLeft } = event.currentTarget;
            onScrollPositionChange({ top: scrollTop, left: scrollLeft });
          })
        }
        className="min-h-0 flex-1 overflow-auto rounded-md border border-border bg-surface focus-visible:outline-2 focus-visible:outline-ring"
        style={{ scrollPaddingBlockStart: HEADER_HEIGHT }}
      >
        <table
          aria-rowcount={bindingFilterPending ? -1 : rows.length + 1}
          className="w-full table-fixed border-separate border-spacing-0 text-left text-xs text-foreground"
          style={{ minWidth: table.getTotalSize() }}
        >
          <caption id={captionId} className="sr-only">
            业务对象列表
          </caption>
          <colgroup>
            {leaves.map((column) => (
              <col key={column.id} style={{ width: column.getSize() }} />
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
                      'whitespace-nowrap border-b border-border px-3 text-control-xs font-semibold text-muted-foreground',
                      header.column.id === 'label' &&
                        'sticky start-0 z-10 bg-background',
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
            {before > 0 && (
              <tr aria-hidden="true">
                <td
                  colSpan={leaves.length}
                  className="p-0"
                  style={{ height: before }}
                />
              </tr>
            )}
            {items.map((item) => {
              const row = bodyRows[item.index];
              const selected = row.id === (focusedRowId ?? selectedRowId);
              const focusTarget = row.id === focusedRowId;
              return (
                <tr
                  key={row.id}
                  ref={focusTarget ? rowToFocus : undefined}
                  aria-rowindex={item.index + 2}
                  data-glossary-row={row.id}
                  data-selected={selected || undefined}
                  tabIndex={focusTarget ? -1 : undefined}
                  className={cn(
                    'group',
                    selected
                      ? 'bg-accent'
                      : item.index % 2 === 0
                        ? 'bg-surface hover:bg-muted'
                        : 'bg-background hover:bg-muted',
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
                            'sticky start-0 z-10 bg-inherit font-normal group-focus-visible:-outline-offset-2 group-focus-visible:outline-2 group-focus-visible:outline-ring',
                          isRowHeader &&
                            selected &&
                            'shadow-[inset_2px_0_var(--color-primary)]',
                        )}
                      >
                        {isRowHeader ? (
                          <ObjectName row={row.original} onSelect={onSelect} />
                        ) : cell.column.id === 'actions' ? (
                          <ObjectRowActions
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
            {after > 0 && (
              <tr aria-hidden="true">
                <td
                  colSpan={leaves.length}
                  className="p-0"
                  style={{ height: after }}
                />
              </tr>
            )}
          </tbody>
        </table>
        {rows.length === 0 && emptyMessage && (
          <Empty className="py-8">
            <EmptyTitle>{emptyMessage}</EmptyTitle>
          </Empty>
        )}
      </div>
    </div>
  );
}

function ObjectListToolbar({
  rows,
  projectName,
  bindingsKnown,
  bindingFilterPending,
  filters,
}: {
  rows: LedgerEntityRow[];
  projectName: string;
  bindingsKnown: boolean;
  bindingFilterPending: boolean;
  filters: ReactNode;
}) {
  const exportDescriptionId = useId();
  const [exportFailed, setExportFailed] = useState(false);
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
      {filters}
      <p
        id={exportDescriptionId}
        role="status"
        className="text-xs text-muted-foreground tabular-nums"
      >
        {bindingFilterPending
          ? '正在确认接口绑定，当前状态未知。'
          : `${rows.length} 行 · CSV 包含全部 10 列（含技术列）`}
      </p>
      <Button
        type="button"
        aria-describedby={exportDescriptionId}
        size="xs"
        variant="outline"
        className="ms-auto"
        disabled={bindingFilterPending || rows.length === 0}
        onClick={() => {
          try {
            downloadLedgerCsv(projectName, rows);
            setExportFailed(false);
          } catch {
            setExportFailed(true);
          }
        }}
      >
        <Download aria-hidden="true" className="size-3" />
        导出 CSV
      </Button>
      {!bindingsKnown && !bindingFilterPending && (
        <p className="w-full text-xs text-muted-foreground">
          正在确认接口绑定，当前状态未知。
        </p>
      )}
      {exportFailed && (
        <p role="status" className="w-full text-xs text-destructive">
          无法导出业务对象 CSV，请重试。
        </p>
      )}
    </div>
  );
}
