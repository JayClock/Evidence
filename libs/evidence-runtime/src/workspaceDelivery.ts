// Keep export --watch independent of host configuration's process signal hooks.
export {
  deliverWorkspace,
  implementationImpact,
  reviewRemovals,
  type DeliveryOptions,
  type DeliveryResult,
} from './delivery.js';
export { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';
export {
  watchWorkspaceDelivery,
  type WatchWorkspaceDeliveryOptions,
  type WatchWorkspaceDeliveryResult,
} from './watchWorkspaceDelivery.js';
