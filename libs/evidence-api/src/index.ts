export {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './projection/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export {
  hypermediaFormatOf,
  HYPERMEDIA_MEDIA_TYPES,
  EVIDENCE_CURIE,
  type HypermediaFormat,
} from './hypermedia/format.js';
export { resolveRuntimeHypermedia } from './hypermedia/runtime/links.js';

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
  hasContractErrors,
  type Diagnostic,
} from './diagnostics.js';

export { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';

export {
  readPublishedProjection,
  readPublishedContract,
  readPublishedHypermediaFormat,
} from './model/designOverlay.js';

export {
  digestBytes,
  loadModel,
  loadModelFromDocument,
} from './model/modelIndex.js';

export { inspectSummary } from './model/modelInspect.js';
export { allowedCallerRoleRefs } from './projection/addressing.js';

export { renderOutputs } from './publish/manifestRenderer.js';
export { writeOutput } from './publish/atomicWriter.js';

export { buildProjection } from './projection/projector.js';

export { fieldFor } from '@evidence-poc/evidence-model-core';
export {
  buildDeliveryRoutes,
  type DeliveryBreachBranch,
  type DeliveryRoute,
  type DeliveryRouteMethod,
  type DeliveryCapabilityRequirement,
  type DeliveryRouteResponse,
} from './projection/routes.js';

export { deliveryFilesOf, releaseFilesOf } from './publish/releaseFiles.js';

export {
  buildDeliveryTopology,
  type DeliveryLink,
  type ContextBoundary,
  type DeliveryTopology,
} from './projection/topology.js';

export {
  buildDeliveryContract,
  type DeliveryContract,
} from './projection/modelDelivery.js';
export { buildDelivery } from './projection/projector.js';
export type { EvidenceApiSnapshot as DeliveryBundle } from './types.js';

export { assertOpenApiContract } from './openapi/validateContract.js';
export { reviewExamplesOf } from './openapi/contractBuilder.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './projection/storyBinding.js';

export {
  parseDeploymentOverlay,
  readDeploymentOverlay,
  readWorkspaceDeploymentOverlay,
  type DeploymentOverlay,
} from './publish/deploymentOverlay.js';
export { createHttpDispatcher } from './hypermedia/runtime/dispatcher.js';

export {
  buildApiNetwork,
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkNode,
  type ApiNetworkEdge,
  type ApiNetworkEdgeLayer,
} from './hypermedia/network.js';
export {
  API_NETWORK_DIAGNOSTIC_CODES,
  validateApiNetwork,
} from './diagnostics.js';
export {
  queryApiNetwork,
  type ApiNetworkQuery,
  type ApiNetworkQueryResult,
} from './hypermedia/networkQuery.js';
