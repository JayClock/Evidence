import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import {
  isConfirmationRoleReference,
  isFulfillmentResultReference,
} from '../adapter/fulfillmentReferences.js';
import type { DomainGraphLayout } from '../layout/types.js';

export interface HighlightInput {
  graph: DomainGraph;
  layout: DomainGraphLayout;
  /** The selected business object. */
  activeNodeId?: string | null;
}

export interface HighlightResult {
  nodeIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
  contextIds: ReadonlySet<string>;
  /** True when the renderer should apply the dim mask. */
  dimmed: boolean;
  activeNodeId: string | null;
}

const EMPTY: ReadonlySet<string> = new Set<string>();

export const emptyHighlight = (): HighlightResult => ({
  nodeIds: EMPTY,
  edgeIds: EMPTY,
  contextIds: EMPTY,
  dimmed: false,
  activeNodeId: null,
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

/** Highlight the selected node's neighbours, responsibilities and local fulfillment chain. */
export const computeHighlight = ({
  graph,
  layout,
  activeNodeId = null,
}: HighlightInput): HighlightResult => {
  if (activeNodeId === null) return emptyHighlight();

  const node = layout.nodeById.get(activeNodeId);
  const context = layout.contextGroupById.get(activeNodeId);
  if (node === undefined && context === undefined)
    return { ...emptyHighlight(), activeNodeId };

  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const contextIds = new Set<string>();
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
    include(edge.sourceRef === activeNodeId ? edge.targetRef : edge.sourceRef);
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

  return { nodeIds, edgeIds, contextIds, dimmed: true, activeNodeId };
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
