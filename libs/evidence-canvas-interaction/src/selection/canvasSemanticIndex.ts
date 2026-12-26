import {
  splitSensorIssueTarget,
  type DomainGraph,
  type SensorIssue,
} from '@evidence/model-core';
import {
  canvasRelationships,
  collectResponsibilityLinks,
} from '../adapter/domainToLayoutTree.js';
import {
  isContextNodeType,
  resolveEntityNodeType,
} from '../layout/nodeDescriptors.js';
import type {
  ContextLayoutGroup,
  LayoutEdge,
  LayoutNode,
  ResponsibilityLink,
} from '../layout/types.js';

type CanvasObject = Pick<
  LayoutNode,
  'nodeId' | 'nodeType' | 'entity' | 'contextId'
>;
export type CanvasContext = Pick<
  ContextLayoutGroup,
  'contextId' | 'nodeType' | 'entity' | 'nodeIds'
>;

export interface CanvasSemanticIndex {
  readonly nodes: readonly CanvasObject[];
  readonly nodeById: ReadonlyMap<string, CanvasObject>;
  readonly contextGroups: readonly CanvasContext[];
  readonly contextGroupById: ReadonlyMap<string, CanvasContext>;
  readonly getRelationship: DomainGraph['getRelationship'];
  readonly edges: readonly Pick<
    LayoutEdge,
    'relationshipId' | 'sourceRef' | 'targetRef'
  >[];
  readonly responsibilityLinks: readonly ResponsibilityLink[];
}

export function buildCanvasSemanticIndex(
  graph: DomainGraph,
  collapsedPlaceholderIds?: ReadonlySet<string>,
): CanvasSemanticIndex {
  const entities = graph.entities();
  const nodeById = new Map<string, CanvasObject>();
  const contextGroupById = new Map<
    string,
    CanvasContext & { nodeIds: string[] }
  >();
  for (const entity of entities) {
    if (entity.category !== 'context') continue;
    const nodeType = resolveEntityNodeType(entity);
    if (isContextNodeType(nodeType)) {
      contextGroupById.set(entity.id, {
        contextId: entity.id,
        nodeType,
        entity,
        nodeIds: [],
      });
    }
  }
  for (const entity of entities) {
    if (entity.category === 'context') continue;
    const nodeType = resolveEntityNodeType(entity, {
      virtualCollapsed: collapsedPlaceholderIds?.has(entity.id),
    });
    if (isContextNodeType(nodeType)) continue;
    const owner = entity.contextRef && contextGroupById.get(entity.contextRef);
    const node = {
      nodeId: entity.id,
      nodeType,
      entity,
      contextId: owner ? owner.contextId : null,
    };
    nodeById.set(entity.id, node);
    if (owner) owner.nodeIds.push(entity.id);
  }
  // Preserve the canvas traversal order for command results.
  const nodes: CanvasObject[] = [];
  for (const { id } of entities) {
    const group = contextGroupById.get(id);
    if (group) {
      for (const nodeId of group.nodeIds) nodes.push(nodeById.get(nodeId)!);
    } else {
      const node = nodeById.get(id);
      if (node?.contextId === null) nodes.push(node);
    }
  }
  const edges: CanvasSemanticIndex['edges'][number][] = [];
  for (const { id, sourceRef, targetRef } of canvasRelationships(graph)) {
    if (graph.getEntity(sourceRef) && graph.getEntity(targetRef))
      edges.push({ relationshipId: id, sourceRef, targetRef });
  }
  return {
    nodes,
    nodeById,
    contextGroups: [...contextGroupById.values()],
    contextGroupById,
    getRelationship: graph.getRelationship,
    edges,
    responsibilityLinks: collectResponsibilityLinks(graph, nodeById),
  };
}

export function resolveCanvasIssueTarget(
  index: CanvasSemanticIndex,
  issue: Pick<SensorIssue, 'targetNodeId' | 'contextRef'>,
) {
  const [id, attribute] = splitSensorIssueTarget(issue);
  if (id !== undefined) {
    const entity =
      index.nodeById.get(id)?.entity ?? index.contextGroupById.get(id)?.entity;
    if (entity) {
      const attributeName = entity.attributes?.find(
        ({ name }) => name === attribute,
      )?.name;
      const kind = entity.category === 'context' ? 'context' : 'node';
      return { kind, id, attributeName: attributeName ?? null };
    }
    if (index.getRelationship(id)) return { kind: 'relationship' as const, id };
  }
  const contextId = issue.contextRef;
  return contextId !== undefined && index.contextGroupById.has(contextId)
    ? { kind: 'context' as const, id: contextId, attributeName: null }
    : null;
}
