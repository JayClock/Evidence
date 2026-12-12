import {
  aggregateTree,
  createDomainGraph,
  type DomainGraph,
} from '@evidence/model-core';
import { ownerContextOf } from '@evidence/schema';

export function domainContextOf(graph: DomainGraph, entityId?: string | null) {
  const entity = entityId ? graph.getEntity(entityId) : undefined;
  const id = ownerContextOf(entity);
  const context = id ? graph.getEntity(id) : undefined;
  return context?.category === 'context' && context.kind === 'domain'
    ? context
    : undefined;
}

/** Fold internal children only in the global projection. The session graph
 * keeps their identity, references, rules and undo history. */
export function businessCanvasGraph(graph: DomainGraph) {
  const forest = aggregateTree(graph.document);
  const visible = new Set<string>();
  for (const { sourceRef, targetRef } of graph.relationships())
    if (!forest.has(sourceRef)) visible.add(targetRef);
  for (const story of graph.document.stories)
    for (const fixture of story.fixtures ?? [])
      visible.add(fixture.workObjectRef);
  for (const rule of graph.rules())
    if (!domainContextOf(graph, rule.contextRef))
      for (const binding of Object.values(rule.bindings))
        if ('ref' in binding) visible.add(binding.ref);
  for (const id of visible)
    for (const ref of forest.get(id)?.path ?? []) visible.add(ref);
  const hidden = new Set(
    [...forest.values()]
      .filter(
        (node) =>
          node.parentRef &&
          node.entity.kind === 'thing' &&
          !visible.has(node.entity.id),
      )
      .map((node) => node.entity.id),
  );
  for (const role of graph.entities())
    if (role.category === 'role' && domainContextOf(graph, role.id))
      hidden.add(role.id);
  if (!hidden.size) return graph;
  return createDomainGraph({
    ...graph.document,
    entities: graph.document.entities.filter(
      (entity) => !hidden.has(entity.id),
    ),
    relationships: graph.document.relationships.filter(
      (edge) => !hidden.has(edge.sourceRef) && !hidden.has(edge.targetRef),
    ),
  });
}
