import type { EntityCategory } from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '../model/graph.js';

interface LedgerInvariant {
  id: string;
  label: string;
  expression: string;
}

export interface EntityLedgerFacts {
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
}

export type LedgerRoute = { entityRef: string; method: string; path: string };

/** Aggregate entity, route, source and invariant facts from an existing graph. */
export const projectEntityLedgerRows = (
  graph: DomainGraph,
  routes: readonly LedgerRoute[] = [],
): EntityLedgerFacts[] => {
  const routesByEntity = new Map<string, string[]>();
  for (const route of routes) {
    const captions = routesByEntity.get(route.entityRef) ?? [];
    captions.push(`${route.method} ${route.path}`);
    routesByEntity.set(route.entityRef, captions);
  }
  const rows: EntityLedgerFacts[] = [];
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
      missingSource: !entity.sourceSnippet?.text?.trim(),
      clause: [entity.sourceSnippet?.locator, entity.sourceSnippet?.text]
        .filter(Boolean)
        .join(' · '),
      routes: routesByEntity.get(entity.id) ?? [],
      derivedCount:
        entity.attributes?.filter((field) => field.derivedByRuleRef).length ??
        0,
      fieldCount: entity.attributes?.length ?? 0,
      invariants: graph
        .rulesReferencing(entity.id)
        .filter((rule) => rule.kind === 'invariant')
        .map(({ id, label, expression }) => ({ id, label, expression })),
    });
  }
  return rows;
};
