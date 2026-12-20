import type {
  DiagnosticIndex,
  DomainGraph,
  FlowScenarioTrace,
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
  routes: string[];
  storyTerms?: readonly string[];
  responsible: string;
  invariants: readonly { id: string; label: string; expression: string }[];
  gate: LedgerGate;
}

export type LedgerRoute = { entityRef: string; method: string; path: string };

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
  routes: readonly LedgerRoute[] = [],
  flows: readonly FlowScenarioTrace[] = [],
): LedgerEntityRow[] => {
  const routesByEntity = new Map<string, Set<string>>();
  for (const route of routes) {
    const captions = routesByEntity.get(route.entityRef) ?? new Set<string>();
    captions.add(`${route.method} ${route.path}`);
    routesByEntity.set(route.entityRef, captions);
  }
  const storyTerms = new Map<string, Set<string>>();
  for (const flow of flows) {
    for (const step of flow.steps) {
      const terms = storyTerms.get(step.entityId) ?? new Set<string>();
      for (const id of [step.actorRef, step.targetActorRef, step.contextRef]) {
        if (!id) continue;
        const entity = graph.getEntity(id);
        if (entity) {
          terms.add(entity.label);
          terms.add(entity.name);
        }
        terms.add(id);
      }
      storyTerms.set(step.entityId, terms);
    }
  }
  const rows: LedgerEntityRow[] = [];
  for (const entity of graph.entities()) {
    if (entity.category === 'context') continue;
    const contextId = entity.contextRef ?? null;
    rows.push({
      id: entity.id,
      name: entity.name,
      label: entity.label,
      category: entity.category,
      contextId,
      contextLabel:
        contextId === null ? null : (graph.getEntity(contextId)?.label ?? null),
      responsible:
        entity.category === 'evidence'
          ? (
              entity.roleRefs ??
              (entity.responsibleRoleRef ? [entity.responsibleRoleRef] : [])
            )
              .map((ref) => graph.getEntity(ref)?.label)
              .filter(Boolean)
              .join('、')
          : '',
      routes: [...(routesByEntity.get(entity.id) ?? [])],
      storyTerms: [...(storyTerms.get(entity.id) ?? [])],
      derivedCount:
        entity.attributes?.filter((field) => field.derivedByRuleRef).length ??
        0,
      fieldCount: entity.attributes?.length ?? 0,
      invariants: graph
        .rulesReferencing(entity.id)
        .filter((rule) => rule.kind === 'invariant')
        .map(({ id, label, expression }) => ({ id, label, expression })),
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
    bound_route: 0,
  };
  for (const row of rows) {
    if (row.category === 'evidence') counts.evidence += 1;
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
      ].some(matches) ||
      row.routes.some(matches) ||
      row.storyTerms?.some(matches) ||
      row.invariants.some(
        ({ id, label, expression }) =>
          matches(id) || matches(label) || matches(expression),
      )
    );
  });
};
