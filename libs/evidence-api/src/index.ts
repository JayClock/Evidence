export {
  protectStoryRemovals,
  type RemovalDecision,
} from './publish/storyRemoval.js';
export { resolveEffectiveRoutes } from './projection/storyRouteActivation.js';
export { HAL_MEDIA_TYPE } from './hypermedia/format.js';

export { syncWorkspaceDraft } from './publish/workspaceDraft.js';
export { projectCandidateReviewRoutes } from './projection/reviewRoutes.js';
export { planDelivery, type DeliveryPlan } from './publish/deliveryPlan.js';
export {
  writeDelivery,
  type DeliverySyncResult,
} from './publish/deliverySync.js';
export type { EvidenceApiSnapshot } from './types.js';

export {
  diagnosticToJson,
  hasErrors,
  hasContractErrors,
  type Diagnostic,
} from './diagnostics.js';

export { prettyCanonicalJson as canonicalJson } from '@evidence/schema';

export {
  readOpenApiContractFiles,
  readPublishedContract,
} from './model/publishedContract.js';

export { loadModel, loadModelFromDocument } from './model/modelIndex.js';

export { allowedCallerRoleRefs } from './projection/addressing.js';

export { buildProjection } from './projection/projector.js';

export {
  buildDeliveryRoutes,
  type DeliveryRoute,
} from './projection/routes.js';

export {
  interactionProjection,
  operationRelsOf,
} from './publish/interactionProjection.js';
export { releaseFilesOf } from './publish/releaseFiles.js';

export {
  buildDeliveryTopology,
  projectDeliveryTopologySummary,
  type DeliveryTopologySummary,
  type DeliveryLink,
  type ContextBoundary,
} from './projection/topology.js';

export type { DeliveryContract } from './projection/modelDelivery.js';
export {
  buildDelivery,
  buildDeliveryWithExamples,
} from './projection/projector.js';
export type { EvidenceApiSnapshot as DeliveryBundle } from './types.js';

export { assertOpenApiContract } from './openapi/validateContract.js';
export {
  splitOpenApiContract,
  hoistOpenApiExamples,
  bundleOpenApiContract,
  contractReferenceTarget,
  mapUnitReferences,
  type DeliveryFile,
  type SplitOpenApiContract,
} from './openapi/splitContract.js';

export { bindStoryFlowsToRoutes } from './projection/storyBinding.js';

export {
  createHttpDispatcher,
  prepareHttpDispatcher,
} from './hypermedia/runtime/dispatcher.js';
export type { DeliveryProjectionPolicy } from '@evidence/schema';

export type { ApiNetwork } from './hypermedia/network.js';
export { API_NETWORK_DIAGNOSTIC_CODES } from './diagnostics.js';
export {
  queryApiNetwork,
  type ApiNetworkQuery,
  type ApiNetworkQueryResult,
} from './hypermedia/networkQuery.js';

export {
  projectDomainContexts,
  projectContractFlows,
  type DeliveryDomainContextMeta,
  type DeliveryContractFlowMeta,
} from './projection/deliveryMeta.js';

export { synthesizeReadStories } from './projection/synthesizeReads.js';
