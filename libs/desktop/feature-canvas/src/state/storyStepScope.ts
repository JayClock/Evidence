import {
  boundsOfRects,
  type ContextScope,
  type DomainGraphLayout,
  type FlowHighlightResult,
  type Rect,
} from '@evidence/canvas-interaction';

/** Mask the existing placement so switching ranges keeps the same world coordinates. */
export function storyStepScope(
  layout: DomainGraphLayout,
  flow: FlowHighlightResult | null,
  sequence: number | null,
): ContextScope | null {
  const step = flow?.orderedSteps.find((step) => step.sequence === sequence);
  if (!flow || !step) return null;
  const participant = flow.stepParticipants.get(step.sequence);
  const nodeIds = new Set<string>();
  const contextIds = new Set<string>();
  const edgeIds = new Set<string>();
  const boxes: Rect[] = [];
  const include = (id?: string | null) => {
    if (!id || nodeIds.has(id) || contextIds.has(id)) return;
    const node = layout.nodeById.get(id);
    if (node) {
      nodeIds.add(id);
      boxes.push(node.worldBox);
      if (node.contextId) contextIds.add(node.contextId);
    } else {
      const group = layout.contextGroupById.get(id);
      if (group) {
        contextIds.add(id);
        boxes.push(group.worldBox);
      }
    }
  };
  include(step.nodeId);
  include(step.workObjectRef);
  if (participant) {
    include(participant.actorNodeId);
    include(participant.recipientNodeId);
    for (const id of [
      ...participant.playedRoleNodeIds,
      ...participant.partyNodeIds,
      ...participant.supportingNodeIds,
    ])
      include(id);
  }
  const stepEdges = new Set([
    ...(participant?.linkEdgeIds ?? []),
    ...(participant?.roleifyEdgeIds ?? []),
    ...(participant?.supportingEdgeIds ?? []),
    ...(participant?.supportingRoleifyEdgeIds ?? []),
  ]);
  for (const edge of layout.edges) {
    if (
      !stepEdges.has(edge.relationshipId) &&
      !flow.edgeOverlays
        .get(edge.relationshipId)
        ?.badges.some((badge) => badge.sequence === sequence)
    )
      continue;
    edgeIds.add(edge.relationshipId);
    include(edge.sourceRef);
    include(edge.targetRef);
  }
  const bounds = boundsOfRects(boxes);
  return (
    bounds && {
      contextId: step.workObjectRef,
      nodeIds,
      contextIds,
      edgeIds,
      bounds,
    }
  );
}
