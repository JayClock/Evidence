import {
  contextIdOf,
  relationshipCapabilities,
  selectionOperators,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isContractContext,
  type EntityAST,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';

const describeEntity = (entity: EntityAST) => ({
  id: entity.id,
  label: entity.label,
  category: entity.category,
  kind: entity.kind,
  contextRef: contextIdOf(entity),
});

export function focusedMultiNodeContext(
  graph: DomainGraph,
  entities: EntityAST[],
) {
  const ids = new Set(entities.map((entity) => entity.id));
  const contextRefs = [...new Set(entities.map(contextIdOf))];
  const contracts = new Set(
    contextRefs.flatMap((ref) =>
      ref
        ? graph
            .contextPath(ref)
            .filter(isContractContext)
            .map((context) => context.id)
        : [],
    ),
  );
  return {
    entities: entities.map(describeEntity),
    contextRefs,
    crossContract: contracts.size > 1,
    relationships: entities.flatMap((entity) =>
      graph.outgoing(entity.id).filter((edge) => ids.has(edge.targetRef)),
    ),
    operators: selectionOperators(graph, entities),
  };
}

export function focusedEdgeContext(
  graph: DomainGraph,
  relationship: RelationshipAST,
) {
  const source = graph.getEntity(relationship.sourceRef);
  const target = graph.getEntity(relationship.targetRef);
  return {
    relationship,
    source: source && describeEntity(source),
    target: target && describeEntity(target),
    ...relationshipCapabilities(graph, relationship),
    sourceCardinality: relationship.sourceCardinality ?? null,
    targetCardinality: relationship.targetCardinality ?? null,
  };
}
