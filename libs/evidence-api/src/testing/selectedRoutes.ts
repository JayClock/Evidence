import type { DomainModelDocument } from '@evidence/schema';
import {
  buildDelivery,
  buildProjection,
  type BuildProjectionInput,
} from '../projection/projector.js';
import { buildDeliveryRoutes } from '../projection/routes.js';

/** Explicit opt-in for tests of the contract of every model-generated candidate. */
export const selectAllRoutes = (model: DomainModelDocument) => ({
  schemaVersion: '1.0' as const,
  selectedOptionalRouteIds: buildDeliveryRoutes(model).map((route) => route.id),
});
export const buildSelectedDelivery = (model: DomainModelDocument) =>
  buildDelivery(model, selectAllRoutes(model));
export const buildSelectedProjection = (input: BuildProjectionInput) =>
  buildProjection({
    ...input,
    selection: selectAllRoutes(input.index.document),
  });
