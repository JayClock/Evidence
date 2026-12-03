/**
 * The delivery field contract, without a filesystem behind it.
 *
 * The renderer paints field badges and authors story steps without
 * loader, runner or filesystem adapters. Keep the package root's Node-only
 * exports out of browser bundles.
 */
export { resolveEffectiveRoutes } from './delivery/routeSelection.js';
export { buildDeliveryRoutes } from './delivery/routes.js';
export { allowedCallerRoleRefs } from './delivery/addressing.js';
export { fieldFor } from './delivery/fieldOrigin.js';
export type {
  DeliveryExample,
  DeliveryField,
  DeliveryFieldReason,
} from './delivery/routes.js';

export {
  buildDeliveryContract,
  itemResponseSchemaOf,
} from './delivery/modelDelivery.js';
export { componentName } from './delivery/schemaName.js';
export { compareText } from './order.js';
export type { DeliveryRoute } from './delivery/routes.js';

export {
  bindStoryFlowsToRoutes,
  storyRefsByRoute,
  type BoundStoryFixture,
  type BoundStoryFlow,
  type BoundStoryStep,
  type RouteStoryRef,
} from './delivery/storyBinding.js';
export { parseResponsePath } from './http/responsePath.js';
export { weaveHypermedia } from './http/hateoasWeaver.js';
export {
  EVIDENCE_CURIE,
  hypermediaFormatOf,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
  type HypermediaAffordance,
  type HypermediaLink,
  type HypermediaGraph,
} from './http/hypermedia.js';
export type { DeliveryContract } from './openapi/contractBuilder.js';
