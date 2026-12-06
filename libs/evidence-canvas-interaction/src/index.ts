export {
  collapseContextProjection,
  type CollapsedContextProjection,
} from './engine/collapseContextProjection.js';
export {
  boundsOfRects,
  rectBottom,
  rectCenter,
  rectContainsPoint,
  rectContainsRect,
  rectRight,
  rectsIntersect,
  type Point,
  type Rect,
} from './geometry.js';
export {
  DEFAULT_MINOR_DIVISIONS,
  getRulerTicks,
  pickRulerStep,
} from './ruler/math.js';
export { computeFulfillmentLayout } from './engine/fulfillmentLayout.js';
export { initCanvasRoutingRuntime } from './engine/routerRuntime.js';
export {
  buildDevOverlay,
  EVOLUTION_TIER_LABELS,
} from './overlay/devOverlay.js';
export type {
  ArchitectureRoute,
  ApiNetworkProjection,
  ProjectionHealth,
  HypermediaStatus,
  ArchitectureTopology,
  DevOverlaySnapshot,
  ElasticityEdgeKind,
  ArchitectureContextKind,
  EvolutionStabilityTier,
} from './overlay/types.js';
export {
  EMPTY_GRAPH_LAYOUT,
  toSerializableLayout,
} from './layout/serializable.js';
export type {
  CanvasViewMode,
  ContextLayoutGroup,
  DomainGraphLayout,
  LayoutEdge,
  LayoutNode,
} from './layout/types.js';
export {
  computeContextScope,
  type ContextScope,
} from './selection/contextScope.js';
export {
  computeFlowHighlight,
  applySimulationToFlowHighlight,
  type FlowActiveCallout,
  type FlowForkChip,
  type FlowSimulationSnapshot,
  type FlowEdgeOverlay,
  type FlowHighlightResult,
  type FlowNodeOverlay,
  type FlowStepBadge,
} from './selection/flowHighlight.js';
export {
  computeHighlight,
  emptyHighlight,
  isContextDimmed,
  isEdgeDimmed,
  isNodeDimmed,
  type HighlightResult,
} from './selection/hoverHighlight.js';
export {
  placeStoryCallout,
  type CalloutObstacle,
  type CalloutPlacementResult,
} from './layout/calloutPlacement.js';
export {
  computeCameraFollow,
  safeViewportWorldRect,
  type CameraFollowMode,
} from './layout/cameraFollow.js';
