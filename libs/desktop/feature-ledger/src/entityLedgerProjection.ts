import type { DiagnosticIndex } from '@evidence-poc/evidence-agent-sensors/browser';
import {
  projectEntityLedgerRows,
  type EntityLedgerFacts,
  type DomainGraph,
  type LedgerRoute,
} from '@evidence-poc/evidence-model-core';

export type LedgerCategory =
  | 'all'
  | 'evidence'
  | 'missing_source'
  | 'bound_route';
export type LedgerGate = 'unchecked' | 'clear' | 'info' | 'warn' | 'block';

export const LEDGER_GATE_LABELS: Record<LedgerGate, string> = {
  unchecked: '待检查',
  clear: '通过',
  info: '信息',
  warn: '警告',
  block: '阻断',
};

export type LedgerEntityRow = EntityLedgerFacts & { gate: LedgerGate };

export const LEDGER_CATEGORY_LABELS: Record<
  LedgerEntityRow['category'],
  string
> = {
  evidence: 'Evidence',
  participant: 'Participant',
  role: 'Role',
};

/** An absent index is not a clean scan. A present index describes one revision. */
export const projectEntityLedger = (
  graph: DomainGraph,
  diagnostics: DiagnosticIndex | null,
  routes?: readonly LedgerRoute[],
): LedgerEntityRow[] =>
  projectEntityLedgerRows(graph, routes).map((row) => ({
    ...row,
    gate:
      diagnostics === null
        ? 'unchecked'
        : (diagnostics.get(row.id)?.severity ?? 'clear'),
  }));

export const countLedgerCategories = (
  rows: readonly LedgerEntityRow[],
): Record<LedgerCategory, number> => {
  const counts = {
    all: rows.length,
    evidence: 0,
    missing_source: 0,
    bound_route: 0,
  };
  for (const row of rows) {
    if (row.category === 'evidence') counts.evidence += 1;
    if (row.missingSource) counts.missing_source += 1;
    if (row.routes.length > 0) counts.bound_route += 1;
  }
  return counts;
};

export const filterEntityLedger = (
  rows: readonly LedgerEntityRow[],
  category: LedgerCategory,
  query: string,
): LedgerEntityRow[] => {
  const needle = query.trim().toLowerCase();
  const matches = (value: string | null) =>
    value?.toLowerCase().includes(needle);
  return rows.filter((row) => {
    if (category === 'missing_source' && !row.missingSource) return false;
    if (category === 'bound_route' && row.routes.length === 0) return false;
    if (category === 'evidence' && row.category !== 'evidence') return false;
    return (
      needle === '' ||
      [
        row.id,
        row.name,
        row.label,
        row.contextId,
        row.contextLabel,
        row.responsible,
        row.clause,
      ].some(matches) ||
      row.routes.some(matches) ||
      row.invariants.some(
        ({ id, label, expression }) =>
          matches(id) || matches(label) || matches(expression),
      )
    );
  });
};
