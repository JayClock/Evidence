import type {
  ContextScope,
  DomainGraphLayout,
  FlowHighlightResult,
  LayoutEdge,
  Rect,
} from '@evidence/canvas-interaction';
import type { DomainGraph } from '@evidence/model-core';

export interface ReadingStepLayout {
  layout: DomainGraphLayout;
  receiptId: string;
  hasDetails: boolean;
  neighbors: readonly {
    step: FlowHighlightResult['orderedSteps'][number];
    y: number;
    label: string;
    earlier: boolean;
  }[];
}

export function fitReadingStepOverview(
  { layout: { bounds } }: ReadingStepLayout,
  width: number,
  height: number,
  minZoom: number,
) {
  const zoom = Math.max(
    minZoom,
    Math.min(1, (width - 28) / bounds.width, (height - 80) / bounds.height),
  );
  return {
    x: (width - bounds.width * zoom) / 2,
    y: (height - 54 - bounds.height * zoom) / 2,
    zoom,
  };
}

/** Place the reading order on the same canvas as the full model. */
export function buildReadingStepLayout(
  graph: DomainGraph,
  model: DomainGraphLayout,
  flow: FlowHighlightResult,
  sequence: number,
  scope: ContextScope,
): ReadingStepLayout | null {
  const index = flow.orderedSteps.findIndex(
    (step) => step.sequence === sequence,
  );
  const receipt = flow.orderedSteps[index];
  const participants = flow.stepParticipants.get(sequence);
  const receiptId = receipt?.nodeId;
  const object = receiptId ? model.nodeById.get(receiptId) : undefined;
  if (!receiptId || !object || !participants) return null;

  const boxes = new Map<string, Rect>();
  const place = (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    boxes.set(id, { x, y, width, height });
  };
  const partiesFor = (role?: string) =>
    role
      ? graph
          .partiesOfRole(role)
          .map(({ id }) => id)
          .filter((id) => participants.partyNodeIds.includes(id))
      : [];
  const leftParties = partiesFor(participants.actorId);
  const rightParties = partiesFor(participants.recipientId);
  const partyRows = Math.max(leftParties.length, rightParties.length);
  const extraPartyHeight = Math.max(0, partyRows - 1) * 55;
  const roleY = (partyRows ? 139 : 52) + extraPartyHeight;
  const receiptY = roleY + 117;
  const objectId = object.nodeId;
  const columns = [
    { x: 21, role: participants.actorNodeId, parties: leftParties },
    { x: 201, role: participants.recipientNodeId, parties: rightParties },
  ];
  for (const { x, role, parties } of columns) {
    if (role && !boxes.has(role)) place(role, x, roleY, 133, 49);
    parties.forEach((id, row) => {
      if (!boxes.has(id)) place(id, x, row * 55, 133, 49);
    });
  }
  place(objectId, 73, receiptY, 210, 84);

  const upcoming = flow.orderedSteps.slice(index + 1, index + 3);
  const earlier = upcoming.length === 0;
  const neighbors = (
    earlier
      ? flow.orderedSteps.slice(Math.max(0, index - 2), index).reverse()
      : upcoming
  ).map((step, offset) => ({
    step,
    y: receiptY + 133 + offset * 91,
    label: earlier
      ? offset === 0
        ? '上一步'
        : '更早'
      : offset === 0
        ? '下一步'
        : '接续',
    earlier,
  }));
  const bottom = (neighbors.at(-1)?.y ?? receiptY + 38) + 46 + 16;
  const group = object.contextId
    ? model.contextGroupById.get(object.contextId)
    : undefined;
  const boundary = {
    x: 0,
    y: roleY - 45,
    width: 356,
    height: bottom - roleY + 45,
  };
  const contextGroups = group
    ? [
        {
          ...group,
          box: boundary,
          worldBox: boundary,
          titleBox: { x: 94, y: boundary.y - 14, width: 168, height: 28 },
        },
      ]
    : [];
  const nodes = [...boxes].flatMap(([id, worldBox]) => {
    const node = model.nodeById.get(id);
    if (!node) return [];
    const parent =
      group && node.entity.category !== 'participant' ? group : undefined;
    return [
      {
        ...node,
        contextId: parent?.contextId ?? null,
        straddlesBoundary: false,
        worldBox,
        box: parent ? { ...worldBox, y: worldBox.y - boundary.y } : worldBox,
      },
    ];
  });

  const edges: LayoutEdge[] = [];
  const includedEdges = new Set<string>();
  function connect(
    sourceRef: string,
    targetRef: string,
    label: string,
    dashed: boolean,
    kind: LayoutEdge['kind'],
    column: number,
  ) {
    if (sourceRef === targetRef) return;
    const source = boxes.get(sourceRef)!;
    const target = boxes.get(targetRef)!;
    const fromRole = sourceRef !== objectId;
    const middle = (source.y + source.height + target.y) / 2;
    const sourceX = sourceRef === objectId ? 226 : source.x + source.width / 2;
    const targetX = targetRef === objectId ? 129 : target.x + target.width / 2;
    const startPoint = {
      x: sourceX,
      y: fromRole ? source.y + source.height : source.y,
    };
    const endPoint = {
      x: targetX,
      y: fromRole ? target.y : target.y + target.height,
    };
    const bendY = dashed ? middle : roleY + 87;
    const bendPoints =
      sourceX === targetX && !dashed
        ? []
        : [
            { x: startPoint.x, y: bendY },
            { x: endPoint.x, y: bendY },
          ];
    const modeled = model.edges.find(
      (edge) =>
        scope.edgeIds.has(edge.relationshipId) &&
        !includedEdges.has(edge.relationshipId) &&
        ((edge.sourceRef === sourceRef && edge.targetRef === targetRef) ||
          (!dashed &&
            edge.sourceRef === targetRef &&
            edge.targetRef === sourceRef)),
    );
    const relationshipId =
      modeled?.relationshipId ??
      `reading:${sequence}:${column}:${sourceRef}:${targetRef}`;
    includedEdges.add(relationshipId);
    edges.push({
      relationshipId,
      sourceRef,
      targetRef,
      kind: modeled?.kind ?? kind,
      label,
      dashed,
      arrow: true,
      crossContext: dashed,
      points: [startPoint, ...bendPoints, endPoint],
      route: { startPoint, bendPoints, endPoint },
    });
  }
  for (const [column, { role, parties }] of columns.entries()) {
    if (!role || !boxes.has(role)) continue;
    for (const party of parties)
      connect(party, role, '担任', true, 'plays_role', column);
    // The direction comes from the occurrence's actor and recipient.
    if (column === 0)
      connect(role, objectId, receipt.activity, false, 'role_refs', column);
    else connect(objectId, role, '接收', false, 'role_refs', column);
  }

  return {
    receiptId: objectId,
    hasDetails:
      [...scope.nodeIds].some((id) => !boxes.has(id)) ||
      [...scope.edgeIds].some((id) => !includedEdges.has(id)) ||
      [...scope.contextIds].some((id) => id !== group?.contextId),
    neighbors,
    layout: {
      ...model,
      bounds: { x: 0, y: 0, width: 356, height: bottom },
      nodes,
      nodeById: new Map(nodes.map((node) => [node.nodeId, node])),
      contextGroups,
      contextGroupById: new Map(
        contextGroups.map((context) => [context.contextId, context]),
      ),
      edges,
      edgeById: new Map(edges.map((edge) => [edge.relationshipId, edge])),
      fulfillmentPairs: [],
    },
  };
}
