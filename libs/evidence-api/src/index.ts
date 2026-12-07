export {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './projection/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export {
  hypermediaFormatOf,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from './hypermedia/format.js';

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
} from './model/publishedProjection.js';

export {
  digestBytes,
  loadModel,
  loadModelFromDocument,
} from './model/modelIndex.js';

export { allowedCallerRoleRefs } from './projection/addressing.js';

export { writeOutput } from './publish/atomicWriter.js';

export { buildProjection } from './projection/projector.js';

export {
  buildDeliveryRoutes,
  type DeliveryRoute,
} from './projection/routes.js';

export { releaseFilesOf } from './publish/releaseFiles.js';

export {
  buildDeliveryTopology,
  type DeliveryLink,
  type ContextBoundary,
  type DeliveryTopology,
  type BusinessAsyncSeam,
  type BusinessVariationPoint,
} from './projection/topology.js';

export type { DeliveryContract } from './projection/modelDelivery.js';
export { buildDelivery } from './projection/projector.js';
export type { EvidenceApiSnapshot as DeliveryBundle } from './types.js';

export { assertOpenApiContract } from './openapi/validateContract.js';
export {
  splitOpenApiContract,
  bundleOpenApiContract,
  contractReferenceTarget,
  mapUnitReferences,
  openApiEntry,
  type DeliveryFile,
  type SplitOpenApiContract,
} from './openapi/splitContract.js';
export { reviewExamplesOf } from './openapi/contractBuilder.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './projection/storyBinding.js';

export {
  parseDeploymentOverlay,
  readWorkspaceDeploymentOverlay,
  projectDeployment,
  type DeploymentOverlay,
  type DeploymentProjection,
} from './publish/deploymentOverlay.js';
export { createHttpDispatcher } from './hypermedia/runtime/dispatcher.js';

export type { ApiNetwork } from './hypermedia/network.js';
export { API_NETWORK_DIAGNOSTIC_CODES } from './diagnostics.js';
export {
  queryApiNetwork,
  type ApiNetworkQuery,
  type ApiNetworkQueryResult,
} from './hypermedia/networkQuery.js';
