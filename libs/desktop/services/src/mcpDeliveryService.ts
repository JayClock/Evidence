import {
  toMcpContextTopology,
  toMcpOpenApiContract,
  type McpContextTopology,
  type McpOpenApiContract,
} from '@evidence-poc/evidence-mcp';
import {
  queryApiNetwork,
  type ApiNetworkQuery,
  type ApiNetworkQueryResult,
  type DeliveryBundle,
} from '@evidence-poc/evidence-api';

import { readDelivery } from './readDelivery.js';
import { openWorkspace, workspacePaths } from '@evidence-poc/evidence-model-io';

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

export const createMcpDeliveryService = (
  build: (modelRoot: string) => Promise<DeliveryBundle> = readDelivery,
): McpDeliveryService => {
  const modelRootOf = (rootPath: string): string =>
    build === readDelivery
      ? openWorkspace(rootPath).model
      : workspacePaths(rootPath).model;

  return {
    topology: async (rootPath) =>
      toMcpContextTopology(await build(modelRootOf(rootPath))),
    nextHops: async (rootPath, input) =>
      queryApiNetwork((await build(modelRootOf(rootPath))).network, input),
    openapi: async (rootPath) =>
      toMcpOpenApiContract(await build(modelRootOf(rootPath))),
  };
};
