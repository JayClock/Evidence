import { digestBytes } from '@evidence/schema';
import path from 'node:path';
import {
  RequestError,
  type McpServer,
  type McpServerStdio,
} from '@agentclientprotocol/sdk';
import type { ToolCall } from '@earendil-works/pi-ai';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  ErrorCode,
  McpError,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';
import { McpOperationRecovery, operationTool } from './mcpOperationRecovery.js';
import { ToolErrorGuard } from './toolErrorGuard.js';

export const MCP_WRITE_APPROVAL_MS = 120_000;
// Allow the approval deadline to expire and the bridge to return its decision.
const writeTimeout = MCP_WRITE_APPROVAL_MS + 30_000;

const validateServers = (servers: McpServer[]): McpServerStdio[] => {
  const names = new Set<string>();
  return servers.map((server) => {
    if (
      'type' in server ||
      !('command' in server) ||
      !path.isAbsolute(server.command) ||
      !server.name.trim() ||
      names.has(server.name)
    ) {
      throw new RequestError(
        -32602,
        'MCP requires unique stdio servers with absolute commands.',
      );
    }
    names.add(server.name);
    return server;
  });
};

type ToolInput = Record<string, unknown>;
type Parameters = { '~unsafe': ToolInput };

const toPiResult = (result: CallToolResult) => ({
  content: result.content.map((part) => {
    if (part.type === 'text') return { type: 'text' as const, text: part.text };
    if (part.type === 'image')
      return {
        type: 'image' as const,
        data: part.data,
        mimeType: part.mimeType,
      };
    return { type: 'text' as const, text: JSON.stringify(part) };
  }),
  details: result.structuredContent,
  isError: result.isError === true,
});

function stdioTransport({ command, args, env }: McpServerStdio, cwd: string) {
  const transport = new StdioClientTransport({
    command,
    args,
    cwd,
    env: Object.fromEntries(env.map(({ name, value }) => [name, value])),
    stderr: 'pipe',
  });
  // MCP logs may contain credentials. Drain without forwarding them.
  transport.stderr?.on('data', () => undefined);
  return transport;
}

export async function connectMcpTools({
  servers,
  localMcp,
  cwd,
  signal,
}: {
  servers: McpServer[];
  localMcp?: () => Promise<Transport>;
  cwd: string;
  signal: AbortSignal;
}) {
  const guard = new ToolErrorGuard();
  const configs = validateServers(servers).map((server) => ({
    name: server.name,
    open: async () => stdioTransport(server, cwd) as Transport,
  }));
  if (localMcp) configs.push({ name: 'evidence-local', open: localMcp });
  const clients: Client[] = [];
  const recoveries: McpOperationRecovery[] = [];
  const tools: ToolDefinition<Parameters>[] = [];
  const usedNames = new Set<string>();
  const close = async () => {
    await Promise.allSettled(clients.map((mcp) => mcp.close()));
  };
  try {
    const { validateToolArguments } = await import('@earendil-works/pi-ai');
    for (const { name, open } of configs) {
      const mcp = new Client({ name: 'evidence-pi', version: '0.0.1' });
      const transport = await open();
      clients.push(mcp);
      const onAbort = () => {
        void mcp.close().catch(() => undefined);
      };
      signal.throwIfAborted();
      signal.addEventListener('abort', onAbort, { once: true });
      try {
        await mcp.connect(transport);
        let cursor: string | undefined;
        let recovery: McpOperationRecovery | undefined;
        do {
          const listing = await mcp.listTools({ cursor }, { signal });
          cursor = listing.nextCursor;
          for (const tool of listing.tools) {
            if (
              tool.name === operationTool &&
              (name === 'evidence-mcp' || name === 'evidence-local') &&
              mcp.getServerVersion()?.name === 'evidence-desktop' &&
              !recovery
            ) {
              recovery = new McpOperationRecovery(mcp);
              recoveries.push(recovery);
            }
            const {
              name: remoteName,
              title = remoteName,
              description,
              inputSchema,
            } = tool;
            const isReadOnly = tool.annotations?.readOnlyHint === true;
            const digest = digestBytes(`${name}\0${remoteName}`).slice(0, 12);
            const localName =
              /^[a-zA-Z0-9_-]{1,64}$/.test(remoteName) &&
              !usedNames.has(remoteName)
                ? remoteName
                : `mcp_${digest}_${remoteName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}`;
            if (usedNames.has(localName))
              throw new Error('MCP listed a duplicate tool.');
            usedNames.add(localName);
            const parameters = inputSchema as unknown as Parameters;
            tools.push({
              name: localName,
              label: title,
              description: description ?? title,
              annotations: tool.annotations,
              parameters,
              executionMode: isReadOnly ? 'parallel' : 'sequential',
              prepareArguments(args) {
                const input = args as ToolCall['arguments'];
                return guard.prepare(localName, input, () =>
                  validateToolArguments(
                    {
                      name: localName,
                      description: description ?? title,
                      parameters,
                    },
                    {
                      type: 'toolCall',
                      id: '',
                      name: localName,
                      arguments: input,
                    },
                  ),
                );
              },
              execute(toolCallId, input, toolSignal) {
                return guard.run(
                  localName,
                  input,
                  toolSignal,
                  async () => {
                    if (!isReadOnly && recovery)
                      return toPiResult(
                        await recovery.write(
                          remoteName,
                          toolCallId,
                          input,
                          writeTimeout,
                          toolSignal,
                        ),
                      );
                    try {
                      const result = await mcp.callTool(
                        { name: remoteName, arguments: input },
                        undefined,
                        {
                          signal: toolSignal,
                          timeout: isReadOnly ? undefined : writeTimeout,
                        },
                      );
                      toolSignal?.throwIfAborted();
                      if (
                        !('content' in result) ||
                        !Array.isArray(result.content)
                      )
                        throw new Error('MCP returned no tool content.');
                      return toPiResult(result as CallToolResult);
                    } catch (error) {
                      toolSignal?.throwIfAborted();
                      if (
                        isReadOnly &&
                        error instanceof McpError &&
                        error.code === ErrorCode.RequestTimeout
                      )
                        throw new Error(
                          'MCP 只读查询超时；请缩小查询范围后重试。',
                          { cause: error },
                        );
                      throw error;
                    }
                  },
                  { server: name, operation: remoteName, readOnly: isReadOnly },
                );
              },
            });
          }
        } while (cursor);
      } finally {
        signal.removeEventListener('abort', onAbort);
      }
    }
    return {
      tools,
      close,
      guard,
      async recover(signal?: AbortSignal) {
        const results = await Promise.all(
          recoveries.map((recovery) => recovery.pending(signal)),
        );
        const operations = results.flatMap(
          (result) => result?.operations ?? [],
        );
        const unavailable = results.some((result) => result?.unavailable);
        if (operations.length || unavailable)
          return JSON.stringify({
            operations,
            ...(unavailable && { unavailable }),
          });
        return undefined;
      },
      async acknowledge(signal?: AbortSignal) {
        await Promise.all(
          recoveries.map((recovery) => recovery.acknowledge(signal)),
        );
      },
    };
  } catch {
    await close();
    signal.throwIfAborted();
    throw new Error('无法连接 ACP 会话的 MCP 工具。');
  }
}
