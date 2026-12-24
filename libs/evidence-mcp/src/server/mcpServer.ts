import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  ListToolsRequestSchema,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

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

import {
  operationMetadata,
  operationMetadataSchema,
  MODEL_OPERATION_TOOL,
  type OperationMetadata,
} from './operationRecovery.js';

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
      async (input: Record<string, unknown>, extra) => {
        try {
          if (
            tool.annotations.readOnlyHint &&
            tool.name !== MODEL_OPERATION_TOOL
          )
            return toCallToolResult(await tool.run(input));
          const meta = operationMetadataSchema.parse(
            extra._meta?.['evidence/modelOperation'],
          );
          const context: OperationMetadata = {
            input: meta,
            signal: extra.signal,
          };
          return await operationMetadata.run(context, async () => {
            const result = await tool.run(input);
            return {
              ...toCallToolResult(result),
              ...(tool.name === MODEL_OPERATION_TOOL
                ? { structuredContent: result.value as Record<string, unknown> }
                : context.evidence && {
                    structuredContent: { operation: context.evidence },
                  }),
            };
          });
        } catch (error) {
          return errorResult(error);
        }
      },
    );
  }

  // Share repeated field schemas within each published tool. The SDK still
  // validates execution against the registered Zod object, including refinements.
  const descriptions = tools.map(
    ({ name, title, description, annotations, inputSchema }) => {
      const inline = z.toJSONSchema(inputSchema, { io: 'input' });
      const shared = z.toJSONSchema(inputSchema, {
        io: 'input',
        reused: 'ref',
      });
      const schema =
        JSON.stringify(shared).length < JSON.stringify(inline).length
          ? shared
          : inline;
      return {
        name,
        title,
        description,
        annotations,
        inputSchema: { ...schema, type: 'object' as const },
      };
    },
  );
  server.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: descriptions,
  }));
  return server;
};
