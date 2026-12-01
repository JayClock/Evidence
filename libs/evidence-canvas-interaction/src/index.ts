export {
  collapseContextProjection,
  type CollapsedProjectionInput,
  type CollapsedContextProjection,
  type CollapsedContextSummary,
  type CollapsedEdgeOrigins,
} from './engine/collapseContextProjection.js';
export {
  boundsOfRects,
  insetRect,
  normalizeRect,
  rect,
  rectBottom,
  rectCenter,
  rectContainsPoint,
  rectContainsRect,
  rectRight,
  rectsIntersect,
  translateRect,
  unionRects,
  type Point,
  type Rect,
  type Size,
} from './geometry.js';
export {
  DEFAULT_MIN_MAJOR_STEP_PX,
  DEFAULT_MINOR_DIVISIONS,
  RULER_STEP_LADDER,
  getRulerTicks,
  pickRulerStep,
} from './ruler/math.js';
export type {
  RulerAxis,
  RulerTick,
  RulerTickLevel,
  RulerTickOptions,
} from './ruler/types.js';
export { computeFulfillmentLayout } from './engine/fulfillmentLayout.js';
export { buildElasticityOverlay } from './overlay/elasticityOverlay.js';
export {
  buildEvolutionOverlay,
  EVOLUTION_TIER_LABELS,
} from './overlay/evolutionOverlay.js';
export type {
  ArchitectureRoute,
  ArchitectureRouteBinding,
  ArchitectureService,
  ArchitectureTopology,
  CanvasArchitectureOverlayMode,
  ElasticityEdgeKind,
  ElasticityOverlaySnapshot,
  ElasticityServiceKind,
  EvolutionEdgeOverlay,
  EvolutionEdgeStatus,
  EvolutionOverlaySnapshot,
  EvolutionStabilityTier,
} from './overlay/types.js';
export {
  EMPTY_GRAPH_LAYOUT,
  toSerializableLayout,
  type PlacedContext,
  type PlacedNode,
  type SerializableGraphLayout,
} from './layout/serializable.js';
export type {
  CanvasViewMode,
  ContextLayoutGroup,
  DomainGraphLayout,
  FulfillmentPairEdge,
  LayoutEdge,
  LayoutEdgeKind,
  LayoutEdgeRoute,
  LayoutNode,
  ResponsibilityLink,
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
  type FlowParticipantRole,
  type FlowProgressState,
  type FlowSimulationSnapshot,
  type FlowEdgeOverlay,
  type FlowHighlightResult,
  type FlowNodeOverlay,
  type FlowStepBadge,
} from './selection/flowHighlight.js';
export type { FlowSegmentRole } from '@evidence-poc/evidence-model-core';
export {
  computeHighlight,
  emptyHighlight,
  isContextDimmed,
  isEdgeDimmed,
  isNodeDimmed,
  type HighlightInput,
  type HighlightResult,
} from './selection/hoverHighlight.js';
export type { FlowStepParticipant } from './selection/flowParticipants.js';
export {
  placeStoryCallout,
  type CalloutObstacle,
  type CalloutPlacementResult,
  type CalloutPlacementSide,
} from './layout/calloutPlacement.js';
export {
  computeCameraFollow,
  safeViewportWorldRect,
  type CameraFollowDecision,
  type CameraFollowMode,
} from './layout/cameraFollow.js';
