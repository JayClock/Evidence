import { ReadingStepNeighbors } from './ReadingStepNeighbors';
import {
  buildReadingStepLayout,
  fitReadingStepOverview,
} from './state/readingStepLayout';
import { storyStepScope } from './state/storyStepScope';
// The engine ships its structural styles beside its JavaScript; the layer must
// travel with the component, not with the app that happens to host it.
import '@xyflow/react/dist/style.css';

import { Button, TooltipProvider, cn } from '@evidence/desktop-ui-kit';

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
  type EdgeTypes,
  type Viewport,
} from '@xyflow/react';

import {
  boundsOfRects,
  computeCameraFollow,
  computeHighlight,
  computeReadingViewport,
  emptyHighlight,
  MIN_READING_ZOOM,
  type CanvasContext,
  type FlowHighlightResult,
  type CanvasViewMode,
  type CollapsedContextProjection,
  type ContextScope,
  type DomainGraphLayout,
  type HighlightResult,
} from '@evidence/canvas-interaction';
import {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  type ModelSelection,
} from '@evidence/model-session/view';
import type {
  DomainGraph,
  DiagnosticIndex,
  SensorIssue,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';

import {
  CanvasInteractionProvider,
  type CanvasInteraction,
} from './CanvasInteractionContext';
import { CanvasScopeLegendPill } from './CanvasScopeLegendPill';
import {
  CanvasChainPresentationProvider,
  useCanvasChainPresentation,
  type CanvasChainPresentation,
} from './CanvasChainPresentation';
import { longestSegmentMidpoint } from './edgeLabels';
import { getNodeStrategy, NODE_TYPES } from './nodes';
import { NodeXRayPopover } from './nodes/shared/NodeXRayPopover';
import { FulfillmentEdge } from './FulfillmentEdge';
import {
  FlowActiveBanner,
  type FlowPlaybackControls,
} from './FlowActiveBanner';
import { summarizeCards } from './cardSummary';
import { ChangeRing, EdgeChangeHalo, edgeGuideBetween } from './canvasOverlay';
import { DiagnosticMarkers } from './DiagnosticMarkers';
import type {
  ModelOverlay,
  OverlayChange,
} from '@evidence/desktop-contracts/canvas';
import {
  boundsOf,
  convertLayoutToReactFlow,
  projectLiveChainEdges,
  type CanvasFlowEdge,
  type CanvasFlowNode,
  type ConvertLayoutInput,
} from './useReactFlowAdapter';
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

interface CanvasViewportProps {
  chain?: CanvasChainPresentation;
  /** App-owned transient camera, retained when a table/split remounts the canvas. */
  viewportMemory?: CanvasViewportMemory;
  graph: DomainGraph;
  onQuickMutate?: CanvasInteraction['onQuickMutate'];
  routeLabels?: CanvasInteraction['routeLabels'];
  projection?: CollapsedContextProjection;
  focusedContractId?: string;
  domainFocus?: ReactNode;
  onOpenDomain?: (id: string) => void;
  onViewConcept?: CanvasInteraction['onViewConcept'];
  onFoldContext?: (id: string, collapsed: boolean) => void;
  layout: DomainGraphLayout;
  document: DomainModelDocument;
  viewMode: CanvasViewMode;
  selection: ModelSelection;
  flowHighlight?: FlowHighlightResult | null;
  playback?: FlowPlaybackControls;
  /** A clipped, mounted canvas defers step following until shown. */
  visible?: boolean;
  activeFlowStep?: number | null;
  previewFlowStep?: number | null;
  onSelectFlowStep?: (sequence: number | null) => void;
  onPreviewFlowStep?: (sequence: number | null) => void;
  onClearFlow?: () => void;
  onEscapeFlow?: () => void;
  /** Incremented by navigation to reveal a canvas object or group. */
  focusRequest: CanvasFocusRequest | null;
  /**
   * Keyboard view commands, one token per key press.
   *
   * `fit` and `reset` travel the same channel as `in`/`out` because the viewport
   * owns the zoom that the chord is about: the app presses one key and the
   * canvas decides what "100%" or "fit" means for the current stage size.
   */
  zoomCommand: { direction: ZoomDirection; token: number } | null;
  /** Supplies viewport controls to the workspace's floating toolbar. */
  hud?: (controls: CanvasHudControls) => ReactNode;
  /** Rings the objects a pending agent patch touches. */
  overlay?: ModelOverlay | null;
  diagnostics?: DiagnosticIndex;
  onOpenIssues?: (issues: readonly SensorIssue[]) => void;
  scope?: ContextScope | null;
  selectedScope?: string | null;
  scopeGroups?: readonly CanvasContext[];
  suspendFlowShortcuts?: boolean;
  companionFlowControls?: boolean;
  selectStoryOnActivate?: boolean;
  storyRange?: 'step' | 'story';
  storySummaries?: ConvertLayoutInput['storySummaries'];
  storyScenes?: ConvertLayoutInput['storyScenes'];
  receiptEvidencePath?: ConvertLayoutInput['activeStoryPath'];
  traceHop?: ConvertLayoutInput['traceHop'];
  readingRouteLabel?: string;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  /** One camera target per completed agent turn, independent of selection. */
  frameRequest?: {
    turnId: string;
    nodeIds: readonly string[];
    initial: boolean;
    skip?: boolean;
  };
  onScopeChange?: (contextId: string | null) => void;
  onSelectNode: CanvasInteraction['onSelectNode'];
  onSelectEdge: CanvasInteraction['onSelectEdge'];
  /** Reveal an authored edge before centering it, including folded contexts. */
  onClearSelection: () => void;
}

export type CanvasFocusRequest = {
  token: number;
  /** Centre within the unobscured canvas when the dock is open. */
  aboveAiDock?: boolean;
  focusElement?: boolean;
} & ({ nodeId: string } | { nodeIds: readonly string[] });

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
      <CanvasChainPresentationProvider graph={props.graph} chain={props.chain}>
        <CanvasSurface {...props} />
      </CanvasChainPresentationProvider>
    </TooltipProvider>
  </ReactFlowProvider>
);

