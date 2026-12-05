import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  buildDelivery,
  buildProjection,
  type BuildProjectionInput,
} from '../projection/projector.js';
import { buildDeliveryRoutes } from '../projection/routes.js';
import type { HypermediaFormat } from '../hypermedia/format.js';

/** Explicit opt-in for tests of the contract of every model-generated candidate. */
export const selectAllRoutes = (model: DomainModelDocument) => ({
  schemaVersion: '1.0' as const,
  selectedOptionalRouteIds: buildDeliveryRoutes(model).map((route) => route.id),
});
export const buildSelectedDelivery = (
  model: DomainModelDocument,
  format?: HypermediaFormat,
) => buildDelivery(model, format, selectAllRoutes(model));
export const buildSelectedProjection = (input: BuildProjectionInput) =>
  buildProjection({
    ...input,
    selection: selectAllRoutes(input.index.document),
  });
