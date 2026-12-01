// The engine ships its structural styles beside its JavaScript; the layer must
// travel with the component, not with the app that happens to host it.
import '@xyflow/react/dist/style.css';

import { Radar } from 'lucide-react';
import { Button, TooltipProvider } from '@evidence-poc/desktop-ui-kit';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  ViewportPortal,
  getViewportForBounds,
  useReactFlow,
  useStore,
  useViewport,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';

import {
  computeCameraFollow,
  computeHighlight,
  emptyHighlight,
  type FlowHighlightResult,
  type CanvasViewMode,
  type CollapsedContextProjection,
  type ContextScope,
  type DomainGraphLayout,
  type HighlightResult,
  type Rect,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  type DomainGraph,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import {
  isContractContext,
  type DomainModelDocument,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import type { InquiryFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence-poc/desktop-contracts/canvas';

import {
  CanvasInteractionProvider,
  type CanvasInteraction,
} from './CanvasInteractionContext';
import { CanvasAiAnchor } from './CanvasAiAnchor';
import {
  canvasSelectionLabel,
  CanvasIntentBar,
  type SelectionActionsProps,
} from './CanvasIntentBar';
import { BusinessLegend } from './BusinessLegend';
import { useArchitectureOverlay } from './ArchitectureOverlayContext';
import { longestSegmentMidpoint } from './edgeLabels';
import {
  CanvasStormingBar,
  type CanvasStormingControls,
} from './CanvasStormingBar';
import { ContextGroupNode, EntityNode } from './EntityNode';
import { FulfillmentEdge } from './FulfillmentEdge';
import {
  FlowActiveBanner,
  type FlowPlaybackControls,
} from './FlowActiveBanner';
import { StoryCalloutOverlay } from './StoryCalloutOverlay';
import { useStoryCalloutPlacement } from './useStoryCalloutPlacement';
import { ScopeFilterControl } from './ScopeFilterControl';
import { summarizeCards } from './cardSummary';
import { entityColor } from './colors';
import {
  ChangeRing,
  EdgeChangeHalo,
  edgeGuideBetween,
  type ModelOverlay,
  type OverlayChange,
} from './canvasOverlay';
import { DiagnosticMarkers } from './DiagnosticMarkers';
import type { DiagnosticIndex } from './diagnosticIndex';
import type { SensorIssue } from '@evidence-poc/evidence-agent-sensors/browser';
import {
  boundsOf,
  convertLayoutToReactFlow,
  projectElasticityEdges,
  type CanvasFlowEdge,
  type CanvasFlowNode,
} from './useReactFlowAdapter';
export type { CanvasViewMode } from '@evidence-poc/evidence-canvas-interaction';

export interface CanvasViewportMemory {
  current: {
    nodeId: string;
    zoom: number;
    scopeId: string | null;
    collapsedContexts?: string;
    /** World-space offset from the anchor's centre to the user's reading position. */
    offset?: { x: number; y: number };
  } | null;
}

interface CanvasViewportProps extends SelectionActionsProps {
  /** App-owned transient camera, retained when a table/split remounts the canvas. */
  viewportMemory?: CanvasViewportMemory;
  graph: DomainGraph;
  projection?: CollapsedContextProjection;
  focusedContractId?: string;
  onFoldContext?: (id: string, collapsed: boolean) => void;
  onInspect?: () => void;
  layout: DomainGraphLayout;
  document: DomainModelDocument;
  viewMode: CanvasViewMode;
  selection: ModelSelection;
  flowHighlight?: FlowHighlightResult | null;
  playback?: FlowPlaybackControls;
  activeFlowStep?: number | null;
  previewFlowStep?: number | null;
  onSelectFlowStep?: (sequence: number | null) => void;
  onPreviewFlowStep?: (sequence: number | null) => void;
  onClearFlow?: () => void;
  /** Incremented by the sidebar/search to reveal a node. */
  focusRequest: { nodeId: string; token: number } | null;
  /**
   * Keyboard view commands, one token per key press.
   *
   * `fit` and `reset` travel the same channel as `in`/`out` because the viewport
   * owns the zoom that the chord is about: the app presses one key and the
   * canvas decides what "100%" or "fit" means for the current stage size.
   */
  zoomCommand: { direction: ZoomDirection; token: number } | null;
  /**
   * Renders the floating tool island over the canvas.
   *
   * The island is the app's control surface, not the canvas's: it switches the
   * workspace between graph and ledger and speaks the app's view-mode chords, so
   * the viewport only hands it the zoom maths it owns.
   */
  hud?: (controls: CanvasHudControls) => ReactNode;
  /** Rings the objects a pending agent patch touches. */
  overlay?: ModelOverlay | null;
  diagnostics?: DiagnosticIndex;
  onOpenIssues?: (issues: readonly SensorIssue[]) => void;
  scope?: ContextScope | null;
  scopeGroups?: DomainGraphLayout['contextGroups'];
  aiSession?: CanvasAiControls;
  onDispatchIntent?: (intent: CanvasAiIntent) => void;
  /** Newly grown evidence to frame once the next layout is ready. */
  frameRequest?: readonly string[] | null;
  onFrameComplete?: () => void;
  onScopeChange?: (contextId: string | null) => void;
  /** Report deliberate zoom, not layout fitting or navigation. */
  onUserZoom?: (zoom: number) => void;
  onSelectNode: CanvasInteraction['onSelectNode'];
  onSelectEdge: CanvasInteraction['onSelectEdge'];
  /** Reveal an authored edge before centering it, including folded contexts. */
  onFocusArchitectureEdge?: (id: string) => void;
  onClearSelection: () => void;
}

export type CanvasAiControls =
  | ({ kind: 'global' } & CanvasStormingControls & {
        empty: boolean;
        content?: ReactNode;
      })
  | {
      kind: 'anchored';
      focus: InquiryFocus;
      onClose: () => void;
      content: ReactNode;
    };

export type ZoomDirection = 'in' | 'out' | 'fit' | 'reset' | 'selection';

/** What the background is drawn as. `none` leaves the model on plain paper. */
export type CanvasGridStyle = 'dots' | 'lines' | 'none';

/** What the floating island needs from the viewport it floats over. */
export interface CanvasHudControls {
  zoom: number;
  zoomIn: () => void;
  zoomOut: () => void;
  /** 1:1 at the centre of the stage. */
  resetZoom: () => void;
  fitToContent: () => void;
  /** The paper the model sits on, switched from the island. */
  grid: CanvasGridStyle;
  onGridChange: (grid: CanvasGridStyle) => void;
  /** True while the radar thumbnail is expanded. */
  minimapOpen: boolean;
  onToggleMinimap: () => void;
}

// Right-button panning must be listed explicitly; `true` does not enable it.
const PAN_MOUSE_BUTTONS = [0, 1, 2];
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2;
const FIT_PADDING = 0.08;
const noop = () => undefined;

const NODE_TYPES = {
  entityNode: EntityNode,
  contextGroup: ContextGroupNode,
} satisfies NodeTypes;

const EDGE_TYPES = {
  fulfillmentEdge: FulfillmentEdge,
} satisfies EdgeTypes;

const nearestNodeId = (layout: DomainGraphLayout, x: number, y: number) => {
  let nearest: string | undefined;
  let distance = Infinity;
  for (const node of layout.nodes) {
    const next = Math.hypot(
      node.worldBox.x + node.worldBox.width / 2 - x,
      node.worldBox.y + node.worldBox.height / 2 - y,
    );
    if (next < distance) {
      nearest = node.nodeId;
      distance = next;
    }
  }
  return nearest;
};

const reducedMotion = (): boolean =>
  globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')
    .matches === true;

/**
 * The canvas, delegated.
 *
 * `evidence-canvas-interaction` still decides everything a modeler would call
 * the drawing: which Contexts exist, where a card sits, how a route turns. This
 * component only owns the viewport — pan, zoom, fit and the floating
 * furniture — which is the part React Flow has spent years making feel right on
 * a trackpad.
 *
 * The world coordinates are unchanged between the two, which is what makes the
 * delegation cheap: a node's position is the box the layout placed, and an edge
 * is the polyline the router returned.
 */
/** The business object a flow node draws, if it draws one at all. */
const entityOfFlowNode = (node: { data?: unknown }): EntityAST | null => {
  const data = node.data as { node?: { entity?: EntityAST } } | undefined;

  return data?.node?.entity ?? null;
};

/** The box a "zoom to selection" request should frame. */
const nodeBox = (layout: DomainGraphLayout, id: string) =>
  layout.nodeById.get(id)?.worldBox ??
  layout.contextGroupById.get(id)?.worldBox;
const selectedBox = (layout: DomainGraphLayout, selection: ModelSelection) => {
  const points =
    selection.kind === 'relationship'
      ? layout.edges.find((edge) => edge.relationshipId === selection.edgeId)
          ?.points
      : selectedNodeIdsOf(selection).flatMap((id) => {
          const box = nodeBox(layout, id);
          return box
            ? [
                { x: box.x, y: box.y },
                { x: box.x + box.width, y: box.y + box.height },
              ]
            : [];
        });
  if (!points?.length) return null;
  const x = Math.min(...points.map((p) => p.x)),
    y = Math.min(...points.map((p) => p.y));
  return {
    x,
    y,
    width: Math.max(1, ...points.map((p) => p.x - x)),
    height: Math.max(1, ...points.map((p) => p.y - y)),
  };
};

export const CanvasViewport = (props: CanvasViewportProps) => (
  <ReactFlowProvider>
    <TooltipProvider>
      <CanvasSurface {...props} />
    </TooltipProvider>
  </ReactFlowProvider>
);

const CanvasSurface = ({
  graph,
  projection,
  focusedContractId,
  onFoldContext,
  onQuickMutate,
  onDispatchIntent,
  onInspect,
  layout,
  document,
  viewMode,
  selection,
  flowHighlight = null,
  playback,
  activeFlowStep = null,
  previewFlowStep = null,
  onSelectFlowStep = noop,
  onPreviewFlowStep = noop,
  onClearFlow = noop,
  focusRequest = null,
  zoomCommand = null,
  hud,
  viewportMemory,
  overlay = null,
  diagnostics,
  onOpenIssues,
  scope = null,
  scopeGroups = layout.contextGroups,
  onScopeChange,
  onUserZoom,
  aiSession,
  onViewLedger,
  frameRequest,
  onFrameComplete,
  onSelectNode,
  onSelectEdge,
  onFocusArchitectureEdge,
  onClearSelection,
}: CanvasViewportProps) => {
  const { elasticity, evolution, suspended } = useArchitectureOverlay();
  const {
    fitBounds,
    setCenter,
    zoomIn,
    zoomOut,
    zoomTo,
    getZoom,
    getViewport,
    setViewport,
    viewportInitialized,
  } = useReactFlow<CanvasFlowNode, CanvasFlowEdge>();
  const viewport = useViewport();
  const { zoom } = viewport;
  const aiPanelId = useId();
  const anchored = aiSession?.kind === 'anchored' ? aiSession : null;
  const global = aiSession?.kind === 'global' ? aiSession : null;
  const globalThreadRef = useRef<HTMLElement>(null);
  const globalThreadOpen = !!global?.content;
  const globalFocusToken = global?.focusToken;
  useEffect(() => {
    if (!globalThreadOpen) return;
    const panel = globalThreadRef.current;
    if (!panel) return;
    (
      panel.querySelector<HTMLElement>('textarea:not([disabled])') ?? panel
    ).focus({ preventScroll: true });
  }, [globalThreadOpen, globalFocusToken]);
  const moveStartZoom = useRef(1);
  const stepZoom = useCallback(
    async (direction: 'in' | 'out', duration: number) => {
      const before = getZoom();
      await (direction === 'in' ? zoomIn({ duration }) : zoomOut({ duration }));
      const after = getZoom();
      if (after !== before) onUserZoom?.(after);
    },
    [getZoom, onUserZoom, zoomIn, zoomOut],
  );
  const viewportSized = useStore(
    (state) => state.width > 0 && state.height > 0,
  );
  const viewportWidth = useStore((state) => state.width);
  const viewportHeight = useStore((state) => state.height);
  const narrowToolbar = hud !== undefined && viewportWidth < 560;
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [grid, setGrid] = useState<CanvasGridStyle>('dots');
  // The radar is collapsed until asked for: a minimap over a 40-node board is
  // furniture, and furniture should not take the corner by default.
  const [minimapOpen, setMinimapOpen] = useState(false);

  const visibleGraph = projection?.graph ?? graph;
  const canvasRef = useRef<HTMLDivElement>(null);
  const foldTrigger = useRef<string | null>(null);
  const collapsedContexts = useMemo(
    () =>
      JSON.stringify(
        [
          ...new Set(
            Array.from(projection?.placeholders.values() ?? []).flatMap(
              (items) => items.map((item) => item.contextId),
            ),
          ),
        ].sort(),
      ),
    [projection],
  );
  const foldAtButton = useCallback(
    (id: string, collapsed: boolean) => {
      foldTrigger.current = id;
      onFoldContext?.(id, collapsed);
    },
    [onFoldContext],
  );
  useEffect(() => {
    const id = foldTrigger.current;
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const replacement = canvasRef.current?.querySelector<HTMLElement>(
        `button[data-context-toggle="${CSS.escape(id)}"]`,
      );
      replacement?.focus({ preventScroll: true });
      foldTrigger.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [collapsedContexts]);

  const unboundContextRoles = useMemo(
    () =>
      new Set(
        graph
          .entities()
          .filter(
            (role) =>
              role.category === 'role' &&
              role.kind === 'context' &&
              !graph
                .incoming(role.id)
                .some(
                  (edge) =>
                    edge.kind === 'plays_role' &&
                    isContractContext(graph.getEntity(edge.sourceRef)),
                ),
          )
          .map((role) => role.id),
      ),
    [graph],
  );
  const hiddenLabels = useMemo(
    () =>
      new Map(
        Array.from(projection?.edgeOrigins ?? [], ([id, origins]) => [
          id,
          origins.hiddenEntityRefs.map(
            (ref) => graph.getEntity(ref)?.label ?? ref,
          ),
        ]),
      ),
    [projection, graph],
  );

  const summaries = useMemo(
    () => summarizeCards(document, graph),
    [document, graph],
  );

  const primaryId = primaryNodeIdOf(selection);
  const focusNodeId = flowHighlight ? null : primaryId;
  const displayedStep = flowHighlight?.activeCallout
    ? activeFlowStep
    : (previewFlowStep ?? activeFlowStep);
  const highlight = useMemo<HighlightResult>(
    () =>
      flowHighlight
        ? emptyHighlight()
        : computeHighlight({
            graph: visibleGraph,
            layout,
            activeNodeId: focusNodeId,
          }),
    [flowHighlight, visibleGraph, layout, focusNodeId],
  );

  const { nodes, edges } = useMemo(
    () =>
      convertLayoutToReactFlow({
        layout,
        graph,
        hiddenLabels,
        selection,
        flowHighlight,
        activeFlowStep: displayedStep,
        focusNodeId,
        highlightedNodeIds: highlight.nodeIds,
        highlightedEdgeIds: highlight.edgeIds,
        highlightedContextIds: highlight.contextIds,
        dimmed: highlight.dimmed,
        scope,
        overlay,
        edgeOrigins: projection?.edgeOrigins,
        summaries,
        hoveredEdgeId,
        viewMode,
        ...(diagnostics === undefined ? {} : { diagnostics }),
      }),
    [
      layout,
      graph,
      hiddenLabels,
      selection,
      flowHighlight,
      displayedStep,
      focusNodeId,
      highlight,
      scope,
      overlay,
      projection?.edgeOrigins,
      summaries,
      hoveredEdgeId,
      viewMode,
      diagnostics,
    ],
  );
  const canvasEdges = useMemo(() => {
    if (elasticity === null) return edges;
    const additions = projectElasticityEdges(
      layout,
      elasticity,
      scope,
      hoveredEdgeId,
    );
    return additions.length ? [...edges, ...additions] : edges;
  }, [edges, elasticity, layout, scope, hoveredEdgeId]);

  const patchEdgeGuides = useMemo(() => {
    const guides = new Map<
      string,
      ReturnType<typeof edgeGuideBetween> & { change: OverlayChange }
    >();
    if (!overlay?.edgeMarks.size) return guides;
    const drawn = new Set(
      layout.edges.flatMap(({ relationshipId }) => [
        relationshipId,
        ...(projection?.edgeOrigins.get(relationshipId)?.relationshipIds ?? []),
      ]),
    );
    const removed = new Map(
      overlay.removedEdges.map((edge) => [edge.id, edge]),
    );
    const box = (id: string) =>
      layout.nodeById.get(id)?.worldBox ??
      layout.contextGroupById.get(id)?.worldBox;
    for (const [id, change] of overlay.edgeMarks) {
      if (drawn.has(id)) continue;
      const edge = removed.get(id) ?? graph.getRelationship(id);
      if (!edge) continue;
      const source = box(edge.sourceRef);
      const target = box(edge.targetRef);
      if (source && target)
        guides.set(id, { ...edgeGuideBetween(source, target), change });
    }
    return guides;
  }, [graph, layout, overlay, projection?.edgeOrigins]);

  const fitArea = useMemo(
    () => flowHighlight?.bounds ?? boundsOf(layout, scope),
    [flowHighlight, layout, scope],
  );
  const fitContentBounds = useCallback(
    (duration: number) => {
      if (!viewportSized) return;
      void fitBounds(fitArea, {
        padding: FIT_PADDING,
        duration,
      });
    },
    [fitBounds, fitArea, viewportSized],
  );
  const fitToContent = useCallback(
    () => fitContentBounds(reducedMotion() ? 0 : 180),
    [fitContentBounds],
  );

  // Refitting the view can move the inspected edge away from the pointer.
  const previousFit = useRef<{
    key: string;
    flowId: string | null;
    bounds: typeof fitArea;
    step: number | null;
    scopeId: string | null;
    collapsedContexts: string;
    layout: DomainGraphLayout;
    width: number;
    height: number;
  } | null>(null);
  useLayoutEffect(() => {
    if (!viewportInitialized || !viewportSized || layout.bounds.width === 0)
      return;
    const scopeId = scope?.contextId ?? null;
    const flowId = flowHighlight?.storyId ?? null;
    const key = JSON.stringify([scopeId, viewMode, flowId]);
    const previous = previousFit.current;
    previousFit.current = {
      key,
      flowId,
      bounds: fitArea,
      step: activeFlowStep,
      scopeId,
      layout,
      collapsedContexts,
      width: viewportWidth,
      height: viewportHeight,
    };
    if (
      (previous?.flowId ?? null) !== flowId ||
      (flowId && activeFlowStep === null && previous?.step != null) ||
      (previous && previous.collapsedContexts !== collapsedContexts)
    ) {
      setHoveredEdgeId(null);
      if (activeFlowStep !== null) return;
      if (previous) fitToContent();
      else fitContentBounds(0);
      return;
    }
    if (previous?.key === key) {
      // Resizable editor panes can report a narrow first measurement. Keep a
      // fitted board centered as the pane settles, preserving an intentional pan or zoom.
      if (
        previous.width !== viewportWidth ||
        previous.height !== viewportHeight
      ) {
        const fitted = getViewportForBounds(
          previous.bounds,
          previous.width,
          previous.height,
          MIN_ZOOM,
          MAX_ZOOM,
          FIT_PADDING,
        );
        const camera = getViewport();
        if (
          camera.x === fitted.x &&
          camera.y === fitted.y &&
          camera.zoom === fitted.zoom
        ) {
          fitContentBounds(0);
          return;
        }
      }
      if (previous.layout === layout) return;
      if (previous.layout.nodes.length === 0 && layout.nodes.length > 0) {
        fitToContent();
        return;
      }
      const inquiryId = anchored && primaryId;
      if (inquiryId) {
        const oldBox = previous.layout.nodeById.get(inquiryId)?.worldBox;
        const newBox = layout.nodeById.get(inquiryId)?.worldBox;
        if (
          oldBox !== undefined &&
          newBox !== undefined &&
          (oldBox.x !== newBox.x || oldBox.y !== newBox.y)
        ) {
          const camera = getViewport();
          void setViewport({
            x: camera.x + (oldBox.x - newBox.x) * camera.zoom,
            y: camera.y + (oldBox.y - newBox.y) * camera.zoom,
            zoom: camera.zoom,
          });
        }
      }
      return;
    }
    if (
      !previous &&
      viewportMemory?.current?.scopeId === scopeId &&
      (viewportMemory.current.collapsedContexts ?? '[]') === collapsedContexts
    ) {
      const memory = viewportMemory.current;
      const nodeId = primaryId ?? memory.nodeId;
      const remembered = nodeBox(layout, nodeId);
      if (remembered) {
        const offset = nodeId === memory.nodeId ? memory.offset : undefined;
        void setCenter(
          remembered.x + remembered.width / 2 + (offset?.x ?? 0),
          remembered.y + remembered.height / 2 + (offset?.y ?? 0),
          { zoom: memory.zoom, duration: 0 },
        );
        return;
      }
    }
    if (previous && previous.scopeId === scopeId) {
      const viewport = getViewport();
      const center = {
        x: (viewportWidth / 2 - viewport.x) / viewport.zoom,
        y: (viewportHeight / 2 - viewport.y) / viewport.zoom,
      };
      const nearest = nearestNodeId(previous.layout, center.x, center.y);
      const anchorId = primaryId ?? nearest;
      const anchor = anchorId ? nodeBox(layout, anchorId) : null;
      if (anchor) {
        void setCenter(
          anchor.x + anchor.width / 2,
          anchor.y + anchor.height / 2,
          { zoom: viewport.zoom, duration: reducedMotion() ? 0 : 180 },
        );
        return;
      }
    }
    // On startup, frame the model immediately instead of animating from 100%.
    if (previous === null) fitContentBounds(0);
    else fitToContent();
    setHoveredEdgeId(null);
  }, [
    fitContentBounds,
    activeFlowStep,
    flowHighlight,
    fitArea,
    collapsedContexts,
    fitToContent,
    layout,
    scope,
    viewMode,
    viewportInitialized,
    viewportSized,
    getViewport,
    setCenter,
    primaryId,
    anchored !== null,
    setViewport,
    viewportWidth,
    viewportHeight,
    viewportMemory,
  ]);

  const stepTarget =
    activeFlowStep !== null &&
    flowHighlight?.orderedSteps[activeFlowStep - 1]?.nodeId;
  const stepBox = stepTarget
    ? layout.nodeById.get(stepTarget)?.worldBox
    : undefined;
  const {
    placement,
    scale,
    width: calloutWidth,
    setHeight: setCalloutHeight,
    toolbarRef,
  } = useStoryCalloutPlacement({
    flow: flowHighlight,
    layout,
    viewport: { ...viewport, width: viewportWidth, height: viewportHeight },
    placeholders: projection?.placeholders,
  });
  const callout = flowHighlight?.activeCallout;
  const calloutElement = callout && (
    <StoryCalloutOverlay
      callout={callout}
      placement={placement}
      scale={scale}
      width={calloutWidth}
      onHeightChange={setCalloutHeight}
      onExploreStep={playback?.onExploreStep}
      onSelectFork={playback?.onSelectFork}
      onExpandContext={onFoldContext && ((id) => foldAtButton(id, false))}
    />
  );
  const isPlaying = playback?.isPlaying ?? false;
  const cameraMode = playback?.cameraMode ?? 'auto';
  const flowId = flowHighlight?.storyId;
  const wasPlaying = useRef(false);
  // Read live geometry once per committed step/start/resume. A camera animation also
  // updates the placement, but must never schedule another camera animation itself.
  const followStep = useEffectEvent((isPlaybackStart: boolean) => {
    if (!stepBox || !viewportInitialized || !viewportSized) {
      playback?.onPacingBonus(0);
      return;
    }
    const actor =
      activeFlowStep !== null &&
      flowHighlight?.stepParticipants.get(activeFlowStep)?.actorNodeId;
    const decision = computeCameraFollow({
      mode: cameraMode,
      workObjectBox: stepBox,
      calloutBox: placement.rect,
      actorBox: actor ? (layout.nodeById.get(actor)?.worldBox ?? null) : null,
      viewport: {
        ...getViewport(),
        width: viewportWidth,
        height: viewportHeight,
      },
      speed: playback?.speed ?? 1,
      isPlaybackStart,
      reducedMotion: reducedMotion(),
    });
    playback?.onPacingBonus(decision.pacingBonusMs);
    if (decision.center && decision.zoom) {
      // The safe area begins at 140px and ends 72px above the bottom.
      // setCenter targets the whole pane, so offset by half that difference.
      void setCenter(
        decision.center.x,
        decision.center.y - 34 / decision.zoom,
        { zoom: decision.zoom, duration: decision.duration },
      );
    }
  });
  useEffect(() => {
    const starting = isPlaying && !wasPlaying.current;
    const stopping = !isPlaying && wasPlaying.current;
    wasPlaying.current = isPlaying;
    if (!stopping) followStep(starting);
  }, [
    flowId,
    activeFlowStep,
    stepBox,
    isPlaying,
    cameraMode,
    viewportInitialized,
    viewportSized,
    viewportWidth,
    viewportHeight,
  ]);

  const resettingZoom = useRef(false);
  const rememberViewport = useEffectEvent(() => {
    if (!viewportMemory || !viewportInitialized || !viewportSized) return;
    const viewport = getViewport();
    const x = (viewportWidth / 2 - viewport.x) / viewport.zoom;
    const y = (viewportHeight / 2 - viewport.y) / viewport.zoom;
    const nodeId = primaryId ?? nearestNodeId(layout, x, y);
    if (!nodeId) return;
    const box = nodeBox(layout, nodeId);
    viewportMemory.current = {
      nodeId,
      zoom: resettingZoom.current ? 1 : viewport.zoom,
      scopeId: scope?.contextId ?? null,
      collapsedContexts,
      offset: box
        ? { x: x - (box.x + box.width / 2), y: y - (box.y + box.height / 2) }
        : undefined,
    };
  });
  // A surface can unmount before React Flow's debounced move-end notification.
  useLayoutEffect(() => () => rememberViewport(), []);
  const resetZoom = useCallback(
    (duration: number) => {
      resettingZoom.current = true;
      void zoomTo(1, { duration }).finally(() => {
        resettingZoom.current = false;
      });
    },
    [zoomTo],
  );

  const lastZoomToken = useRef<number | null>(null);
  useEffect(() => {
    if (zoomCommand === null || lastZoomToken.current === zoomCommand.token) {
      return;
    }
    lastZoomToken.current = zoomCommand.token;
    const duration = reducedMotion() ? 0 : 140;

    if (zoomCommand.direction === 'fit') {
      fitToContent();
      return;
    }

    if (zoomCommand.direction === 'reset') {
      resetZoom(duration);
      return;
    }

    if (zoomCommand.direction === 'selection') {
      const box = selectedBox(layout, selection);
      if (box === null) return;
      void fitBounds(box, {
        padding: 0.9,
        duration: reducedMotion() ? 0 : 250,
      });
      return;
    }

    void stepZoom(zoomCommand.direction, duration);
  }, [
    zoomCommand,
    fitToContent,
    fitBounds,
    layout,
    selection,
    stepZoom,
    resetZoom,
  ]);

  const lastFocusToken = useRef<number | null>(null);
  useEffect(() => {
    if (
      !viewportInitialized ||
      !viewportSized ||
      focusRequest === null ||
      lastFocusToken.current === focusRequest.token
    ) {
      return;
    }

    const node = layout.nodeById.get(focusRequest.nodeId);
    const group = layout.contextGroupById.get(focusRequest.nodeId);
    const edge = layout.edgeById.get(focusRequest.nodeId);
    const box = node?.worldBox ?? group?.worldBox;
    const point = box
      ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      : edge
        ? longestSegmentMidpoint(edge.points)
        : patchEdgeGuides.get(focusRequest.nodeId)?.point;

    if (point === undefined) return;
    if (edge !== undefined) setHoveredEdgeId(edge.relationshipId);

    lastFocusToken.current = focusRequest.token;
    void setCenter(point.x, point.y, {
      zoom: getZoom(),
      duration: reducedMotion() ? 0 : 250,
    });
  }, [
    focusRequest,
    layout,
    patchEdgeGuides,
    setCenter,
    getZoom,
    viewportInitialized,
    viewportSized,
  ]);

  useEffect(() => {
    if (!frameRequest?.length || !viewportInitialized || !viewportSized) return;
    const boxes = frameRequest.map((id) => layout.nodeById.get(id)?.worldBox);
    if (boxes.some((box) => box === undefined)) return;
    const nodes = boxes.filter((box) => box !== undefined);
    const x = Math.min(...nodes.map((box) => box.x));
    const y = Math.min(...nodes.map((box) => box.y));
    void fitBounds(
      {
        x,
        y,
        width: Math.max(...nodes.map((box) => box.x + box.width)) - x,
        height: Math.max(...nodes.map((box) => box.y + box.height)) - y,
      },
      { padding: 0.22, duration: reducedMotion() ? 0 : 250 },
    );
    onFrameComplete?.();
  }, [
    fitBounds,
    frameRequest,
    layout,
    onFrameComplete,
    viewportInitialized,
    viewportSized,
  ]);

  const interaction = useMemo<CanvasInteraction>(
    () => ({
      viewMode,
      flowActive: !!flowHighlight,
      isPlaying,
      onSelectFork: playback?.onSelectFork,
      activeFlowStep,
      onSelectFlowStep,
      onPreviewFlowStep,
      onHoverEdge: flowHighlight ? noop : setHoveredEdgeId,
      graph,
      placeholders: projection?.placeholders,
      edgeOrigins: projection?.edgeOrigins,
      unboundContextRoles,
      focusedContractId,
      onFoldContext: onFoldContext && foldAtButton,
      onQuickMutate,
      onInspect,
      onSelectNode,
      onSelectEdge,
    }),
    [
      graph,
      isPlaying,
      playback?.onSelectFork,
      onSelectNode,
      onSelectEdge,
      flowHighlight,
      activeFlowStep,
      onSelectFlowStep,
      onPreviewFlowStep,
      viewMode,
      projection,
      unboundContextRoles,
      focusedContractId,
      onFoldContext,
      foldAtButton,
      onQuickMutate,
      onInspect,
    ],
  );

  const changeRings = useMemo(
    () =>
      overlay === null
        ? []
        : [...overlay.marks.entries()].flatMap(([nodeId, change]) => {
            const item =
              layout.nodeById.get(nodeId) ??
              layout.contextGroupById.get(nodeId);
            return item === undefined ? [] : [{ nodeId, change, item }];
          }),
    [layout.nodeById, layout.contextGroupById, overlay],
  );

  let aiBox: Rect | undefined;
  if (anchored?.focus.kind === 'entities') {
    const anchorId = primaryId ?? anchored.focus.nodeIds[0];
    aiBox = nodeBox(layout, anchorId);
  } else if (anchored?.focus.kind === 'relationship') {
    const edge = layout.edgeById.get(anchored.focus.edgeId);
    const point = edge
      ? longestSegmentMidpoint(edge.points)
      : patchEdgeGuides.get(anchored.focus.edgeId)?.point;
    if (point) aiBox = { x: point.x, y: point.y, width: 0, height: 0 };
  }
  const clampX = (x: number) => Math.max(12, Math.min(viewportWidth - 12, x));
  const clampY = (y: number) => Math.max(12, Math.min(viewportHeight - 12, y));
  const aiLeft = aiBox
    ? clampX(viewport.x + aiBox.x * zoom)
    : viewportWidth / 2;
  const aiTop = aiBox
    ? clampY(viewport.y + aiBox.y * zoom)
    : viewportHeight / 2;
  const aiAnchor = {
    left: aiLeft,
    top: aiTop,
    width: aiBox
      ? Math.max(
          1,
          clampX(viewport.x + (aiBox.x + aiBox.width) * zoom) - aiLeft,
        )
      : 1,
    height: aiBox
      ? Math.max(
          1,
          clampY(viewport.y + (aiBox.y + aiBox.height) * zoom) - aiTop,
        )
      : 1,
  };

  return (
    <div
      ref={canvasRef}
      className="relative h-full w-full min-h-0 min-w-0 flex-1 overflow-hidden bg-background"
      data-region="canvas-viewport"
      data-canvas-mode={viewMode}
      data-architecture-mode={
        elasticity ? 'elasticity' : evolution ? 'evolution' : 'none'
      }
      data-architecture-suspended={suspended || undefined}
      data-flow-id={flowHighlight?.storyId}
      style={
        flowHighlight
          ? ({ '--flow-inverse-zoom': 1 / zoom } as CSSProperties)
          : undefined
      }
    >
      <CanvasInteractionProvider value={interaction}>
        <ReactFlow<CanvasFlowNode, CanvasFlowEdge>
          nodes={nodes}
          edges={canvasEdges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesFocusable={false}
          deleteKeyCode={null}
          zIndexMode="manual"
          elementsSelectable={false}
          selectionKeyCode={null}
          multiSelectionKeyCode={null}
          panOnDrag={PAN_MOUSE_BUTTONS}
          panOnScroll
          zoomOnScroll={false}
          zoomOnPinch
          zoomOnDoubleClick={false}
          preventScrolling
          onMoveStart={(event, viewport) => {
            if (event !== null && isPlaying)
              playback?.onCameraModeChange('manual');
            moveStartZoom.current = viewport.zoom;
          }}
          onMoveEnd={(event, viewport) => {
            if (
              event &&
              Math.abs(viewport.zoom - moveStartZoom.current) > 0.001
            )
              onUserZoom?.(viewport.zoom);
          }}
          onPaneClick={onClearSelection}
          onNodeClick={(_, node) => {
            // Clicking empty context paper clears selection just like the pane.
            if (node.type === 'contextGroup') onClearSelection();
          }}
          aria-label="履约模型画布"
        >
          {grid === 'none' ? null : (
            <Background
              variant={
                grid === 'lines'
                  ? BackgroundVariant.Lines
                  : BackgroundVariant.Dots
              }
              gap={grid === 'lines' ? 96 : 18}
              size={1}
              color="var(--color-border-strong)"
            />
          )}

          <ViewportPortal>
            <div
              data-region="canvas-stage"
              className="pointer-events-none absolute"
              style={{
                left: layout.bounds.x,
                top: layout.bounds.y,
                width: Math.max(1, layout.bounds.width),
                height: Math.max(1, layout.bounds.height),
              }}
            />
          </ViewportPortal>

          {calloutElement && placement.rect && (
            <ViewportPortal>{calloutElement}</ViewportPortal>
          )}

          {/* Review guides and diagnostics share the canvas coordinate system. */}
          <ViewportPortal>
            <div
              className="absolute"
              style={{ zIndex: 6, left: 0, top: 0, pointerEvents: 'none' }}
            >
              {diagnostics !== undefined && onOpenIssues !== undefined ? (
                <DiagnosticMarkers
                  index={diagnostics}
                  layout={layout}
                  scope={scope}
                  onOpen={onOpenIssues}
                />
              ) : null}
              {patchEdgeGuides.size > 0 && (
                <svg
                  aria-hidden="true"
                  className="absolute left-0 top-0 size-px overflow-visible"
                >
                  {[...patchEdgeGuides].map(([id, { change, path }]) => (
                    <EdgeChangeHalo
                      key={id}
                      id={id}
                      change={change}
                      path={path}
                      guide
                    />
                  ))}
                </svg>
              )}
              {changeRings.map(({ nodeId, change, item }) => (
                <ChangeRing
                  key={`mark-${nodeId}`}
                  id={nodeId}
                  label={item.entity.label}
                  box={item.worldBox}
                  change={change}
                />
              ))}
            </div>
          </ViewportPortal>

          {/*
            The radar: a reader who has zoomed into one Context still needs to
            know where that Context sits in the model. Colours match the cards,
            so the thumbnail is readable without a second legend.
          */}
          {minimapOpen ? (
            <MiniMap
              pannable
              zoomable
              position="top-right"
              ariaLabel="画布雷达"
              style={{ width: 176, height: 120, marginTop: 30 }}
              nodeColor={(node) => {
                const entity = entityOfFlowNode(node);

                return entity === null
                  ? 'var(--color-border-strong)'
                  : entityColor(entity);
              }}
              nodeStrokeWidth={2}
              maskColor="color-mix(in srgb, var(--color-background) 72%, transparent)"
            />
          ) : null}
        </ReactFlow>
      </CanvasInteractionProvider>

      {selection.kind !== 'none' &&
        !flowHighlight &&
        !overlay &&
        global?.focusToken === undefined && (
          <CanvasIntentBar
            graph={graph}
            selection={selection}
            onQuickMutate={onQuickMutate}
            onDispatchIntent={onDispatchIntent}
            onViewLedger={onViewLedger}
            aiOpen={anchored !== null}
            panelId={aiPanelId}
            onCloseAi={anchored?.onClose}
          />
        )}
      {anchored && (
        <CanvasAiAnchor
          id={aiPanelId}
          label={canvasSelectionLabel(graph, anchored.focus)}
          anchor={aiAnchor}
          onClose={anchored.onClose}
        >
          {anchored.content}
        </CanvasAiAnchor>
      )}
      {flowHighlight && (
        <FlowActiveBanner
          playback={playback}
          toolbarRef={toolbarRef}
          dockedCallout={
            placement.side === 'docked' ? calloutElement : undefined
          }
          flow={flowHighlight}
          activeStep={activeFlowStep}
          previewStep={previewFlowStep}
          onSelectStep={onSelectFlowStep}
          onClear={onClearFlow}
          shortcuts={global?.focusToken === undefined && !anchored && !overlay}
        />
      )}

      {onScopeChange ? (
        <ScopeFilterControl
          contextGroups={scopeGroups}
          selectedScope={scope?.contextId ?? null}
          onScopeChange={onScopeChange}
        />
      ) : null}

      <BusinessLegend
        viewMode={viewMode}
        onFocusEdge={onFocusArchitectureEdge}
      />

      {global?.content ? (
        <section
          ref={globalThreadRef}
          tabIndex={-1}
          aria-label="画布 AI 对话"
          data-canvas-ai="global"
          data-canvas-control=""
          data-evidence-capture-hide=""
          className="absolute inset-x-3 top-2 z-40 mx-auto flex h-[min(25rem,calc(100%-1rem))] max-w-md flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-hud"
        >
          <div className="flex justify-end border-b border-border px-2 py-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={global.onClose}
            >
              关闭
            </Button>
          </div>
          {global.content}
        </section>
      ) : global ? (
        <CanvasStormingBar {...global} />
      ) : null}

      {/* The radar is a pill until it is asked for. */}
      <button
        type="button"
        data-canvas-control=""
        data-evidence-capture-hide=""
        aria-label={minimapOpen ? '收起画布雷达' : '展开画布雷达'}
        aria-pressed={minimapOpen}
        onClick={() => setMinimapOpen((current) => !current)}
        className="absolute right-4 z-30 flex items-center gap-1 rounded-full border border-border bg-surface/95 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm transition-colors hover:text-foreground"
        style={{ top: narrowToolbar ? 56 : 8 }}
      >
        <Radar aria-hidden="true" className="size-3" />
        雷达
      </button>

      {hud === undefined ? null : (
        <div
          data-canvas-control=""
          data-evidence-capture-hide=""
          className="pointer-events-none absolute inset-x-5 top-4 z-30 flex items-start"
        >
          {hud({
            zoom,
            zoomIn: () => void stepZoom('in', reducedMotion() ? 0 : 120),
            zoomOut: () => void stepZoom('out', reducedMotion() ? 0 : 120),
            resetZoom: () => resetZoom(reducedMotion() ? 0 : 120),
            fitToContent,
            grid,
            onGridChange: setGrid,
            minimapOpen,
            onToggleMinimap: () => setMinimapOpen((current) => !current),
          })}
        </div>
      )}
    </div>
  );
};
