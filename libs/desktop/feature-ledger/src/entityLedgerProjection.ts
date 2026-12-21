import {
  type DiagnosticIndex,
  indexGlossaryDiagnostics,
  type GlossaryObject,
  type GlossaryRoute,
  type GlossaryRouteIndex,
  type GlossaryRouteRecord,
  type GlossaryStoryIndex,
} from '@evidence/model-core';
import type { EntityCategory } from '@evidence/schema';

export type LedgerCategory = 'all' | 'evidence' | 'bound_route';
export type LedgerGate = 'unchecked' | 'clear' | 'info' | 'warn' | 'block';

export const LEDGER_GATE_LABELS: Record<LedgerGate, string> = {
  unchecked: '待检查',
  clear: '通过',
  info: '信息',
  warn: '警告',
  block: '阻断',
};

export interface LedgerEntityRow {
  id: string;
  name: string;
  label: string;
  category: Exclude<EntityCategory, 'context'>;
  contextId: string | null;
  contextLabel: string | null;
  fieldCount: number;
  derivedCount: number;
  routes?: readonly string[];
  responsible: string;
  invariants: readonly { id: string; label: string; expression: string }[];
  gate: LedgerGate;
}

export type LedgerRoute = GlossaryRoute;

export type SearchableLedgerRow = LedgerEntityRow & {
  searchTerms: readonly string[];
  receiptTerms?: ReadonlySet<string>;
  routeTerms?: readonly GlossaryRouteRecord[];
};

export const LEDGER_CATEGORY_LABELS: Record<
  LedgerEntityRow['category'],
  string
> = {
  evidence: 'Evidence',
  participant: 'Participant',
  role: 'Role',
};

/** An absent index is not a clean scan. A present index describes one revision. */
export const projectObjectRows = (
  diagnostics: DiagnosticIndex | null,
  objects: readonly GlossaryObject[],
  stories: GlossaryStoryIndex,
  routesByEntity?: GlossaryRouteIndex,
  diagnosticsComplete = true,
): SearchableLedgerRow[] => {
  const rows: SearchableLedgerRow[] = [];
  for (const {
    entity,
    context,
    fields,
    searchTerms,
    declaredRoles,
    invariants,
  } of objects) {
    if (entity.category === 'context') continue;
    const routeTerms = routesByEntity?.get(entity.id);
    const row: LedgerEntityRow = {
      id: entity.id,
      name: entity.name,
      label: entity.label,
      category: entity.category,
      contextId: entity.contextRef ?? null,
      contextLabel: context?.label ?? null,
      responsible: declaredRoles.map(({ label }) => label).join('、'),
      routes: routesByEntity && [
        ...new Set(routeTerms?.map(({ label }) => label)),
      ],
      derivedCount: fields.filter(({ attribute }) => attribute.derivedByRuleRef)
        .length,
      fieldCount: fields.length,
      invariants,
      gate: indexGlossaryDiagnostics(
        diagnostics,
        entity.id,
        diagnosticsComplete,
      ),
    };
    rows.push({
      ...row,
      searchTerms: [
        ...searchTerms,
        ...(row.contextId ? [row.contextId.toLowerCase()] : []),
        row.responsible.toLowerCase(),
      ],
      receiptTerms: stories.receiptSearchTerms.get(entity.id),
      routeTerms,
    });
  }
  return rows;
};

export const countLedgerCategories = (
  rows: readonly LedgerEntityRow[],
): Record<LedgerCategory, number> => {
  const counts = {
    all: rows.length,
    evidence: 0,
    bound_route: 0,
  };
  for (const row of rows) {
    if (row.category === 'evidence') counts.evidence += 1;
    if (row.routes?.length) counts.bound_route += 1;
  }
  return counts;
};

export const filterEntityLedger = (
  rows: readonly SearchableLedgerRow[],
  category: LedgerCategory | 'role' | 'participant',
  query: string,
  contextId?: string,
  gate?: LedgerGate,
): LedgerEntityRow[] => {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (contextId && row.contextId !== contextId) return false;
    if (gate && row.gate !== gate) return false;
    if (category === 'bound_route' && !row.routes?.length) return false;
    if (
      category !== 'all' &&
      category !== 'bound_route' &&
      row.category !== category
    )
      return false;
    if (
      !needle ||
      row.searchTerms.some((term) => term.includes(needle)) ||
      row.routeTerms?.some(({ searchTerm }) => searchTerm.includes(needle))
    )
      return true;
    if (row.receiptTerms) {
      for (const term of row.receiptTerms)
        if (term.includes(needle)) return true;
    }
    return false;
  });
};
