import Papa from 'papaparse';
import {
  LEDGER_CATEGORY_LABELS,
  LEDGER_GATE_LABELS,
  type LedgerEntityRow,
} from './entityLedgerProjection';

const HEADERS = [
  '实体标识 (ID)',
  '中文名称 / 分类',
  '所属上下文 (Context)',
  '字段数',
  '业务不变量 (CEL 规则)',
  '门禁状态',
  '英文名',
  '责任方',
  '派生字段数',
  '关联接口',
];

/** UTF-8 BOM for spreadsheet readers; CRLF and quoted fields for CSV parsers. */
export const serializeLedgerCsv = (
  rows: readonly LedgerEntityRow[],
): string => {
  const data = rows.map((row) => [
    row.id,
    `${row.label} · ${LEDGER_CATEGORY_LABELS[row.category]}`,
    row.contextId ?? '',
    row.fieldCount,
    row.invariants.map(({ expression }) => expression).join('\n'),
    LEDGER_GATE_LABELS[row.gate],
    row.name,
    row.responsible,
    row.derivedCount,
    row.routes?.join('\n') ?? '待确认',
  ]);
  const csv = Papa.unparse(
    { fields: HEADERS, data },
    {
      quotes: true,
      newline: '\r\n',
      // Quoting alone doesn't prevent spreadsheets from evaluating strings.
      escapeFormulae: /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u,
    },
  );
  return `\uFEFF${csv}\r\n`;
};

export const downloadLedgerCsv = (
  projectName: string,
  rows: readonly LedgerEntityRow[],
) => {
  if (!rows.length) return;
  const name = projectName
    .replace(/[<>:"/\\|?*.\p{Cc}]/gu, '-')
    .trim()
    .slice(0, 80);
  const date = new Date().toISOString().slice(0, 10);
  const blob = new Blob([serializeLedgerCsv(rows)], {
    type: 'text/csv;charset=utf-8',
  });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  const release = URL.revokeObjectURL.bind(URL, url);
  try {
    link.href = url;
    link.download = `${name || 'evidence-project'}-ledger-${date}.csv`;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Chromium must have a chance to consume the Blob before it is released.
    window.setTimeout(release, 1_000);
  }
};
