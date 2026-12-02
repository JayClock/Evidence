import { createHash } from 'node:crypto';
import path from 'node:path';
import {
  RequestError,
  type AgentContext,
  type McpServer,
  type McpServerStdio,
  type PermissionOption,
} from '@agentclientprotocol/sdk';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export const WRITE_OPTIONS: PermissionOption[] = [
  { optionId: 'allow_once', kind: 'allow_once', name: '允许本次' },
  { optionId: 'reject_once', kind: 'reject_once', name: '拒绝' },
];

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

export async function connectMcpTools({
  servers,
  cwd,
  client,
  sessionId,
  signal,
}: {
  servers: McpServer[];
  cwd: string;
  client: AgentContext;
  sessionId: string;
  signal: AbortSignal;
}) {
  const configs = validateServers(servers);
  const clients: Client[] = [];
  const tools: ToolDefinition<Parameters>[] = [];
  const usedNames = new Set<string>();
  const close = async () => {
    await Promise.allSettled(clients.map((mcp) => mcp.close()));
  };
  try {
    for (const { name, command, args, env } of configs) {
      const mcp = new Client({ name: 'evidence-pi', version: '0.0.1' });
      const transport = new StdioClientTransport({
        command,
        args,
        cwd,
        env: Object.fromEntries(env.map(({ name, value }) => [name, value])),
        // MCP logs may contain credentials. Drain the pipe without forwarding them.
        stderr: 'pipe',
      });
      transport.stderr?.on('data', () => undefined);
      clients.push(mcp);
      const onAbort = () => {
        void mcp.close().catch(() => undefined);
      };
      signal.throwIfAborted();
      signal.addEventListener('abort', onAbort, { once: true });
      try {
        await mcp.connect(transport);
        let cursor: string | undefined;
        do {
          const listing = await mcp.listTools({ cursor }, { signal });
          cursor = listing.nextCursor;
          for (const tool of listing.tools) {
            const {
              name: remoteName,
              title = remoteName,
              description,
              inputSchema,
            } = tool;
            const isReadOnly = tool.annotations?.readOnlyHint === true;
            const digest = createHash('sha256')
              .update(`${name}\0${remoteName}`)
              .digest('hex')
              .slice(0, 12);
            const localName =
              /^[a-zA-Z0-9_-]{1,64}$/.test(remoteName) &&
              !usedNames.has(remoteName)
                ? remoteName
                : `mcp_${digest}_${remoteName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}`;
            if (usedNames.has(localName))
              throw new Error('MCP listed a duplicate tool.');
            usedNames.add(localName);
            tools.push({
              name: localName,
              label: title,
              description: description ?? title,
              annotations: tool.annotations,
              parameters: inputSchema as unknown as Parameters,
              executionMode: isReadOnly ? 'parallel' : 'sequential',
              async execute(toolCallId, input, toolSignal) {
                if (!isReadOnly) {
                  const { outcome } = await client.request(
                    'session/request_permission',
                    {
                      sessionId,
                      toolCall: {
                        toolCallId,
                        title,
                        name: localName,
                        kind: 'edit',
                        rawInput: input,
                      },
                      options: WRITE_OPTIONS,
                    },
                    {
                      cancellationSignal: toolSignal,
                      stopWaitingOnCancel: true,
                    },
                  );
                  if (
                    outcome.outcome !== 'selected' ||
                    outcome.optionId !== 'allow_once'
                  ) {
                    return {
                      content: [
                        { type: 'text', text: '操作者拒绝了工具调用。' },
                      ],
                      details: undefined,
                      isError: true,
                    };
                  }
                }
                toolSignal?.throwIfAborted();
                const result = await mcp.callTool(
                  { name: remoteName, arguments: input },
                  undefined,
                  { signal: toolSignal },
                );
                if (!('content' in result) || !Array.isArray(result.content))
                  throw new Error('MCP returned no tool content.');
                return toPiResult(result as CallToolResult);
              },
            });
          }
        } while (cursor);
      } finally {
        signal.removeEventListener('abort', onAbort);
      }
    }
    return { tools, close };
  } catch {
    await close();
    signal.throwIfAborted();
    throw new Error('无法连接 ACP 会话的 MCP 工具。');
  }
}