const CanvasSurface = ({
  graph,
  projection,
  focusedContractId,
  onFoldContext,
  onOpenDomain,
  onViewConcept,
  domainFocus,
  onQuickMutate,
  routeLabels,
  onDispatchIntent,
  layout: modelLayout,
  document,
  viewMode,
  selection,
  flowHighlight = null,
  playback,
  visible = true,
  activeFlowStep = null,
  previewFlowStep = null,
  onSelectFlowStep = noop,
  onPreviewFlowStep = noop,
  onClearFlow = noop,
  onEscapeFlow,
  focusRequest = null,
  zoomCommand = null,
  hud,
  viewportMemory,
  overlay = null,
  diagnostics,
  onOpenIssues,
  scope: contextScope = null,
  selectedScope = null,
  scopeGroups = modelLayout.contextGroups,
  onScopeChange,
  suspendFlowShortcuts = false,
  companionFlowControls = false,
  selectStoryOnActivate = companionFlowControls,
  storyRange = 'story',
  storySummaries,
  storyScenes,
  receiptEvidencePath,
  traceHop,
  readingRouteLabel,
  frameRequest,
  onSelectNode,
  onSelectEdge,
  onClearSelection,
}: CanvasViewportProps) => {
  const activeStoryPath = useMemo(
    () =>
      companionFlowControls || storyRange === 'step'
        ? storyStepScope(modelLayout, flowHighlight, activeFlowStep)
        : null,
    [
      companionFlowControls,
      storyRange,
      modelLayout,
      flowHighlight,
      activeFlowStep,
    ],
  );
  const stepScope = storyRange === 'step' ? activeStoryPath : null;
  const focusedReceiptPath =
    companionFlowControls && flowHighlight && storyRange === 'story'
      ? receiptEvidencePath
      : null;
  const sourceHop =
    traceHop && focusedReceiptPath?.nodeIds.has(traceHop.entityId)
      ? traceHop
      : undefined;
  const [detailFlowId, setDetailFlowId] = useState<string>();
  const readingStep = useMemo(
    () =>
      companionFlowControls &&
      flowHighlight &&
      flowHighlight.source !== 'structural' &&
      stepScope &&
      activeFlowStep !== null
        ? buildReadingStepLayout(
            graph,
            modelLayout,
            flowHighlight,
            activeFlowStep,
            stepScope,
          )
        : null,
    [
      companionFlowControls,
      graph,
      modelLayout,
      flowHighlight,
      activeFlowStep,
      stepScope,
    ],
  );
  const reading =
    detailFlowId && detailFlowId === flowHighlight?.storyId
      ? null
      : readingStep;
  const layout = reading?.layout ?? modelLayout;
  const scope = reading ? null : (stepScope ?? contextScope);
  const cameraMode = playback?.cameraMode ?? 'auto';
  const hasCompanionStep =
    companionFlowControls && flowHighlight !== null && activeFlowStep !== null;
  const followCompanionStep = hasCompanionStep && cameraMode === 'auto';
  const companionFrameRequest = followCompanionStep ? frameRequest : undefined;
  const canvasVisible = visible && !domainFocus;
  const previousCameraMode = useRef(cameraMode);
  const takeOverCamera = useCallback(() => {
    // Direct zoom commands and gestures already replace the current transition.
    if (companionFlowControls) {
      previousCameraMode.current = 'manual';
      playback?.onCameraModeChange('manual');
    }
  }, [companionFlowControls, playback?.onCameraModeChange]);
  const { overlay: chainOverlay } = useCanvasChainPresentation();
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
  const zoom = useStore((state) => state.transform[2]);
  const paperId = useId();
  const stepZoom = useCallback(
    (direction: 'in' | 'out', duration: number) =>
      direction === 'in' ? zoomIn({ duration }) : zoomOut({ duration }),
    [zoomIn, zoomOut],
  );
  const viewportSized = useStore(
    (state) => state.width > 0 && state.height > 0,
  );
  const viewportWidth = useStore((state) => state.width);
  const viewportHeight = useStore((state) => state.height);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [grid, setGrid] = useState<CanvasGridStyle>('dots');
  // The radar is collapsed until asked for: a minimap over a 40-node board is
  // furniture, and furniture should not take the corner by default.
  const [minimapOpen, setMinimapOpen] = useState(false);

  const visibleGraph = projection?.graph ?? graph;
  const canvasRef = useRef<HTMLDivElement>(null);
  const getVisibleHeight = useCallback(() => {
    const canvas = canvasRef.current;
    const dock = canvas?.querySelector<HTMLElement>(
      '[data-canvas-ai="dock"]:not([hidden], [inert], [hidden] *, [inert] *)',
    );
    if (!canvas || !dock) return viewportHeight;
    const dockTop =
      dock.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
    return dockTop > 0 ? Math.min(dockTop, viewportHeight) : viewportHeight;
  }, [viewportHeight]);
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
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const previewNode = (id: string | null) => {
    window.clearTimeout(hoverTimer.current);
    setHoveredNodeId(null);
    if (id !== null) {
      hoverTimer.current = window.setTimeout(() => setHoveredNodeId(id), 160);
    }
  };
  const xrayEnabled = viewMode === 'standard' && !flowHighlight;
  useEffect(() => () => window.clearTimeout(hoverTimer.current), [xrayEnabled]);
  const xrayTarget = (id: string | null) => {
    if (!xrayEnabled || id === null) return null;
    if (scope && !scope.nodeIds.has(id) && !scope.contextIds.has(id))
      return null;
    const placed = layout.nodeById.get(id) ?? layout.contextGroupById.get(id);
    const summary = summaries.get(id);
    // Folded representatives do not have an authored schema.
    return placed && summary
      ? {
          entity: placed.entity,
          box: placed.worldBox,
          summary,
          selected: id === primaryId,
        }
      : null;
  };
  const xray = xrayTarget(hoveredNodeId) ?? xrayTarget(primaryId);
  const focusNodeId = flowHighlight ? null : primaryId;
  const displayedStep = activeFlowStep ?? previewFlowStep;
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
        activeStoryPath:
          companionFlowControls && !reading
            ? (focusedReceiptPath ?? activeStoryPath)
            : null,
        storySummaries,
        storyScenes,
        traceHop: sourceHop,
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
        ...(diagnostics === undefined ? {} : { diagnostics }),
      }),
    [
      layout,
      graph,
      hiddenLabels,
      selection,
      flowHighlight,
      displayedStep,
      companionFlowControls,
      reading,
      activeStoryPath,
      focusedReceiptPath,
      storySummaries,
      storyScenes,
      sourceHop,
      focusNodeId,
      highlight,
      scope,
      overlay,
      projection?.edgeOrigins,
      summaries,
      hoveredEdgeId,
      diagnostics,
    ],
  );
  const canvasEdges = useMemo(() => {
    return chainOverlay
      ? [...edges, ...projectLiveChainEdges(layout, chainOverlay, scope)]
      : edges;
  }, [edges, chainOverlay, layout, scope]);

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
    () =>
      reading?.layout.bounds ??
      stepScope?.bounds ??
      contextScope?.bounds ??
      flowHighlight?.bounds ??
      boundsOf(layout, null),
    [reading, stepScope, contextScope, flowHighlight, layout],
  );
  const readingFit = useMemo(
    () =>
      reading
        ? fitReadingStepOverview(
            reading,
            viewportWidth,
            viewportHeight,
            MIN_ZOOM,
          )
        : null,
    [reading, viewportWidth, viewportHeight],
  );
  const fitContentBounds = useCallback(
    (duration: number) => {
      if (!canvasVisible || !viewportSized) return;
      if (readingFit) {
        void setViewport(readingFit, { duration });
        return;
      }
      void fitBounds(fitArea, {
        padding: FIT_PADDING,
        duration,
      });
    },
    [fitBounds, fitArea, canvasVisible, viewportSized, readingFit, setViewport],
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
    collapsedContexts: string;
    layout: DomainGraphLayout;
    width: number;
    height: number;
    board: string;
  } | null>(null);
  const board = reading ? 'reading' : stepScope ? 'detail' : 'model';
  const boardViews = useRef(new Map<string, Viewport>());
  const framedTurn = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    // A toolbar pause has no pointer gesture to interrupt React Flow's transition.
    if (
      previousCameraMode.current === 'auto' &&
      cameraMode === 'manual' &&
      viewportInitialized
    )
      void setViewport(getViewport());
    previousCameraMode.current = cameraMode;
  }, [cameraMode, getViewport, setViewport, viewportInitialized]);
  useLayoutEffect(() => {
    if (
      !canvasVisible ||
      !viewportInitialized ||
      !viewportSized ||
      layout.bounds.width === 0
    )
      return;
    const scopeId = contextScope?.contextId ?? null;
    const flowId = flowHighlight?.storyId ?? null;
    const key = JSON.stringify([scopeId, flowId]);
    const previous = previousFit.current;
    previousFit.current = {
      key,
      flowId,
      bounds: fitArea,
      step: activeFlowStep,
      layout,
      collapsedContexts,
      width: viewportWidth,
      height: viewportHeight,
      board,
    };
    if (companionFlowControls) {
      if (previous) {
        if (previous.key !== key) {
          boardViews.current.delete('reading');
          boardViews.current.delete('detail');
        }
        if (previous.board !== board) {
          if (previous.key === key || previous.board === 'model')
            boardViews.current.set(previous.board, getViewport());
          if (followCompanionStep) return;
          const saved = boardViews.current.get(board);
          if (saved && (cameraMode === 'manual' || board === 'model')) {
            void setViewport(saved);
            return;
          }
          fitContentBounds(0);
          return;
        }
        if (cameraMode === 'manual' || followCompanionStep) return;
        if (
          (activeFlowStep === null &&
            (previous.key !== key || previous.step !== null)) ||
          (previous.layout.nodes.length === 0 && layout.nodes.length > 0)
        ) {
          fitContentBounds(0);
          return;
        }
        if (board !== 'model' || previous.key !== key) return;
      }
      if (followCompanionStep) return;
      // The mounted companion keeps its transform across collapse and lens changes.
    }
    if (
      !companionFlowControls &&
      ((previous?.flowId ?? null) !== flowId ||
        (flowId && activeFlowStep === null && previous?.step != null) ||
        (previous && previous.collapsedContexts !== collapsedContexts))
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
    contextScope,
    board,
    followCompanionStep,
    setViewport,
    canvasVisible,
    companionFlowControls,
    cameraMode,
    viewportInitialized,
    viewportSized,
    getViewport,
    setCenter,
    primaryId,
    viewportWidth,
    viewportHeight,
    viewportMemory,
  ]);

  const stepTarget =
    sourceHop?.entityId ??
    (activeFlowStep !== null &&
      flowHighlight?.orderedSteps.find(
        ({ sequence }) => sequence === activeFlowStep,
      )?.nodeId);
  const stepBox = stepTarget
    ? layout.nodeById.get(stepTarget)?.worldBox
    : undefined;
  const flowId = flowHighlight?.storyId;
  // A visibility change alone isn't a camera command. Coalesce hidden changes
  // and use the latest geometry, not React Flow's pre-resize measurement.
  const pendingFollow = useRef(false);
  const lastFollowTarget = useRef<{
    key: string;
    layout: DomainGraphLayout;
    placed: boolean;
    width: number;
    height: number;
  }>(null);
  const followTarget = JSON.stringify([
    flowId,
    activeFlowStep,
    sourceHop?.entityId,
    cameraMode,
    board,
  ]);
  const followStep = useEffectEvent(() => {
    if (!canvasVisible || !viewportInitialized || !viewportSized) return;
    const canvas = canvasRef.current;
    if (
      canvas &&
      (canvas.offsetWidth !== viewportWidth ||
        canvas.offsetHeight !== viewportHeight)
    )
      return;
    pendingFollow.current = false;
    if (!stepBox || cameraMode === 'manual') return;
    const camera = getViewport();
    if (readingFit && readingFit.zoom >= MIN_READING_ZOOM) {
      if (
        Math.abs(camera.zoom - readingFit.zoom) > 0.001 ||
        Math.abs(camera.x - readingFit.x) > 0.5 ||
        Math.abs(camera.y - readingFit.y) > 0.5
      )
        fitContentBounds(0);
      return;
    }
    if (stepScope && !reading) {
      const { x, y, width, height } = stepScope.bounds;
      const margin = 32;
      const fits =
        x * camera.zoom + camera.x >= margin &&
        y * camera.zoom + camera.y >= margin &&
        (x + width) * camera.zoom + camera.x <= viewportWidth - margin &&
        (y + height) * camera.zoom + camera.y <= viewportHeight - margin;
      if (!companionFlowControls) {
        if (!fits) fitToContent();
        return;
      }
      if (fits && camera.zoom >= MIN_READING_ZOOM) return;
      const target = getViewportForBounds(
        stepScope.bounds,
        viewportWidth,
        viewportHeight,
        MIN_ZOOM,
        MAX_ZOOM,
        FIT_PADDING,
      );
      if (target.zoom >= MIN_READING_ZOOM) {
        fitToContent();
        return;
      }
    }
    if (followCompanionStep) {
      const relatedBoxes = [];
      for (const id of (focusedReceiptPath ?? activeStoryPath)?.nodeIds ?? []) {
        const box = layout.nodeById.get(id)?.worldBox;
        if (box && box !== stepBox) relatedBoxes.push(box);
      }
      const target = computeReadingViewport(
        { ...camera, width: viewportWidth, height: getVisibleHeight() },
        stepBox,
        relatedBoxes,
      );
      if (
        target.x !== camera.x ||
        target.y !== camera.y ||
        target.zoom !== camera.zoom
      )
        void setViewport(target, { duration: reducedMotion() ? 0 : 360 });
      return;
    }
    const actor =
      activeFlowStep !== null &&
      flowHighlight?.stepParticipants.get(activeFlowStep)?.actorNodeId;
    const decision = computeCameraFollow({
      mode: cameraMode,
      workObjectBox: stepBox,
      actorBox: actor ? (layout.nodeById.get(actor)?.worldBox ?? null) : null,
      viewport: {
        ...camera,
        width: viewportWidth,
        height: viewportHeight,
      },
      speed: 1,
      isPlaybackStart: false,
      reducedMotion: reducedMotion(),
    });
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
    const previous = lastFollowTarget.current;
    const frameStep =
      companionFrameRequest &&
      !companionFrameRequest.skip &&
      framedTurn.current !== companionFrameRequest.turnId;
    if (
      !companionFlowControls ||
      frameStep ||
      previous?.key !== followTarget ||
      (previous.layout !== layout &&
        (followCompanionStep || board !== 'model')) ||
      (followCompanionStep &&
        (previous.width !== viewportWidth ||
          previous.height !== viewportHeight)) ||
      (!previous.placed && stepBox)
    )
      pendingFollow.current = true;
    lastFollowTarget.current = {
      key: followTarget,
      layout,
      placed: !!stepBox,
      width: viewportWidth,
      height: viewportHeight,
    };
    if (pendingFollow.current) followStep();
  }, [
    companionFlowControls,
    followCompanionStep,
    companionFrameRequest,
    followTarget,
    board,
    layout,
    stepBox,
    viewportInitialized,
    viewportSized,
    viewportWidth,
    viewportHeight,
  ]);

  useEffect(() => {
    if (canvasVisible && pendingFollow.current) followStep();
  }, [canvasVisible]);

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
    if (
      !canvasVisible ||
      !viewportSized ||
      zoomCommand === null ||
      lastZoomToken.current === zoomCommand.token
    ) {
      return;
    }
    lastZoomToken.current = zoomCommand.token;
    const duration = reducedMotion() ? 0 : 140;

    takeOverCamera();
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
    canvasVisible,
    viewportSized,
    takeOverCamera,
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
      !canvasVisible ||
      !viewportInitialized ||
      !viewportSized ||
      focusRequest === null ||
      lastFocusToken.current === focusRequest.token
    ) {
      return;
    }

    const visibleHeight = focusRequest.aboveAiDock
      ? getVisibleHeight()
      : viewportHeight;
    const duration = reducedMotion() ? 0 : 250;

    if ('nodeIds' in focusRequest) {
      const boxes = focusRequest.nodeIds.map((id) => nodeBox(layout, id));
      if (!boxes.every((box) => box !== undefined)) return;
      const bounds = boundsOfRects(boxes);
      if (bounds === null) return;
      lastFocusToken.current = focusRequest.token;
      void setViewport(
        getViewportForBounds(
          bounds,
          viewportWidth,
          visibleHeight,
          MIN_ZOOM,
          MAX_ZOOM,
          0.5,
        ),
        { duration },
      );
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
    if (focusRequest.focusElement)
      canvasRef.current
        ?.querySelector<HTMLElement>(
          `[data-node-id="${CSS.escape(focusRequest.nodeId)}"]`,
        )
        ?.focus({ preventScroll: true });
    const currentZoom = getZoom();
    void setCenter(
      point.x,
      point.y + (viewportHeight - visibleHeight) / (2 * currentZoom),
      {
        zoom: currentZoom,
        duration,
      },
    );
  }, [
    focusRequest,
    canvasVisible,
    layout,
    patchEdgeGuides,
    setCenter,
    setViewport,
    getZoom,
    getVisibleHeight,
    viewportHeight,
    viewportWidth,
    viewportInitialized,
    viewportSized,
  ]);

  useEffect(() => {
    if (!frameRequest || framedTurn.current === frameRequest.turnId) return;
    // A committed companion step follows its receipt as the updated layout lands.
    if (
      frameRequest.skip ||
      cameraMode === 'manual' ||
      hasCompanionStep ||
      storyRange === 'step' ||
      contextScope ||
      domainFocus
    ) {
      framedTurn.current = frameRequest.turnId;
      return;
    }
    if (!canvasVisible || !viewportInitialized || !viewportSized) return;
    const boxes = frameRequest.nodeIds.map((id) => nodeBox(layout, id));
    if (!boxes.every((box) => box !== undefined)) return;
    const bounds = boundsOfRects(boxes);
    if (!bounds) return;
    framedTurn.current = frameRequest.turnId;
    const camera = getViewport();
    const height = getVisibleHeight();
    const margin = 32;
    if (
      !frameRequest.initial &&
      bounds.x * camera.zoom + camera.x >= margin &&
      bounds.y * camera.zoom + camera.y >= 64 &&
      (bounds.x + bounds.width) * camera.zoom + camera.x <=
        viewportWidth - margin &&
      (bounds.y + bounds.height) * camera.zoom + camera.y <= height - 80
    )
      return;
    const target = getViewportForBounds(
      bounds,
      viewportWidth,
      Math.max(1, height - 144),
      MIN_ZOOM,
      frameRequest.initial ? 1 : camera.zoom,
      0.22,
    );
    void setViewport(
      { ...target, y: target.y + 64 },
      { duration: reducedMotion() ? 0 : 280 },
    );
  }, [
    frameRequest,
    cameraMode,
    hasCompanionStep,
    storyRange,
    contextScope,
    domainFocus,
    canvasVisible,
    getVisibleHeight,
    getViewport,
    layout,
    setViewport,
    viewportInitialized,
    viewportSized,
    viewportWidth,
  ]);

  const interaction = useMemo<CanvasInteraction>(
    () => ({
      viewMode,
      routeLabels,
      flowActive: !!flowHighlight,
      reading: reading
        ? {
            receiptId: reading.receiptId,
            routeLabel: readingRouteLabel,
          }
        : undefined,
      explicitStoryNavigation: companionFlowControls,
      selectStoryOnActivate,
      onSelectFork: playback?.onSelectFork,
      activeFlowId: flowHighlight?.storyId,
      entityToStories: playback?.entityToStories,
      providersBySlot: playback?.providersBySlot,
      onNavigateStory: playback?.onNavigateStory,
      activeFlowStep,
      onSelectFlowStep,
      onPreviewFlowStep,
      onHoverEdge: setHoveredEdgeId,
      graph,
      placeholders: projection?.placeholders,
      edgeOrigins: projection?.edgeOrigins,
      focusedContractId,
      onOpenDomain,
      onViewConcept,
      onFoldContext: onFoldContext && foldAtButton,
      onQuickMutate,
      onDispatchIntent,
      onSelectNode,
      onSelectEdge,
    }),
    [
      graph,
      reading,
      readingRouteLabel,
      companionFlowControls,
      selectStoryOnActivate,
      playback?.onSelectFork,
      flowHighlight?.storyId,
      playback?.entityToStories,
      playback?.providersBySlot,
      playback?.onNavigateStory,
      onSelectNode,
      onSelectEdge,
      flowHighlight,
      activeFlowStep,
      onSelectFlowStep,
      onPreviewFlowStep,
      viewMode,
      routeLabels,
      projection,
      focusedContractId,
      onOpenDomain,
      onViewConcept,
      onFoldContext,
      foldAtButton,
      onQuickMutate,
      onDispatchIntent,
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

  return (
    <div
      ref={canvasRef}
      className={cn(
        '@container/canvas relative h-full w-full min-h-0 min-w-0 flex-1 overflow-hidden',
        viewMode === 'standard' ? 'bg-canvas-dev-bg' : 'bg-background',
      )}
      data-region="canvas-viewport"
      data-canvas-mode={viewMode}
      data-live-chain={!!chainOverlay}
      data-flow-id={flowHighlight?.storyId}
      data-story-range={
        companionFlowControls ? (stepScope ? 'step' : 'story') : undefined
      }
      data-reading-step={reading ? (activeFlowStep ?? undefined) : undefined}
      data-receipt-evidence={!!focusedReceiptPath || undefined}
      data-camera-mode={companionFlowControls ? cameraMode : undefined}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || !xray) return;
        if (!(event.target instanceof HTMLElement)) return;
        const fromPreview = !!event.target.closest('[data-node-xray]');
        if (!fromPreview && !event.target.closest('[data-node-id]')) return;
        event.stopPropagation();
        previewNode(null);
        if (fromPreview && primaryId) {
          canvasRef.current
            ?.querySelector<HTMLElement>(
              `[data-node-id="${CSS.escape(primaryId)}"]`,
            )
            ?.focus({ preventScroll: true });
        }
        if (xray.selected) onClearSelection();
      }}
      style={
        flowHighlight
          ? ({ '--flow-inverse-zoom': 1 / zoom } as CSSProperties)
          : undefined
      }
    >
      {viewMode === 'standard' && (
        <span
          aria-hidden="true"
          data-evidence-capture-hide=""
          className="pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 bg-dev-accent"
        />
      )}
      <div
        className="h-full w-full"
        inert={!!domainFocus}
        hidden={!!domainFocus}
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
            onMoveStart={(event) => {
              if (event === null) return;
              if (companionFlowControls) takeOverCamera();
              else if (activeFlowStep !== null)
                playback?.onCameraModeChange('manual');
            }}
            onPaneClick={onClearSelection}
            onNodeMouseEnter={(_, node) =>
              previewNode(xrayEnabled ? node.id : null)
            }
            onNodeMouseLeave={() => previewNode(null)}
            onNodeClick={(_, node) => {
              // Clicking empty context paper clears selection just like the pane.
              if (getNodeStrategy(node.type)?.capabilities.isContainer)
                onClearSelection();
            }}
            aria-label="履约模型画布"
          >
            {grid === 'none' ? null : (
              <Background
                id={`${paperId}-paper`}
                variant={
                  grid === 'lines'
                    ? BackgroundVariant.Lines
                    : BackgroundVariant.Dots
                }
                gap={grid === 'lines' ? 96 : companionFlowControls ? 16 : 18}
                size={companionFlowControls ? 1.5 : 1}
                color={
                  viewMode === 'standard'
                    ? 'var(--color-canvas-dev-grid)'
                    : 'color-mix(in srgb, var(--color-border-strong) 75%, transparent)'
                }
              />
            )}
            {viewMode === 'standard' && grid === 'lines' && (
              <Background
                id={`${paperId}-blueprint`}
                variant={BackgroundVariant.Dots}
                gap={18}
                size={1}
                color="color-mix(in srgb, var(--color-canvas-dev-grid) 55%, transparent)"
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

            {reading && (
              <ViewportPortal>
                <ReadingStepNeighbors
                  neighbors={reading.neighbors}
                  onSelect={onSelectFlowStep}
                />
              </ViewportPortal>
            )}
            {xray && <NodeXRayPopover key={xray.entity.id} {...xray} />}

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
                    readingReceiptId={reading?.receiptId}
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
                ariaLabel="画布缩略图"
                style={{ width: 176, height: 120, marginTop: 48 }}
                nodeColor={(node) =>
                  getNodeStrategy(node.type)?.presentation.minimapColor(node) ??
                  'var(--color-border-strong)'
                }
                nodeStrokeWidth={2}
                maskColor="color-mix(in srgb, var(--color-background) 72%, transparent)"
              />
            ) : null}
          </ReactFlow>
        </CanvasInteractionProvider>
      </div>
      {domainFocus}

      {flowHighlight && !companionFlowControls && (
        <div className="pointer-events-none absolute inset-x-2 top-24 z-30">
          <FlowActiveBanner
            playback={playback}
            flow={flowHighlight}
            activeStep={activeFlowStep}
            previewStep={previewFlowStep}
            onSelectStep={onSelectFlowStep}
            onClear={onClearFlow}
            onEscape={onEscapeFlow}
            shortcuts={!overlay && !suspendFlowShortcuts}
          />
        </div>
      )}

      {!domainFocus && !reading && (
        <div className="pointer-events-none absolute inset-x-4 top-4 z-30 flex items-start justify-between gap-2">
          <CanvasScopeLegendPill
            compact={viewportWidth < 680}
            contextGroups={scopeGroups}
            selectedScope={scope?.contextId ?? selectedScope}
            onScopeChange={onScopeChange}
            viewMode={viewMode}
          />
        </div>
      )}
      {!domainFocus && readingStep && (!reading || readingStep.hasDetails) && (
        <Button
          size="xs"
          variant="ghost"
          data-canvas-control=""
          className="absolute bottom-5 left-2 z-40 bg-background text-muted-foreground"
          onClick={() =>
            setDetailFlowId(reading ? flowHighlight?.storyId : undefined)
          }
        >
          {reading ? '关联对象' : '返回简图'}
        </Button>
      )}
      {!domainFocus && hud && (
        <div
          data-canvas-control=""
          data-evidence-capture-hide=""
          className="pointer-events-none absolute inset-x-2 bottom-[18px] z-40 flex justify-center"
        >
          {hud({
            zoom,
            zoomIn: () => {
              takeOverCamera();
              void stepZoom('in', reducedMotion() ? 0 : 120);
            },
            zoomOut: () => {
              takeOverCamera();
              void stepZoom('out', reducedMotion() ? 0 : 120);
            },
            resetZoom: () => {
              takeOverCamera();
              resetZoom(reducedMotion() ? 0 : 120);
            },
            fitToContent: () => {
              takeOverCamera();
              fitToContent();
            },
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
