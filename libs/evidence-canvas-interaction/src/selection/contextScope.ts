import { boundsOfRects, type Rect } from '../geometry.js';
import type { DomainGraphLayout } from '../layout/types.js';
import type { CanvasSemanticIndex } from './canvasSemanticIndex.js';

export interface ContextMembership {
  contextId: string;
  /** Core objects plus explicit one-hop neighbours, including free participants. */
  nodeIds: ReadonlySet<string>;
  /** Frames needed to understand the core and neighbour objects. */
  contextIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
}

interface ContextScopeMembership extends ContextMembership {
  frameIds: ReadonlySet<string>;
}

export interface ContextScope extends ContextMembership {
  /** The selected frame plus neighbour boxes, without unrelated frames. */
  bounds: Rect;
}

export const computeContextMembership = (
  source: Pick<
    CanvasSemanticIndex,
    'nodeById' | 'contextGroupById' | 'edges' | 'responsibilityLinks'
  >,
  contextId: string | null,
): ContextScopeMembership | null => {
  const selected =
    contextId === null ? undefined : source.contextGroupById.get(contextId);
  if (!selected) return null;

  const coreNodeIds = new Set(selected.nodeIds);
  const nodeIds = new Set(coreNodeIds);
  const contextIds = new Set([selected.contextId]);
  const edgeIds = new Set<string>();
  const frameIds = new Set([selected.contextId]);
  const isCore = (ref: string) =>
    coreNodeIds.has(ref) || ref === selected.contextId;
  const include = (ref: string) => {
    if (source.nodeById.has(ref)) nodeIds.add(ref);
    if (source.contextGroupById.has(ref)) {
      contextIds.add(ref);
      frameIds.add(ref);
    }
  };

  for (const edge of source.edges) {
    if (!isCore(edge.sourceRef) && !isCore(edge.targetRef)) continue;
    edgeIds.add(edge.relationshipId);
    include(edge.sourceRef);
    include(edge.targetRef);
  }
  for (const link of source.responsibilityLinks) {
    if (!isCore(link.sourceRef) && !isCore(link.roleId)) continue;
    include(link.sourceRef);
    include(link.roleId);
  }

  for (const id of nodeIds) {
    const owner = source.nodeById.get(id)?.contextId;
    if (owner) contextIds.add(owner);
  }

  return {
    contextId: selected.contextId,
    nodeIds,
    contextIds,
    edgeIds,
    frameIds,
  };
};

export function placeContextScope(
  membership: ContextScopeMembership | null,
  layout: DomainGraphLayout,
): ContextScope | null {
  if (!membership || !layout.contextGroupById.has(membership.contextId))
    return null;
  const { frameIds, ...scope } = membership;
  const boxes: Rect[] = [];
  for (const id of frameIds) {
    const box = layout.contextGroupById.get(id)?.worldBox;
    if (box) boxes.push(box);
  }
  for (const id of scope.nodeIds) {
    const box = layout.nodeById.get(id)?.worldBox;
    if (box) boxes.push(box);
  }
  return { ...scope, bounds: boundsOfRects(boxes)! };
}

/** A mask over the canonical placement, not a second filtered layout. */
export const computeContextScope = (
  layout: DomainGraphLayout,
  contextId: string | null,
): ContextScope | null =>
  placeContextScope(computeContextMembership(layout, contextId), layout);
