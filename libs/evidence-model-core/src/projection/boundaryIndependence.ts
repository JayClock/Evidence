import {
  isAttributeSourceReference,
  isContextEntity,
  ownerContextOf,
} from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import {
  CONTEXT_MAP_LINK_LABELS,
  deriveContextMapGraph,
} from '../model/contextMap.js';

export function projectBoundaryIndependence(
  graph: DomainGraph,
  contextRef: string,
) {
  const label = (ref: string) => graph.getEntity(ref)?.label ?? ref;
  const links = deriveContextMapGraph(graph).edges.filter(
    ({ sourceRef, targetRef }) =>
      sourceRef === contextRef || targetRef === contextRef,
  );
  const writesBack = (graph.document.domainStories ?? []).some(
    (story) =>
      story.contextRef === contextRef &&
      story.steps.some(
        (step) =>
          step.operation !== 'read' &&
          ownerContextOf(graph.getEntity(step.entityRef)) !== contextRef,
      ),
  );
  const declared = graph.getEntity(contextRef);
  return {
    dependencies: links.map(
      ({ id, sourceRef, targetRef, kind, originRefs, socketRefs }) => ({
        id,
        consumer: label(sourceRef),
        provider: label(targetRef),
        kind: CONTEXT_MAP_LINK_LABELS[kind],
        evidence: originRefs.map((ref) => {
          const edge = graph.getRelationship(ref);
          return edge
            ? `${label(edge.sourceRef)} → ${label(edge.targetRef)}`
            : (graph.getRule(ref)?.label ?? ref);
        }),
        sockets: socketRefs.map(label),
      }),
    ),
    isolation: writesBack
      ? '检测到跨边界写入，需核对聚合归属。'
      : isContextEntity(declared) && declared.kind === 'domain'
        ? '写入限于本域聚合。外部通过显式引用、能力或确认凭据取得结果。'
        : '外部依赖以已建模的引用和凭据为准。',
    writesBack,
  };
}

export type BoundaryIndependence = ReturnType<
  typeof projectBoundaryIndependence
>;

export function zoomableContextForStep(graph: DomainGraph, entityId: string) {
  const entity = graph.getEntity(entityId);
  if (!entity) return;
  const own = ownerContextOf(entity);
  const refs = new Set([own]);
  for (const id of graph.relatedIds(entityId))
    refs.add(ownerContextOf(graph.getEntity(id)));
  for (const field of entity.attributes ?? []) {
    if (isAttributeSourceReference(field.source))
      refs.add(ownerContextOf(graph.getEntity(field.source.entityRef)));
  }
  for (const rule of graph.rulesAffecting(entityId)) {
    refs.add(rule.contextRef);
    for (const binding of Object.values(rule.bindings))
      if ('ref' in binding)
        refs.add(ownerContextOf(graph.getEntity(binding.ref)));
  }
  const counts = new Map<string, number>();
  for (const { contextRef, steps } of graph.document.domainStories ?? [])
    counts.set(contextRef, (counts.get(contextRef) ?? 0) + steps.length);
  const ref = [...refs]
    .filter((ref): ref is string => {
      const context = ref ? graph.getEntity(ref) : undefined;
      return !!ref && isContextEntity(context) && context.kind === 'domain';
    })
    .sort(
      (a, b) =>
        Number(counts.has(b)) - Number(counts.has(a)) ||
        Number(b === own) - Number(a === own) ||
        (a < b ? -1 : 1),
    )[0];
  return ref
    ? {
        contextRef: ref,
        label: graph.getEntity(ref)?.label ?? ref,
        stepCount: counts.get(ref) ?? 0,
      }
    : undefined;
}
