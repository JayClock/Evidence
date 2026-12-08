/**
 * The delivery field contract, without a filesystem behind it.
 *
 * The renderer paints field badges and authors story steps without
 * loader, runner or filesystem adapters. Keep the package root's Node-only
 * exports out of browser bundles.
 */
export { resolveEffectiveRoutes } from './projection/routeSelection.js';
export { buildDeliveryRoutes } from './projection/routes.js';
export {
  findCanonicalDetailRoute,
  isCanonicalDetailRoute,
  routeLifecycleStageOf,
  routeRequestRefs,
  type RouteLifecycleStage,
} from './projection/routeHelpers.js';
export { fieldFor } from '@evidence-poc/evidence-model-core';
export type { DeliveryField } from './projection/routes.js';

export {
  buildDeliveryContract,
  itemResponseSchemaOf,
} from './projection/modelDelivery.js';
export { compareText } from './shared/primitives.js';
export type { DeliveryRoute } from './projection/routes.js';

export {
  bindStoryFlowsToRoutes,
  storyRefsByRoute,
  type BoundStoryFlow,
  type BoundStoryStep,
  type RouteStoryRef,
} from './projection/storyBinding.js';
export { parseResponsePath } from '@evidence-poc/evidence-model-core';
export { weaveHypermedia } from './hypermedia/weaver.js';
export {
  EVIDENCE_CURIE,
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
  type HypermediaLink,
  type HypermediaGraph,
} from './hypermedia/format.js';
export type { DeliveryContract } from './openapi/contractBuilder.js';

export {
  buildApiNetwork,
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkNode,
  type ApiNetworkEdge,
} from './hypermedia/network.js';
export { API_NETWORK_DIAGNOSTIC_CODES } from './diagnostics.js';

export {
  projectDomainContexts,
  projectContractFlows,
  type DeliveryDomainResourceMeta,
  type DeliveryDomainContextMeta,
  type DeliveryContractFlowMeta,
} from './projection/deliveryMeta.js';
