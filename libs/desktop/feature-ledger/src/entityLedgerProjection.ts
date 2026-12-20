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
  routes?: readonly string[];
  responsible: string;
  invariants: readonly { id: string; label: string; expression: string }[];
  gate: LedgerGate;
}

export type LedgerRoute = { entityRef: string; method: string; path: string };

type SearchableLedgerRow = LedgerEntityRow & { searchTerms: readonly string[] };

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
  flows: readonly FlowScenarioTrace[] = [],
): SearchableLedgerRow[] => {
  const routesByEntity = new Map<string, Set<string>>();
  for (const route of routes ?? []) {
    const captions = routesByEntity.get(route.entityRef) ?? new Set<string>();
    captions.add(`${route.method} ${route.path}`);
    routesByEntity.set(route.entityRef, captions);
  }
  const storyTerms = new Map<string, Set<string>>();
  for (const flow of flows) {
    for (const step of flow.steps) {
      const terms = storyTerms.get(step.entityId) ?? new Set<string>();
      for (const term of [
        flow.flowTitle,
        flow.flowId,
        step.ref,
        step.stepId,
        step.activity,
        step.narration,
        step.instanceLabel,
        step.prerequisiteAlias,
        `第 ${step.sequence} 步`,
        `${flow.flowTitle} · 第 ${step.sequence} 步 · ${step.entityLabel}`,
      ]) {
        if (term) terms.add(term);
      }
      for (const id of [
        step.actorRef,
        step.targetActorRef,
        step.responsibleRoleRef,
        step.contextRef,
      ]) {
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
  const rows: SearchableLedgerRow[] = [];
  for (const entity of graph.entities()) {
    if (entity.category === 'context') continue;
    const contextId = entity.contextRef ?? null;
    const context = contextId ? graph.getEntity(contextId) : undefined;
    const roleRefs =
      entity.category === 'evidence'
        ? (entity.roleRefs ??
          (entity.responsibleRoleRef ? [entity.responsibleRoleRef] : []))
        : [];
    const roles = roleRefs.map((ref) => graph.getEntity(ref));
    const row: LedgerEntityRow = {
      id: entity.id,
      name: entity.name,
      label: entity.label,
      category: entity.category,
      contextId,
      contextLabel: context?.label ?? null,
      responsible: roles.flatMap((role) => role?.label ?? []).join('、'),
      routes: routes && [...(routesByEntity.get(entity.id) ?? [])],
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
    };
    rows.push({
      ...row,
      searchTerms: [
        row.id,
        row.name,
        row.label,
        row.contextId,
        row.contextLabel,
        context?.name,
        row.responsible,
        ...roleRefs,
        ...roles.map((role) => role?.name),
        ...(row.routes ?? []),
        ...(storyTerms.get(row.id) ?? []),
        ...(entity.attributes ?? []).flatMap(({ name, label }) => [
          name,
          label,
        ]),
        ...row.invariants.flatMap(({ id, label, expression }) => [
          id,
          label,
          expression,
        ]),
      ].flatMap((term) => (term ? [term.toLowerCase()] : [])),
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
  category: LedgerCategory,
  query: string,
): LedgerEntityRow[] => {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (category === 'bound_route' && !row.routes?.length) return false;
    if (category === 'evidence' && row.category !== 'evidence') return false;
    return (
      needle === '' || row.searchTerms.some((term) => term.includes(needle))
    );
  });
};
