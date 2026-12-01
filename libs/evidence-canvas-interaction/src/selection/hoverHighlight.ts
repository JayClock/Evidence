import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import {
  isConfirmationRoleReference,
  isFulfillmentResultReference,
} from '../adapter/fulfillmentReferences.js';
import type { DomainGraphLayout } from '../layout/types.js';

export interface HighlightInput {
  graph: DomainGraph;
  layout: DomainGraphLayout;
  /** Hovered or keyboard-focused business object. */
  activeNodeId?: string | null;
  activeEdgeId?: string | null;
  activeContextId?: string | null;
}

export interface HighlightResult {
  nodeIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
  contextIds: ReadonlySet<string>;
  /** True when the renderer should apply the dim mask. */
  dimmed: boolean;
  activeNodeId: string | null;
  activeEdgeId: string | null;
  activeContextId: string | null;
}

const EMPTY: ReadonlySet<string> = new Set<string>();

export const emptyHighlight = (): HighlightResult => ({
  nodeIds: EMPTY,
  edgeIds: EMPTY,
  contextIds: EMPTY,
  dimmed: false,
  activeNodeId: null,
  activeEdgeId: null,
  activeContextId: null,
});

const contextChain = (
  graph: DomainGraph,
  contextId: string | null | undefined,
): string[] =>
  contextId === null || contextId === undefined
    ? []
    : graph.contextPath(contextId).map(({ id }) => id);

/** Follow fulfillment links in both directions. Other references and role
 * assignments stay one hop from the focused object. */
function includeFulfillmentChain(
  graph: DomainGraph,
  activeId: string,
  nodeIds: Set<string>,
  edgeIds: Set<string>,
) {
  const visited = new Set([activeId]);
  for (const id of visited) {
    for (const edge of [...graph.incoming(id), ...graph.outgoing(id)]) {
      if (
        !isFulfillmentResultReference(graph, edge) &&
        !isConfirmationRoleReference(graph, edge)
      )
        continue;
      const adjacent = edge.sourceRef === id ? edge.targetRef : edge.sourceRef;
      visited.add(adjacent);
      nodeIds.add(adjacent);
      edgeIds.add(edge.id);
    }
  }
}

/** Emphasise the selected node's neighbourhood, an edge's endpoints, or a context subtree. */
export const computeHighlight = ({
  graph,
  layout,
  activeNodeId = null,
  activeEdgeId = null,
  activeContextId = null,
}: HighlightInput): HighlightResult => {
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const contextIds = new Set<string>();

  if (activeNodeId !== null) {
    const node = layout.nodeById.get(activeNodeId);
    const context = layout.contextGroupById.get(activeNodeId);

    if (node === undefined && context === undefined) {
      return {
        ...emptyHighlight(),
        activeNodeId,
      };
    }

    const include = (id: string) => {
      if (layout.contextGroupById.has(id)) contextIds.add(id);
      else nodeIds.add(id);
    };
    include(activeNodeId);
    for (const id of contextChain(graph, node?.contextId ?? context?.contextId))
      contextIds.add(id);
    for (const edge of layout.edges) {
      if (edge.sourceRef !== activeNodeId && edge.targetRef !== activeNodeId)
        continue;
      edgeIds.add(edge.relationshipId);
      include(
        edge.sourceRef === activeNodeId ? edge.targetRef : edge.sourceRef,
      );
    }

    for (const link of layout.responsibilityLinks) {
      if (link.roleId === activeNodeId) {
        nodeIds.add(link.sourceRef);
      } else if (link.sourceRef === activeNodeId) {
        nodeIds.add(link.roleId);
      }
    }

    const entity = node?.entity;
    if (
      entity?.kind === 'fulfillment_request' ||
      entity?.kind === 'fulfillment_confirmation' ||
      (entity?.category === 'role' && entity.kind === 'evidence')
    )
      includeFulfillmentChain(graph, activeNodeId, nodeIds, edgeIds);

    return {
      nodeIds,
      edgeIds,
      contextIds,
      dimmed: true,
      activeNodeId,
      activeEdgeId: null,
      activeContextId: null,
    };
  }

  if (activeEdgeId !== null) {
    const edge = layout.edgeById.get(activeEdgeId);

    if (edge === undefined) {
      return { ...emptyHighlight(), activeEdgeId };
    }

    edgeIds.add(edge.relationshipId);
    nodeIds.add(edge.sourceRef);
    nodeIds.add(edge.targetRef);

    for (const endpoint of [edge.sourceRef, edge.targetRef]) {
      const contextId =
        layout.nodeById.get(endpoint)?.contextId ??
        layout.contextGroupById.get(endpoint)?.contextId;

      for (const id of contextChain(graph, contextId)) {
        contextIds.add(id);
      }
    }

    return {
      nodeIds,
      edgeIds,
      contextIds,
      dimmed: true,
      activeNodeId: null,
      activeEdgeId,
      activeContextId: null,
    };
  }

  if (activeContextId !== null) {
    const group = layout.contextGroupById.get(activeContextId);

    if (group === undefined) {
      return { ...emptyHighlight(), activeContextId };
    }

    const contextQueue = [activeContextId];
    const visitedContexts = new Set<string>();

    while (contextQueue.length > 0) {
      const contextId = contextQueue.shift()!;

      if (visitedContexts.has(contextId)) {
        continue;
      }

      visitedContexts.add(contextId);
      contextIds.add(contextId);

      const current = layout.contextGroupById.get(contextId);
      contextQueue.push(...(current?.childContextIds ?? []));

      for (const nodeId of current?.nodeIds ?? []) {
        nodeIds.add(nodeId);
      }
    }

    for (const edge of layout.edges) {
      if (nodeIds.has(edge.sourceRef) && nodeIds.has(edge.targetRef)) {
        edgeIds.add(edge.relationshipId);
      }
    }

    return {
      nodeIds,
      edgeIds,
      contextIds,
      dimmed: true,
      activeNodeId: null,
      activeEdgeId: null,
      activeContextId,
    };
  }

  return emptyHighlight();
};

export const isNodeDimmed = (
  highlight: HighlightResult,
  nodeId: string,
): boolean => highlight.dimmed && !highlight.nodeIds.has(nodeId);

export const isEdgeDimmed = (
  highlight: HighlightResult,
  edgeId: string,
): boolean => highlight.dimmed && !highlight.edgeIds.has(edgeId);

export const isContextDimmed = (
  highlight: HighlightResult,
  contextId: string,
): boolean => highlight.dimmed && !highlight.contextIds.has(contextId);
