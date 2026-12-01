import type { DiagnosticIndex } from '@evidence-poc/desktop-feature-canvas';
import type {
  DomainModelDocument,
  EntityCategory,
} from '@evidence-poc/evidence-schema';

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

export interface LedgerInvariant {
  id: string;
  label: string;
  expression: string;
}

export interface LedgerEntityRow {
  id: string;
  name: string;
  label: string;
  category: Exclude<EntityCategory, 'context'>;
  contextId: string | null;
  contextLabel: string | null;
  fieldCount: number;
  derivedCount: number;
  routes: string[];
  responsible: string;
  clause: string;
  missingSource: boolean;
  invariants: readonly LedgerInvariant[];
  gate: LedgerGate;
}

export const LEDGER_CATEGORY_LABELS: Record<
  LedgerEntityRow['category'],
  string
> = {
  evidence: 'Evidence',
  participant: 'Participant',
  role: 'Role',
};

export type LedgerRoute = { entityRef: string; method: string; path: string };
const noRoutes: readonly LedgerRoute[] = [];

/** An absent index is not a clean scan. A present index describes one revision. */
export const projectEntityLedger = (
  document: DomainModelDocument,
  diagnostics: DiagnosticIndex | null,
  routes: readonly LedgerRoute[] = noRoutes,
): LedgerEntityRow[] => {
  const labels = new Map(document.entities.map(({ id, label }) => [id, label]));
  const routesByEntity = new Map<string, string[]>();
  for (const route of routes) {
    const captions = routesByEntity.get(route.entityRef) ?? [];
    captions.push(`${route.method} ${route.path}`);
    routesByEntity.set(route.entityRef, captions);
  }
  const byEntity = new Map<string, LedgerInvariant[]>();
  for (const rule of document.rules) {
    if (rule.kind !== 'invariant') continue;
    // Scalar bindings have a type, not a ref. Two aliases may bind one entity.
    const refs = new Set<string>();
    for (const binding of Object.values(rule.bindings)) {
      if ('ref' in binding) refs.add(binding.ref);
    }
    const invariant = {
      id: rule.id,
      label: rule.label,
      expression: rule.expression,
    };
    for (const ref of refs) {
      const previous = byEntity.get(ref);
      if (previous === undefined) byEntity.set(ref, [invariant]);
      else previous.push(invariant);
    }
  }

  const rows: LedgerEntityRow[] = [];
  for (const entity of document.entities) {
    if (entity.category === 'context') continue;
    const contextId = entity.contextRef ?? null;
    rows.push({
      id: entity.id,
      name: entity.name,
      label: entity.label,
      category: entity.category,
      contextId,
      contextLabel: contextId === null ? null : (labels.get(contextId) ?? null),
      responsible:
        entity.category === 'evidence'
          ? (
              entity.roleRefs ??
              (entity.responsibleRoleRef ? [entity.responsibleRoleRef] : [])
            )
              .map((ref) => labels.get(ref))
              .filter(Boolean)
              .join('、')
          : '',
      missingSource: !entity.sourceSnippet?.text?.trim(),
      clause: [entity.sourceSnippet?.locator, entity.sourceSnippet?.text]
        .filter(Boolean)
        .join(' · '),
      routes: routesByEntity.get(entity.id) ?? [],
      derivedCount:
        entity.attributes?.filter((field) => field.derivedByRuleRef).length ??
        0,
      fieldCount: entity.attributes?.length ?? 0,
      invariants: byEntity.get(entity.id) ?? [],
      gate:
        diagnostics === null
          ? 'unchecked'
          : (diagnostics.get(entity.id)?.severity ?? 'clear'),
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
  devMode = true,
): LedgerEntityRow[] => {
  const needle = query.trim().toLowerCase();
  const matches = (value: string | null) =>
    value?.toLowerCase().includes(needle);
  return rows.filter((row) => {
    if (category === 'missing_source' && !row.missingSource) return false;
    if (category === 'bound_route' && row.routes.length === 0) return false;
    if (category === 'evidence' && row.category !== 'evidence') return false;
    if (!devMode)
      return (
        needle === '' ||
        [row.label, row.contextLabel, row.responsible, row.clause].some(matches)
      );
    return (
      needle === '' ||
      [row.id, row.name, row.label, row.contextId, row.contextLabel].some(
        matches,
      ) ||
      row.routes.some(matches) ||
      row.invariants.some(
        ({ id, label, expression }) =>
          matches(id) || matches(label) || matches(expression),
      )
    );
  });
};
