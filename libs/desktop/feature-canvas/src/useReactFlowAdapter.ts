import { Position, type Edge, type Node, type NodeHandle } from '@xyflow/react';

import type {
  CanvasViewMode,
  CollapsedContextProjection,
  ContextScope,
  DomainGraphLayout,
  DevOverlaySnapshot,
  FlowEdgeOverlay,
  FlowHighlightResult,
  FlowNodeOverlay,
  LayoutEdge,
  LayoutNode,
  Point,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
  relationshipCapabilities,
  type DomainGraph,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import type { ContextKind } from '@evidence-poc/evidence-schema';
import type { SensorSeverity } from '@evidence-poc/evidence-agent-sensors/browser';

import type { CardSummary } from './cardSummary';
import { HYPERMEDIA_EDGES } from './architectureStyles';
import type {
  ModelOverlay,
  OverlayChange,
} from '@evidence-poc/desktop-contracts/canvas';
import type { DiagnosticIndex } from '@evidence-poc/evidence-agent-sensors/browser';

/** A business object placed inside its Context, drawn by `NodeCard`. */
export interface EntityNodeData extends Record<string, unknown> {
  /** The placed object, with its position folded to the node's own origin. */
  node: LayoutNode;
  /** Precomputed so the card does not scan the document while panning. */
  summary: CardSummary;
  flowOverlay?: FlowNodeOverlay;
  fallbackSteps: FlowHighlightResult['orderedSteps'];
  stepMuted: boolean;
  selected: boolean;
  primarySelected: boolean;
  highlighted: boolean;
  dimmed: boolean;
  outOfScope: boolean;
}

/** A Context's boundary and title. */
export interface ContextNodeData extends Record<string, unknown> {
  contextId: string;
  label: string;
  kind: ContextKind;
  highlighted: boolean;
  dimmed: boolean;
  outOfScope: boolean;
  removals?: { nodes: number; edges: number };
}

/** One routed relationship, drawn as the polyline the layout computed. */
export interface FulfillmentEdgeData extends Record<string, unknown> {
  edge: LayoutEdge;
  selected: boolean;
  modeled: boolean;
  isCrossContext: boolean;
  canRoleify: boolean;
  canSetCardinality: boolean;
  flowOverlay?: FlowEdgeOverlay;
  activeVisit?: FlowEdgeOverlay['badges'][number];
  stepMuted: boolean;
  label: string;
  hiddenLabels?: readonly string[];
  hoverRole: 'outgoing' | 'incoming' | 'plays_role' | null;
  cardinality: {
    source?: { min: number; max: number | 'many' };
    target?: { min: number; max: number | 'many' };
  };
  highlighted: boolean;
  hovered: boolean;
  dimmed: boolean;
  outOfScope: boolean;
  diagnosticSeverity: SensorSeverity | null;
  reviewChange?: OverlayChange;
}

export type EntityFlowNode = Node<EntityNodeData, 'entityNode'>;
export type ContextFlowNode = Node<ContextNodeData, 'contextGroup'>;
export type FulfillmentFlowEdge = Edge<FulfillmentEdgeData, 'fulfillmentEdge'>;
export type CanvasFlowNode = EntityFlowNode | ContextFlowNode;
export type CanvasFlowEdge = FulfillmentFlowEdge;

export interface ConvertLayoutInput {
  layout: DomainGraphLayout;
  graph: DomainGraph;
  selection: ModelSelection;
  highlightedNodeIds: ReadonlySet<string>;
  highlightedEdgeIds: ReadonlySet<string>;
  highlightedContextIds: ReadonlySet<string>;
  dimmed: boolean;
  scope: ContextScope | null;
  overlay: ModelOverlay | null;
  edgeOrigins?: CollapsedContextProjection['edgeOrigins'];
  diagnostics?: DiagnosticIndex;
  summaries: ReadonlyMap<string, CardSummary>;
  hoveredEdgeId: string | null;
  focusNodeId?: string | null;
  flowHighlight?: FlowHighlightResult | null;
  activeFlowStep?: number | null;
  hiddenLabels?: ReadonlyMap<string, readonly string[]>;
  /** The card density the stage is reading at. */
  viewMode: CanvasViewMode;
}

/**
 * The layout the algorithm produced, expressed as React Flow's vocabulary.
 *
 * Kept a pure function with one input object: the mapping is the part worth
 * testing — parent organisation, world coordinates, edge binding — and a hook
 * Local journey positions map directly to parentId; routes stay in world space.
 */
export const convertLayoutToReactFlow = ({
  layout,
  graph,
  selection,
  highlightedNodeIds,
  highlightedEdgeIds,
  highlightedContextIds,
  dimmed,
  scope,
  overlay,
  edgeOrigins,
  diagnostics,
  summaries,
  hoveredEdgeId,
  focusNodeId = primaryNodeIdOf(selection),
  flowHighlight = null,
  activeFlowStep = null,
  hiddenLabels,
  viewMode,
}: ConvertLayoutInput): {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
} => {
  const selectedNodes = new Set(selectedNodeIdsOf(selection));
  const primaryId = primaryNodeIdOf(selection);
  const nodes: CanvasFlowNode[] = [];
  const dimUnrelated = flowHighlight !== null || dimmed;

  // Parents first: React Flow adopts a child only once its parent is known.
  for (const group of layout.contextGroups) {
    const highlighted = (
      flowHighlight?.contextIds ?? highlightedContextIds
    ).has(group.contextId);
    const outOfScope = scope !== null && !scope.contextIds.has(group.contextId);

    nodes.push({
      id: group.contextId,
      type: 'contextGroup',
      position: { x: group.box.x, y: group.box.y },
      handles: edgeHandles(group.box.width, group.box.height),
      draggable: false,
      selectable: false,
      connectable: false,
      // Seed the size so the engine can place children and route edges before
      // it has measured anything; the layout already knows every box.
      initialWidth: group.box.width,
      initialHeight: group.box.height,
      style: {
        width: group.box.width,
        height: group.box.height,
        // Contexts are paper under the notes; use the pane's grab cursor.
        cursor: 'inherit',
        zIndex: 0,
      },
      data: {
        contextId: group.contextId,
        label: group.entity.label,
        kind: group.entity.kind,
        removals: overlay?.contextRemovals.get(group.contextId),
        highlighted,
        dimmed: dimUnrelated && !highlighted,
        outOfScope,
      },
    });
  }

  for (const node of layout.nodes) {
    const outOfScope = scope !== null && !scope.nodeIds.has(node.nodeId);
    const flowOverlay = flowHighlight?.nodeOverlays.get(node.nodeId);
    const highlighted = flowHighlight
      ? !!flowOverlay
      : highlightedNodeIds.has(node.nodeId);

    nodes.push({
      id: node.nodeId,
      type: 'entityNode',
      position: { x: node.box.x, y: node.box.y },
      ...(node.contextId === null ? {} : { parentId: node.contextId }),
      zIndex: node.straddlesBoundary ? 4 : 3,
      draggable: false,
      connectable: false,
      initialWidth: node.box.width,
      initialHeight: node.box.height,
      // Declared rather than measured: the routed polyline does not use the
      // anchors, but the engine needs them to consider the node connectable.
      handles: edgeHandles(node.box.width, node.box.height),
      style: {
        width: node.box.width,
        height: node.box.height,
      },
      // The card draws its own frame at the node's origin; the wrapper only
      // reserves the box so React Flow can measure it.
      data: {
        node: {
          ...node,
          box: { ...node.box, x: 0, y: 0 },
        },
        summary: summaries.get(node.nodeId) ??
          // A card summarised from nothing still has to render; the layout
          // builder summarises every placed node, so this is unreachable.
          {
            attributes: [],
            remainingAttributes: 0,
            keyDataCount: 0,
            rules: [],
            partyBadge: null,
            subjectMatters: [],
            compensation: false,
            terminalRemedies: [],
            responsibility: null,
            responsibilityRef: null,
          },
        selected: selectedNodes.has(node.nodeId),
        primarySelected: primaryId === node.nodeId,
        highlighted,
        flowOverlay,
        fallbackSteps:
          flowHighlight && flowOverlay
            ? flowOverlay.fallbackSequences.map(
                (sequence) => flowHighlight.orderedSteps[sequence - 1]!,
              )
            : [],
        stepMuted:
          !!flowOverlay &&
          !flowOverlay.participantRole &&
          (flowOverlay.progressState
            ? flowOverlay.progressState !== 'active'
            : activeFlowStep !== null &&
              !flowOverlay.sequences.includes(activeFlowStep)),
        dimmed: dimUnrelated && !highlighted && !selectedNodes.has(node.nodeId),
        outOfScope,
      },
    });
  }

  const placed = new Set(nodes.map((node) => node.id));
  const edges: CanvasFlowEdge[] = [];

  for (const edge of layout.edges) {
    if (!placed.has(edge.sourceRef) || !placed.has(edge.targetRef)) continue;

    const relationship = graph.getRelationship(edge.relationshipId);
    const selected = selectedEdgeIdOf(selection) === edge.relationshipId;
    const severity = diagnostics?.get(edge.relationshipId)?.severity ?? null;
    const reviewChange =
      overlay?.edgeMarks.get(edge.relationshipId) ??
      edgeOrigins
        ?.get(edge.relationshipId)
        ?.relationshipIds.map((id) => overlay?.edgeMarks.get(id))
        .find((change) => change !== undefined);
    const incident =
      edge.sourceRef === focusNodeId || edge.targetRef === focusNodeId;
    const flowOverlay = flowHighlight?.edgeOverlays.get(edge.relationshipId);
    const activeVisit = flowOverlay?.badges.find(
      (b) => b.sequence === activeFlowStep,
    );
    const highlighted = flowHighlight
      ? !!flowOverlay
      : selected || incident || highlightedEdgeIds.has(edge.relationshipId);
    const hoverRole =
      flowHighlight || !incident || edge.kind === 'role_refs'
        ? null
        : edge.kind === 'plays_role'
          ? 'plays_role'
          : edge.sourceRef === focusNodeId
            ? 'outgoing'
            : 'incoming';
    const showCardinality =
      viewMode !== 'simplified' && edge.kind === 'references';

    edges.push({
      id: edge.relationshipId,
      type: 'fulfillmentEdge',
      source: edge.sourceRef,
      target: edge.targetRef,
      sourceHandle: 'source',
      targetHandle: 'target',
      selectable: false,
      focusable: false,
      // Muted crossings must paint below the current step's white casing.
      zIndex: activeVisit ? 6 : highlighted || reviewChange ? 5 : 2,
      data: {
        edge,
        selected,
        modeled: !!relationship,
        ...(relationship
          ? relationshipCapabilities(graph, relationship)
          : {
              isCrossContext: false,
              canRoleify: false,
              canSetCardinality: false,
            }),
        flowOverlay,
        activeVisit,
        stepMuted:
          !!flowOverlay &&
          !flowOverlay.participantLink &&
          (flowOverlay.progressState
            ? flowOverlay.progressState !== 'active'
            : activeFlowStep !== null && !activeVisit),
        label: relationship?.label ?? edge.label,
        hiddenLabels: hiddenLabels?.get(edge.relationshipId),
        hoverRole,
        cardinality: {
          ...(!showCardinality || relationship?.sourceCardinality === undefined
            ? {}
            : { source: relationship.sourceCardinality }),
          ...(!showCardinality || relationship?.targetCardinality === undefined
            ? {}
            : { target: relationship.targetCardinality }),
        },
        highlighted,
        hovered: !flowHighlight && hoveredEdgeId === edge.relationshipId,
        dimmed: dimUnrelated && !highlighted,
        outOfScope: scope !== null && !scope.edgeIds.has(edge.relationshipId),
        diagnosticSeverity: severity,
        reviewChange,
      },
    });
  }

  return { nodes, edges };
};

/** View-only edges reuse routes already placed by the canonical layout. */
export function projectDevEdges(
  layout: DomainGraphLayout,
  snapshot: DevOverlaySnapshot,
  scope: ContextScope | null,
  hoveredEdgeId: string | null,
): CanvasFlowEdge[] {
  const edges: CanvasFlowEdge[] = [];
  const visible = (ref: string) =>
    scope === null || scope.nodeIds.has(ref) || scope.contextIds.has(ref);
  const append = (
    id: string,
    source: string,
    target: string,
    points: readonly Point[],
    crossContext: boolean,
    protocol = false,
  ) => {
    const marker = snapshot.edges.get(id);
    const startPoint = points[0];
    const endPoint = points.at(-1);
    if (
      !marker ||
      !visible(source) ||
      !visible(target) ||
      !startPoint ||
      !endPoint
    )
      return;
    const label =
      marker.badge ??
      (marker.hypermediaStatus
        ? HYPERMEDIA_EDGES[marker.hypermediaStatus].label
        : '超媒体迁移');
    edges.push({
      id,
      type: 'fulfillmentEdge',
      source,
      target,
      sourceHandle: 'source',
      targetHandle: 'target',
      selectable: false,
      focusable: false,
      zIndex: 2,
      data: {
        edge: {
          relationshipId: id,
          sourceRef: source,
          targetRef: target,
          kind: 'references',
          label,
          points,
          route: { startPoint, bendPoints: points.slice(1, -1), endPoint },
          crossContext,
          dashed: true,
          arrow: protocol,
        },
        label,
        modeled: false,
        highlighted: false,
        hovered: hoveredEdgeId === id,
        dimmed: false,
        outOfScope: false,
        selected: false,
        isCrossContext: crossContext,
        canRoleify: false,
        canSetCardinality: false,
        stepMuted: false,
        hoverRole: null,
        cardinality: {},
        diagnosticSeverity: null,
      },
    });
  };
  for (const {
    relationshipId,
    sourceRef,
    targetRef,
    points,
  } of layout.architectureEdges)
    append(relationshipId, sourceRef, targetRef, points, true);
  for (const {
    id,
    requestId,
    confirmationId,
    points,
  } of layout.fulfillmentPairs)
    append(id, requestId, confirmationId, points, false);
  for (const { id, sourceRef, targetRef } of snapshot.protocolEdges) {
    const source = layout.nodeById.get(sourceRef);
    const target = layout.nodeById.get(targetRef);
    if (!source || !target) continue;
    const center = ({ x, y, width, height }: LayoutNode['worldBox']) => ({
      x: x + width / 2,
      y: y + height / 2,
    });
    const a = center(source.worldBox);
    const b = center(target.worldBox);
    const anchor = (box: LayoutNode['worldBox'], from: Point, to: Point) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const scale =
        0.5 / Math.max(Math.abs(dx) / box.width, Math.abs(dy) / box.height);
      return { x: from.x + dx * scale, y: from.y + dy * scale };
    };
    if (a.x === b.x && a.y === b.y) continue;
    append(
      id,
      sourceRef,
      targetRef,
      [anchor(source.worldBox, a, b), anchor(target.worldBox, b, a)],
      source.contextId !== target.contextId,
      true,
    );
  }
  return edges;
}

/**
 * The two anchors an edge can attach to.
 *
 * Handwritten because the width and height are already known: letting the
 * engine measure them would leave every edge unrendered on the first paint and
 * in any environment without layout (tests, headless export).
 */
const edgeHandles = (width: number, height: number): NodeHandle[] => [
  {
    type: 'source',
    id: 'source',
    position: Position.Right,
    x: width,
    y: height / 2,
    width: 1,
    height: 1,
  },
  {
    type: 'target',
    id: 'target',
    position: Position.Left,
    x: 0,
    y: height / 2,
    width: 1,
    height: 1,
  },
];

/** Boxes the canvas must show after a layout or scope change. */
export const boundsOf = (
  layout: DomainGraphLayout,
  scope: ContextScope | null,
): { x: number; y: number; width: number; height: number } => {
  const bounds = scope?.bounds ?? layout.bounds;

  return {
    x: bounds.x,
    y: bounds.y,
    width: Math.max(1, bounds.width),
    height: Math.max(1, bounds.height),
  };
};
