import type {
  McpContextTopology,
  McpOpenApiContract,
} from '@evidence-poc/evidence-mcp';
import {
  queryApiNetwork,
  type ApiNetworkQuery,
  type ApiNetworkQueryResult,
  type DeliveryBundle,
} from '@evidence-poc/evidence-api';

import { readDelivery } from './readDelivery.js';
import { openWorkspace } from '@evidence-poc/evidence-model-io';
import { modelSourceOf } from './modelSource.js';

/**
 * The MCP reads that answer "what does this model become".
 *
 * They project the saved sources, exactly like the delivery hub, so an external
 * agent plans against the same boundaries a person sees. Neither writes anything:
 * a contract that a caller intends to deploy belongs in their repository, not in
 * the modeler's project.
 */

export interface McpDeliveryService {
  topology: (rootPath: string) => Promise<McpContextTopology>;
  nextHops: (
    rootPath: string,
    input: ApiNetworkQuery,
  ) => Promise<ApiNetworkQueryResult>;
  openapi: (rootPath: string) => Promise<McpOpenApiContract>;
}

const topologyOf = (bundle: DeliveryBundle): McpContextTopology => {
  return {
    modelId: bundle.modelId,
    modelName: bundle.modelName,
    modelVersion: bundle.modelVersion,
    contexts: bundle.contexts.map((context) => ({
      id: context.id,
      name: context.name,
      kind: context.kind,
      routePrefixes: [...context.routePrefixes],
      routes: [...context.routes],
      supplies: [...context.supplies],
      consumes: [...context.consumes],
      routeCount: context.routes.length,
    })),
    links: bundle.links.map((link) => ({
      from: link.from,
      to: link.to,
      kind: link.kind,
      mode: link.mode,
      label: link.label,
    })),
    limitations: [...bundle.limitations],
  };
};

export const createMcpDeliveryService = (
  build: (modelRoot: string) => Promise<DeliveryBundle> = readDelivery,
): McpDeliveryService => {
  const modelRootOf = (rootPath: string): string =>
    build === readDelivery
      ? openWorkspace(rootPath).model
      : modelSourceOf(rootPath);

  return {
    topology: async (rootPath) =>
      topologyOf(await build(modelRootOf(rootPath))),
    nextHops: async (rootPath, input) =>
      queryApiNetwork((await build(modelRootOf(rootPath))).network, input),
    openapi: async (rootPath) => {
      const bundle = await build(modelRootOf(rootPath));

      return {
        modelId: bundle.modelId,
        modelVersion: bundle.modelVersion,
        pathCount: Object.keys(bundle.openapi.paths).length,
        document: bundle.openapi,
        limitations: [...bundle.limitations],
      };
    },
  };
};
