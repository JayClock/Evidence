import { boundsOfRects, type Rect } from '../geometry.js';
import type { DomainGraphLayout } from '../layout/types.js';

export interface ContextScope {
  contextId: string;
  /** Core objects plus explicit one-hop neighbours, including free participants. */
  nodeIds: ReadonlySet<string>;
  /** Frames needed to understand the core and neighbour objects. */
  contextIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
  /** The selected frame plus neighbour boxes, without unrelated frames. */
  bounds: Rect;
}

/** A mask over the canonical placement, not a second filtered layout. */
export const computeContextScope = (
  layout: DomainGraphLayout,
  contextId: string | null,
): ContextScope | null => {
  const selected =
    contextId === null ? undefined : layout.contextGroupById.get(contextId);
  if (!selected) return null;

  const coreNodeIds = new Set(selected.nodeIds);
  const nodeIds = new Set(coreNodeIds);
  const contextIds = new Set([selected.contextId]);
  const edgeIds = new Set<string>();
  const neighbourFrames: Rect[] = [];
  const isCore = (ref: string) =>
    coreNodeIds.has(ref) || ref === selected.contextId;
  const include = (ref: string) => {
    const node = layout.nodeById.get(ref);
    if (node) nodeIds.add(ref);
    const group = layout.contextGroupById.get(ref);
    if (group) {
      contextIds.add(ref);
      if (ref !== selected.contextId) neighbourFrames.push(group.worldBox);
    }
  };

  for (const edge of layout.edges) {
    if (!isCore(edge.sourceRef) && !isCore(edge.targetRef)) continue;
    edgeIds.add(edge.relationshipId);
    include(edge.sourceRef);
    include(edge.targetRef);
  }
  for (const link of layout.responsibilityLinks) {
    if (!isCore(link.sourceRef) && !isCore(link.roleId)) continue;
    include(link.sourceRef);
    include(link.roleId);
  }

  for (const id of nodeIds) {
    const owner = layout.nodeById.get(id)?.contextId;
    if (owner) contextIds.add(owner);
  }

  return {
    contextId: selected.contextId,
    nodeIds,
    contextIds,
    edgeIds,
    bounds: boundsOfRects([
      selected.worldBox,
      ...neighbourFrames,
      ...[...nodeIds].map((id) => layout.nodeById.get(id)!.worldBox),
    ])!,
  };
};
