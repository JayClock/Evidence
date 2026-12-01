import { createColumnHelper } from '@tanstack/react-table';
import { Button, CATEGORY_TOKENS, cn } from '@evidence-poc/desktop-ui-kit';

import {
  LEDGER_GATE_LABELS,
  type LedgerEntityRow,
  type LedgerGate,
} from './entityLedgerProjection';

const column = createColumnHelper<LedgerEntityRow>();
const gateTone: Record<LedgerGate, { className: string; mark: string }> = {
  unchecked: {
    className: 'bg-muted text-secondary-foreground',
    mark: '—',
  },
  clear: { className: 'bg-success-subtle text-success', mark: '✓' },
  info: { className: 'bg-info-subtle text-info', mark: 'ℹ' },
  warn: { className: 'bg-warning-subtle text-warning', mark: '⚠' },
  block: { className: 'bg-destructive-subtle text-destructive', mark: '✕' },
};

export const createLedgerColumns = (
  onRevealOnGraph: (id: string) => void,
  devMode: boolean,
) => [
  ...(devMode
    ? [
        column.accessor('id', {
          header: '对象编号',
          size: 180,
          cell: ({ getValue }) => (
            <code className="font-semibold" title={getValue()}>
              {getValue()}
            </code>
          ),
        }),
        column.accessor('name', { header: '英文名' }),
      ]
    : []),
  column.accessor('label', {
    header: '业务名称 / 分类',
    size: 180,
    cell: ({ row }) => {
      const label = `${row.original.label} · ${CATEGORY_TOKENS[row.original.category].label}`;
      return (
        <span className="text-secondary-foreground" title={label}>
          {label}
        </span>
      );
    },
  }),
  column.accessor('contextId', {
    header: '所属上下文',
    size: 160,
    cell: ({ row, getValue }) => (
      <span
        className="text-[11px] text-muted-foreground"
        title={devMode ? (getValue() ?? undefined) : undefined}
      >
        {row.original.contextLabel ?? (devMode ? getValue() : null) ?? '—'}
      </span>
    ),
  }),
  column.accessor('responsible', {
    header: '责任方',
    cell: ({ getValue }) => getValue() || '—',
  }),
  column.accessor('clause', {
    header: '条款依据',
    cell: ({ getValue }) => <span title={getValue()}>{getValue() || '—'}</span>,
  }),
  ...(devMode
    ? [
        column.accessor('routes', {
          header: '关联接口',
          cell: ({ getValue }) => (
            <span title={getValue().join('\n')}>
              {getValue().join(' · ') || '—'}
            </span>
          ),
        }),
        column.accessor('derivedCount', { header: '派生字段数' }),
        column.accessor('fieldCount', {
          header: '字段数',
          size: 90,
          cell: ({ getValue }) => (
            <span className="text-[11px]">{getValue()} 个字段</span>
          ),
        }),
        column.accessor('invariants', {
          header: '业务规则',
          size: 340,
          cell: ({ getValue }) => {
            const rules = getValue();
            const first = rules[0];
            if (first === undefined)
              return <span className="text-muted-foreground">—</span>;
            return (
              <div
                className="flex items-center gap-1.5 text-[11px] text-secondary-foreground"
                title={rules
                  .map(({ label, expression }) => `${label}：${expression}`)
                  .join('\n')}
              >
                <span className="truncate">{first.label}</span>
                {rules.length > 1 ? (
                  <span
                    className="shrink-0"
                    aria-label={`另有 ${rules.length - 1} 条规则`}
                  >
                    +{rules.length - 1}
                  </span>
                ) : null}
              </div>
            );
          },
        }),
        column.accessor('gate', {
          header: '检查结果',
          size: 120,
          cell: ({ getValue }) => {
            const gate = getValue();
            return (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-medium',
                  gateTone[gate].className,
                )}
                title={
                  gate === 'clear'
                    ? '本次检查通过，适用于此业务对象。'
                    : undefined
                }
              >
                <span aria-hidden="true">{gateTone[gate].mark}</span>
                {LEDGER_GATE_LABELS[gate]}
              </span>
            );
          },
        }),
      ]
    : []),
  column.display({
    id: 'actions',
    header: '操作',
    size: 100,
    cell: ({ row }) => (
      <Button
        type="button"
        size="xs"
        variant="secondary"
        className="h-[26px] border-transparent bg-muted px-2"
        aria-label={`在画布中定位 ${row.original.label}`}
        onClick={() => onRevealOnGraph(row.original.id)}
      >
        定位画布
      </Button>
    ),
  }),
];
