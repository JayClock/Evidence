export {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './projection/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export {
  hypermediaFormatOf,
  renderHypermedia,
  HYPERMEDIA_MEDIA_TYPES,
  EVIDENCE_CURIE,
  type HypermediaFormat,
} from './hypermedia/format.js';
export {
  resolveRuntimeHypermedia,
  type LinkDecision,
} from './hypermedia/runtime/links.js';

export {
  ContextDeliveryBlockedError,
  planContextDelivery,
  type ContextDeliveryPlan,
} from './publish/contextPlan.js';
export {
  verifyContextDelivery,
  writeContextDelivery,
  type ContextSyncResult,
} from './publish/contextSync.js';
export type { EvidenceApiSnapshot } from './types.js';

export {
  diagnosticToJson,
  hasErrors,
  type Diagnostic,
  type DiagnosticCategory,
  type DiagnosticSeverity,
} from './diagnostics.js';

export { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';

export {
  loadDesign,
  readPublishedProjection,
  readPublishedContract,
  readPublishedHypermediaFormat,
  type RouteOverlay,
  type JourneyOverlay,
  type DesignDocument,
  type LoadDesignResult,
} from './model/designOverlay.js';

export {
  digestBytes,
  loadModel,
  loadModelFromDocument,
} from './model/modelIndex.js';

export {
  inspectSummary,
  type InspectSummary,
  type InspectEntry,
} from './model/modelInspect.js';
export { allowedCallerRoleRefs } from './projection/addressing.js';

export { renderOutputs } from './publish/manifestRenderer.js';
export { writeOutput } from './publish/atomicWriter.js';

export {
  buildProjection,
  type BuildProjectionInput,
  type BuildProjectionResult,
} from './projection/projector.js';

export { fieldFor } from '@evidence-poc/evidence-model-core';
export {
  buildDeliveryRoutes,
  type DeliveryBreachBranch,
  type DeliveryRoute,
  type DeliveryRouteMethod,
  type DeliveryCapabilityRequirement,
  type DeliveryRoutePurpose,
  type DeliveryRouteResponse,
} from './projection/routes.js';

export {
  deliveryFilesOf,
  releaseFilesOf,
  type DeploymentInput,
} from './publish/releaseFiles.js';

export {
  buildDeliveryTopology,
  type DeliveryLink,
  type ContextBoundary,
  type ContextBoundaryKind,
  type DeliveryTopology,
} from './projection/topology.js';

export {
  buildDeliveryContract,
  type DeliveryContract,
} from './projection/modelDelivery.js';
export { buildDelivery } from './projection/projector.js';
export type { EvidenceApiSnapshot as DeliveryBundle } from './types.js';

export {
  contextContractsOf,
  validateDeliveryExamples,
} from './projection/modelDelivery.js';
export { assertOpenApiContract } from './openapi/validateContract.js';
export { reviewExamplesOf } from './openapi/contractBuilder.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './projection/storyBinding.js';

export {
  deploymentFilesOf,
  parseDeploymentOverlay,
  readDeploymentOverlay,
  type DeploymentOverlay,
} from './publish/deploymentOverlay.js';
export {
  createHttpDispatcher,
  type DispatchHttpRequest,
  type DispatchHttpResponse,
} from './hypermedia/runtime/dispatcher.js';
export { renderRuntimeHypermedia } from './hypermedia/runtime/render.js';
