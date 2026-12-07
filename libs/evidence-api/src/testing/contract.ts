import { methodOf } from '../openapi/contractBuilder.js';
import type { EvidenceApiSnapshot } from '../types.js';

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
