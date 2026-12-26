import { methodOf } from '../openapi/contractBuilder.js';
import type { EvidenceApiSnapshot } from '../types.js';

import {
  buildModelDelivery,
  validateDeliveryExamples,
} from '../projection/modelDelivery.js';
import { buildDeliveryRoutes } from '../projection/routes.js';
import {
  buildProjection,
  type BuildProjectionInput,
} from '../projection/projector.js';
import { loadModelFromDocument } from '../model/modelIndex.js';
import type { DomainModelDocument } from '@evidence/schema';
import type { DeliveryProjectionPolicy } from '@evidence/delivery-contracts';

export interface Schema {
  $ref?: string;
  type?: string;
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  additionalProperties?: boolean | Schema;
  readOnly?: boolean;
  [key: string]: unknown;
}
export interface MediaType {
  schema: Schema;
  examples?: Record<string, unknown>;
}

export interface Operation {
  operationId: string;
  parameters: { name: string; in: string; required: boolean }[];
  requestBody?: { content: Record<string, MediaType> };
  responses: Record<
    string,
    {
      content?: Record<string, MediaType>;
      headers?: Record<string, unknown>;
    }
  >;
}

export const operationFor = (
  snapshot: EvidenceApiSnapshot,
  routeId: string,
): Operation => {
  const route = snapshot.routes.find((item) => item.id === routeId);
  if (route === undefined) throw new Error(`Missing route: ${routeId}`);
  const operation =
    snapshot.openapi.paths[route.path]?.[methodOf(route.method)];
  if (operation === undefined) throw new Error(`Missing operation: ${routeId}`);
  return operation as unknown as Operation;
};

/** Lower-level contract fixtures for address, schema and topology tests without publication. */
export function fixtureProjection(input: BuildProjectionInput): {
  projection: EvidenceApiSnapshot;
  diagnostics: EvidenceApiSnapshot['diagnostics'];
} {
  const { index, policy } = input;
  const { projection } = buildProjection(input);
  const routes = buildDeliveryRoutes(index.document);
  const contract = buildModelDelivery(
    index.document,
    routes,
    routes,
    index.graph,
    policy,
  );
  const diagnostics = [
    ...projection.diagnostics,
    ...validateDeliveryExamples(contract.openapi, contract.routes),
  ];
  return {
    projection: { ...projection, ...contract, diagnostics },
    diagnostics,
  };
}
export function fixtureContract(
  document: DomainModelDocument,
  policy?: DeliveryProjectionPolicy,
): EvidenceApiSnapshot {
  return fixtureProjection({
    index: loadModelFromDocument(document).index!,
    policy,
  }).projection;
}
