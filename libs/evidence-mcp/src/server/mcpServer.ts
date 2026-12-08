import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

import {
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  type EvidenceMcpAppClient,
} from '../types.js';
import {
  SERVER_INSTRUCTIONS,
  createEvidenceTools,
  type EvidenceTool,
  type EvidenceToolResult,
} from './toolset.js';

const toCallToolResult = (result: EvidenceToolResult): CallToolResult => ({
  ...(result.isError === true ? { isError: true } : {}),
  content: [
    { type: 'text' as const, text: result.text },
    ...(result.image === undefined
      ? []
      : [
          {
            type: 'image' as const,
            data: result.image.data,
            mimeType: result.image.mimeType,
          },
        ]),
  ],
});

const errorResult = (error: unknown): CallToolResult => ({
  isError: true,
  content: [
    {
      type: 'text' as const,
      text: JSON.stringify({
        error: {
          message: error instanceof Error ? error.message : 'Unknown error.',
        },
      }),
    },
  ],
});

/** Creates the MCP server and registers every tool over one app client. */
export const createEvidenceMcpServer = (
  input:
    | { appClient: EvidenceMcpAppClient }
    | { tools: readonly EvidenceTool[] },
): McpServer => {
  const server = new McpServer(
    { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );
  const tools =
    'tools' in input ? input.tools : createEvidenceTools(input.appClient);

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
      async (input: Record<string, unknown>) => {
        try {
          return toCallToolResult(await tool.run(input));
        } catch (error) {
          return errorResult(error);
        }
      },
    );
  }

  return server;
};
