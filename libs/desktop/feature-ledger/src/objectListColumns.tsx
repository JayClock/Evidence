import type { ReactNode } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import {
  Badge,
  Button,
  CATEGORY_TOKENS,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@evidence/desktop-ui-kit';

import {
  LEDGER_GATE_LABELS,
  type LedgerEntityRow,
  type LedgerGate,
} from './entityLedgerProjection';

const column = createColumnHelper<LedgerEntityRow>();
const gateVariants = {
  unchecked: 'secondary',
  clear: 'success',
  info: 'info',
  warn: 'warning',
  block: 'destructive',
} as const satisfies Record<LedgerGate, string>;

export const objectListColumns = [
  column.accessor('label', { header: '业务名称 / 分类', size: 200 }),
  column.accessor('id', {
    header: '对象编号',
    size: 180,
    cell: ({ getValue }) => <code title={getValue()}>{getValue()}</code>,
  }),
  column.accessor('name', { header: '英文名', size: 155 }),
  column.accessor('contextId', {
    header: '业务边界',
    size: 145,
    cell: ({ row, table, getValue }) => {
      const contextId = table.getColumn('id')?.getIsVisible()
        ? getValue()
        : null;
      return (
        <span className="text-muted-foreground" title={contextId ?? undefined}>
          {row.original.contextLabel ?? contextId ?? '—'}
        </span>
      );
    },
  }),
  column.accessor('responsible', {
    header: '责任方',
    size: 135,
    cell: ({ getValue }) => getValue() || '—',
  }),
  column.accessor('routes', {
    header: '关联接口',
    size: 210,
    cell: ({ getValue, row }) => {
      const routes = getValue();
      if (routes === undefined) return '待确认';
      if (!routes.length) return '未绑定';
      return (
        <ObjectDetails
          name={`关联接口 ${row.original.label}`}
          summary={routes[0]}
          count={routes.length}
        >
          {routes.map((route) => (
            <li key={route}>
              <code>{route}</code>
            </li>
          ))}
        </ObjectDetails>
      );
    },
  }),
  column.accessor('derivedCount', {
    header: '派生字段数',
    size: 94,
    cell: ({ getValue }) => <span className="tabular-nums">{getValue()}</span>,
  }),
  column.accessor('fieldCount', {
    header: '字段数',
    size: 90,
    cell: ({ getValue }) => (
      <span className="tabular-nums">{getValue()} 个字段</span>
    ),
  }),
  column.accessor('invariants', {
    header: '业务不变量',
    size: 180,
    cell: ({ getValue, row }) => {
      const rules = getValue();
      if (!rules.length) return '—';
      return (
        <ObjectDetails
          name={`业务不变量 ${row.original.label}`}
          summary={rules[0].label}
          count={rules.length}
        >
          {rules.map(({ id, label, expression }) => (
            <li key={id}>
              <div className="font-medium">{label}</div>
              <code className="whitespace-pre-wrap">{expression}</code>
            </li>
          ))}
        </ObjectDetails>
      );
    },
  }),
  column.accessor('gate', {
    header: '检查结果',
    size: 95,
    cell: ({ getValue }) => {
      const gate = getValue();
      return (
        <Badge
          variant={gateVariants[gate]}
          title={
            gate === 'clear' ? '本次检查通过，适用于此业务对象。' : undefined
          }
        >
          {LEDGER_GATE_LABELS[gate]}
        </Badge>
      );
    },
  }),
  column.display({ id: 'actions', header: '操作', size: 110 }),
];

function ObjectDetails({
  name,
  summary,
  count,
  children,
}: {
  name: string;
  summary: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="max-w-full justify-start"
          aria-label={`${summary}，${name}（${count} 项）`}
        >
          <span className="min-w-0 truncate">{summary}</span>
          {count > 1 && <span className="tabular-nums">+{count - 1}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={name}
        className="max-h-[var(--radix-popover-content-available-height)] overflow-auto"
      >
        <ul className="flex flex-col gap-2 p-1 text-xs wrap-anywhere">
          {children}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function ObjectName({
  row,
  onSelect,
}: {
  row: LedgerEntityRow;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        size="xs"
        variant="ghost"
        className="min-w-0 shrink"
        title={row.label}
        onClick={() => onSelect(row.id)}
      >
        <span className="truncate">{row.label}</span>
      </Button>
      <Badge variant={row.category}>
        {CATEGORY_TOKENS[row.category].label}
      </Badge>
    </div>
  );
}

export function ObjectRowActions({
  row,
  onRevealOnGraph,
  renderStoryAction,
}: {
  row: LedgerEntityRow;
  onRevealOnGraph: (id: string) => void;
  renderStoryAction?: (id: string) => ReactNode;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        size="xs"
        variant="secondary"
        aria-label={`在画布定位 ${row.label}`}
        onClick={() => onRevealOnGraph(row.id)}
      >
        在画布定位
      </Button>
      {renderStoryAction?.(row.id)}
    </div>
  );
}
