export {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './delivery/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export {
  hypermediaFormatOf,
  renderHypermedia,
  HYPERMEDIA_MEDIA_TYPES,
  EVIDENCE_CURIE,
  type HypermediaFormat,
} from './http/hypermedia.js';
export {
  resolveRuntimeHypermedia,
  type LinkDecision,
} from './http/runtimeLinks.js';

export {
  ContextDeliveryBlockedError,
  planContextDelivery,
  type ContextDeliveryPlan,
} from './delivery/contextDelivery.js';
export {
  verifyContextDelivery,
  writeContextDelivery,
  type ContextSyncResult,
} from './delivery/contextDeliveryOutput.js';
export type { EvidenceApiSnapshot } from './types.js';

export {
  diagnosticToJson,
  hasErrors,
  type Diagnostic,
  type DiagnosticCategory,
  type DiagnosticSeverity,
} from './diagnostics.js';

export { canonicalJson } from './canonicalJson.js';

export {
  loadDesign,
  readPublishedProjection,
  readPublishedContract,
  readPublishedHypermediaFormat,
  type RouteOverlay,
  type JourneyOverlay,
  type DesignDocument,
  type LoadDesignResult,
} from './loader/apiLoader.js';

export {
  digestBytes,
  loadModel,
  loadModelFromDocument,
} from './adapter/modelAdapter.js';

export {
  inspectSummary,
  type InspectSummary,
  type InspectEntry,
} from './inspect.js';
export { allowedCallerRoleRefs } from './delivery/addressing.js';

export { renderOutputs, writeOutput } from './renderer/outputRenderer.js';

export {
  buildProjection,
  type BuildProjectionInput,
  type BuildProjectionResult,
} from './projector.js';

export { fieldFor } from './delivery/fieldOrigin.js';
export {
  buildDeliveryRoutes,
  type DeliveryBreachBranch,
  type DeliveryRoute,
  type DeliveryRouteMethod,
  type DeliveryCapabilityRequirement,
  type DeliveryRoutePurpose,
  type DeliveryRouteResponse,
} from './delivery/routes.js';

export {
  deliveryFilesOf,
  releaseFilesOf,
  type DeploymentInput,
} from './delivery/files.js';

export {
  buildDeliveryTopology,
  type DeliveryLink,
  type ContextBoundary,
  type ContextBoundaryKind,
  type DeliveryTopology,
} from './delivery/topology.js';

export {
  buildDelivery,
  buildDeliveryContract,
  type DeliveryBundle,
  type DeliveryContract,
} from './delivery/delivery.js';

export {
  contextContractsOf,
  validateDeliveryExamples,
} from './delivery/modelDelivery.js';
export { assertOpenApiContract } from './openapi/validateContract.js';
export { reviewExamplesOf } from './openapi/contractBuilder.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './delivery/storyBinding.js';

export {
  deploymentFilesOf,
  parseDeploymentOverlay,
  readDeploymentOverlay,
  type DeploymentOverlay,
} from './delivery/deploymentOverlay.js';
export {
  createHttpDispatcher,
  type DispatchHttpRequest,
  type DispatchHttpResponse,
} from './http/dispatcher.js';
export { renderRuntimeHypermedia } from './http/runtimeHypermedia.js';
