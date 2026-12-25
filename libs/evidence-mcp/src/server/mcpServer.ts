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
import { caughtToolFailure, toolFailure } from './toolRecovery.js';

import {
  operationMetadata,
  operationMetadataSchema,
  MODEL_OPERATION_TOOL,
  type OperationMetadata,
} from './operationRecovery.js';

const toCallToolResult = (
  operation: string,
  result: EvidenceToolResult,
): CallToolResult => {
  const failure = result.isError
    ? (result.failure ?? toolFailure(operation, { error: result.text }))
    : undefined;
  return {
    ...(failure && { isError: true, structuredContent: { error: failure } }),
    content: [
      {
        type: 'text' as const,
        text: failure
          ? [
              result.text,
              ...failure.actions.map((action) => action.instruction),
            ].join('\n')
          : result.text,
      },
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
  };
};

const errorResult = (operation: string, error: unknown): CallToolResult => {
  const structuredContent = { error: caughtToolFailure(operation, error) };
  return {
    isError: true,
    structuredContent,
    content: [{ type: 'text', text: JSON.stringify(structuredContent) }],
  };
};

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
        // Keep SDK dispatch, but validate the published schema here so invalid
        // parameters use the same structured error contract as business failures.
        inputSchema: z.looseObject({}),
        annotations: tool.annotations,
      },
      async (input: Record<string, unknown>, extra) => {
        try {
          const args = tool.inputSchema.parse(input);
          if (
            tool.annotations.readOnlyHint &&
            tool.name !== MODEL_OPERATION_TOOL
          )
            return toCallToolResult(tool.name, await tool.run(args));
          const context: OperationMetadata = {
            input: operationMetadataSchema.parse(
              extra._meta?.['evidence/modelOperation'],
            ),
            signal: extra.signal,
          };
          return await operationMetadata.run(context, async () => {
            const result = await tool.run(args);
            const reply = toCallToolResult(tool.name, result);
            if (tool.name === MODEL_OPERATION_TOOL)
              reply.structuredContent = result.value as Record<string, unknown>;
            else if (context.evidence)
              reply.structuredContent = {
                ...reply.structuredContent,
                operation: context.evidence,
              };
            return reply;
          });
        } catch (error) {
          return errorResult(tool.name, error);
        }
      },
    );
  }

  // Share repeated field schemas within each published tool. Dispatch uses the
  // original Zod object above, including refinements absent from JSON Schema.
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
