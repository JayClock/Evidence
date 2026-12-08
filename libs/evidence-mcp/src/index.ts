export {
  EvidenceMcpError,
  type EvidenceMcpAppClient,
  type EvidenceMcpAppRequest,
  type EvidenceMcpAppResult,
  type McpAppState,
  type McpBridgeContext,
  type McpContextTopology,
  type McpOpenApiContract,
  type McpKeyDataAudit,
  type McpPatchInput,
  type McpPatchResult,
  type McpScreenshot,
  type McpStageGateResult,
} from './types.js';

export {
  createInProcessMcpSession,
  type McpSessionSnapshot,
} from './runtime/inProcessMcpSession.js';

export { getEvidenceMcpBridgeEndpoint } from './bridge/endpoint.js';

export { createEvidenceMcpBridgeClient } from './bridge/client.js';

export {
  createEvidenceMcpBridgeServer,
  type EvidenceMcpBridgeServer,
} from './bridge/server.js';

export { createEvidenceMcpServer } from './server/mcpServer.js';
export { TOOL_NAMES, createEvidenceTools } from './server/toolset.js';

export {
  MCP_ENDPOINT_ENV,
  MCP_SESSION_TOKEN_ENV,
  runEvidenceMcpStdio,
} from './cli.js';

export {
  toMcpContextTopology,
  toMcpOpenApiContract,
  toMcpKeyDataAudit,
  toMcpStageGateResult,
} from './server/documentAdapters.js';
