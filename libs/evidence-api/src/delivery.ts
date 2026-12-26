/**
 * The delivery field contract, without a filesystem behind it.
 *
 * The renderer paints field badges and authors story steps without
 * loader, runner or filesystem adapters. Keep the package root's Node-only
 * exports out of browser bundles.
 */
export { bindReadStories } from './projection/readStoryBinding.js';
export { resolveEffectiveRoutes } from './projection/storyRouteActivation.js';
export {
  problemBody,
  fieldProblem,
  problemCategories,
  problemCodes,
  PROBLEM_MEDIA_TYPE,
} from './hypermedia/problem.js';
export { buildDeliveryRoutes } from './projection/routes.js';
export { numericConstraints } from './openapi/numericConstraints.js';
export { withoutContractExamples } from './openapi/contractReferences.js';
export { rejectionBodyOf } from './openapi/rejectionExample.js';
export { fieldFor } from '@evidence/fulfillment';
export type { DeliveryField } from './projection/routes.js';
export type { EvidenceApiSnapshot } from './types.js';

export {
  buildDeliveryContract,
  itemResponseSchemaOf,
} from './projection/modelDelivery.js';
export type { DeliveryExample, DeliveryRoute } from './projection/routes.js';

export {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
} from './projection/storyBinding.js';
export { rootEntries } from './hypermedia/discovery.js';
export { weaveHypermedia } from './hypermedia/weaver.js';
export { bindRuntimeHypermedia } from './hypermedia/runtime/render.js';
export {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  type HypermediaLink,
  type HypermediaGraph,
} from './hypermedia/format.js';
export {
  fuzzReadinessOf,
  type DeliveryFuzzReadiness,
} from './projection/deliveryMeta.js';
export {
  projectApiOpenApi,
  type DeliveryContract,
} from './openapi/contractBuilder.js';
export {
  excerptOpenApiOperation,
  openApiOperationPointer,
  pointerTarget,
} from './openapi/operationExcerpt.js';
export { allowedCallerRoleRefs } from './projection/addressing.js';
export {
  requestLifecycle,
  transitionsByRequest,
} from './publish/interactionProjection.js';

export {
  buildApiNetwork,
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkNode,
  type ApiNetworkEdge,
} from './hypermedia/network.js';
export { API_NETWORK_DIAGNOSTIC_CODES } from './diagnostics.js';

export type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
} from './projection/reviewRoutes.js';

export {
  buildFlowReviewTopology,
  type DomainResourceNode,
  type FlattenedBreachNode,
  type FlowReviewNode,
  type FlowReviewStage,
  type FlowReviewTree,
} from './projection/flowReviewTree.js';
export type {
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from './projection/storyBinding.js';
export {
  resolveEntityApiView,
  type EntityApiView,
  type FlowStepRouteContext,
  type PostReadItem,
  type RouteAffordance,
} from './projection/entityApiView.js';

export {
  createReadStoryProjection,
  synthesizeReadStories,
} from './projection/synthesizeReads.js';
export {
  apiContractSchema,
  apiContractOf,
  bindOpenApiOperations,
  openApiOperationBindingsSchema,
  readApiContract,
  readOpenApiOperationBindings,
  type ApiContract,
  type OpenApiOperationBindings,
} from './openapi/apiContract.js';
