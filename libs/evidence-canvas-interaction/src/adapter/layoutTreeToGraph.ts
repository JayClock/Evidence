import type { DomainGraph } from '@evidence/model-core';
import { rect, type Point } from '../geometry.js';
import { isContextNodeType } from '../layout/nodeDescriptors.js';
import type {
  ContextLayoutGroup,
  DomainGraphLayout,
  LayoutNode,
  ResponsibilityLink,
} from '../layout/types.js';
import {
  canvasRelationships,
  pairEdgeId,
  relationshipEdgeId,
  signingRoleIds,
} from './domainToLayoutTree.js';
import type { LayoutTreeNode } from './layoutTree.js';

/** Flatten the journey tree while retaining local boxes for nested rendering. */
export const layoutTreeToGraph = (
  root: LayoutTreeNode,
  graph: DomainGraph,
): DomainGraphLayout => {
  const nodes: LayoutNode[] = [];
  const contextGroups: ContextLayoutGroup[] = [];
  const routes = new Map<string, Point[]>();
  const walk = (
    node: LayoutTreeNode,
    parent: Point,
    ownerId: string | null,
  ) => {
    const box = rect(
      node.x ?? 0,
      node.y ?? 0,
      node.width ?? 0,
      node.height ?? 0,
    );
    const worldBox = { ...box, x: parent.x + box.x, y: parent.y + box.y };
    for (const edge of node.edges ?? []) {
      if (!edge.points || edge.points.length < 2)
        throw new Error(`Journey route is missing: ${edge.id}`);
      const points: Point[] = [];
      for (const point of edge.points) {
        const world = { x: point.x + worldBox.x, y: point.y + worldBox.y };
        const previous = points.at(-1);
        if (previous?.x !== world.x || previous?.y !== world.y)
          points.push(world);
      }
      routes.set(edge.id, points);
    }
    const { nodeType } = node;
    const isContainer = nodeType !== undefined && isContextNodeType(nodeType);
    if (nodeType !== undefined) {
      const entity = graph.getEntity(node.id);
      if (isContainer && entity?.category === 'context') {
        contextGroups.push({
          contextId: node.id,
          nodeType,
          entity,
          box,
          worldBox,
          titleBox: { ...worldBox, height: 36 },
          nodeIds: (node.children ?? []).map(({ id }) => id),
        });
      } else if (!isContainer && entity && entity.category !== 'context') {
        nodes.push({
          nodeId: node.id,
          nodeType,
          entity,
          box,
          worldBox,
          contextId: ownerId,
          ...(node.straddlesBoundary && { straddlesBoundary: true }),
        });
      } else {
        throw new Error(
          `Journey node type does not match its entity: ${node.id}`,
        );
      }
    }
    for (const child of node.children ?? []) {
      walk(child, worldBox, isContainer ? node.id : ownerId);
    }
  };
  walk(root, { x: 0, y: 0 }, null);

  const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));
  const contextGroupById = new Map(
    contextGroups.map((group) => [group.contextId, group]),
  );
  const ownerOf = (id: string) =>
    nodeById.get(id)?.contextId ?? contextGroupById.get(id)?.contextId ?? null;
  const edges = canvasRelationships(graph).flatMap((relationship) => {
    const points = routes.get(relationshipEdgeId(relationship.id));
    if (points === undefined) return [];
    const arrow =
      relationship.kind === 'plays_role' || relationship.kind === 'signs';
    const crossContext =
      ownerOf(relationship.sourceRef) !== ownerOf(relationship.targetRef);
    return [
      {
        relationshipId: relationship.id,
        sourceRef: relationship.sourceRef,
        targetRef: relationship.targetRef,
        kind: relationship.kind,
        ...(relationship.flowKind === undefined
          ? {}
          : { flowKind: relationship.flowKind }),
        label: relationship.label,
        points,
        route: {
          startPoint: points[0]!,
          bendPoints: points.slice(1, -1),
          endPoint: points.at(-1)!,
        },
        crossContext,
        dashed: arrow || crossContext,
        arrow,
      },
    ];
  });
  const fulfillmentPairs = graph.fulfillmentPairs().flatMap((pair) =>
    [...pair.confirmations, ...pair.proofs].flatMap((result) => {
      const id = pairEdgeId(pair.request.id, result.id);
      const points = routes.get(id);
      return points === undefined
        ? []
        : [
            {
              id,
              requestId: pair.request.id,
              confirmationId: result.id,
              points,
            },
          ];
    }),
  );
  const responsibilityLinks: ResponsibilityLink[] = [];
  for (const entity of graph.entities()) {
    if (entity.category !== 'evidence') continue;
    if (entity.kind === 'contract') {
      for (const roleId of signingRoleIds(graph, entity))
        responsibilityLinks.push({
          sourceRef: entity.id,
          roleId,
          kind: 'contract_party',
        });
    }
    if (
      entity.responsibleRoleRef !== undefined &&
      nodeById.has(entity.responsibleRoleRef)
    ) {
      responsibilityLinks.push({
        sourceRef: entity.id,
        roleId: entity.responsibleRoleRef,
        kind: 'responsibility',
      });
    }
  }
  return {
    bounds: rect(0, 0, root.width ?? 0, root.height ?? 0),
    nodes,
    nodeById,
    contextGroups,
    contextGroupById,
    edges,
    edgeById: new Map(edges.map((edge) => [edge.relationshipId, edge])),
    fulfillmentPairs,
    responsibilityLinks,
  };
};
