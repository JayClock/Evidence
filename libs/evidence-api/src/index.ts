export {
  findCanonicalDetailRoute,
  isCanonicalDetailRoute,
  routeLifecycleStageOf,
  routeRequestRefs,
  type RouteLifecycleStage,
} from './projection/routeHelpers.js';
export {
  resolveEffectiveRoutes,
  type CandidateRouteEntry,
} from './projection/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export {
  halFormsTemplatePointer,
  halLinkPointer,
  hypermediaActionPointer,
  hypermediaFormatOf,
  HYPERMEDIA_MEDIA_TYPES,
  OPEN_REQUEST_STATE_SAMPLE,
  routeOpensRequest,
  withOpenRequestStateSample,
  type HypermediaAffordance,
  type HypermediaFormat,
} from './hypermedia/format.js';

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

export { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';

export {
  readOpenApiContractFiles,
  readPublishedContract,
  readPublishedHypermediaFormat,
} from './model/publishedContract.js';

export { loadModel, loadModelFromDocument } from './model/modelIndex.js';

export { allowedCallerRoleRefs } from './projection/addressing.js';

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
  type DeliveryFile,
  type SplitOpenApiContract,
} from './openapi/splitContract.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './projection/storyBinding.js';

export { createHttpDispatcher } from './hypermedia/runtime/dispatcher.js';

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
  type DeliveryDomainResourceMeta,
  type DeliveryDomainContextMeta,
  type DeliveryContractFlowMeta,
} from './projection/deliveryMeta.js';
