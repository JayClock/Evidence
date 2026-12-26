import { randomUUID } from 'node:crypto';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { describe, expect, it, vi } from 'vitest';
import { connectMcpTools } from './mcpToPiTools.js';

const operationId = randomUUID();
const operator = 'update_model_manifest';
const recoveryTool = 'get_model_operation';
const metadataKey = 'evidence/modelOperation';

const committed = {
  operationId,
  status: 'committed',
  revision: 2,
  checkpointId: randomUUID(),
  editorSessionId: randomUUID(),
  sourceDigest: `sha256:${'0'.repeat(64)}`,
};
const unknown = {
  operationId,
  status: 'unknown',
  reason: 'COMMIT_EVIDENCE_MISSING',
};

describe.each(['direct response', 'lookup after lost response'] as const)(
  'write recovery from a %s',
  (source) => {
    it.each([
      { label: 'complete evidence', receipt: committed, expected: committed },
      { label: 'unknown outcome', receipt: unknown, expected: unknown },
      {
        label: 'receipt for a different operation',
        receipt: { ...committed, operationId: randomUUID() },
        expected: unknown,
      },
      {
        label: 'invalid digest',
        receipt: { ...committed, sourceDigest: 'invalid' },
        expected: unknown,
      },
      ...(
        [
          'operationId',
          'revision',
          'checkpointId',
          'editorSessionId',
          'sourceDigest',
        ] as const
      ).map((field) => ({
        label: `missing ${field}`,
        receipt: { ...committed, [field]: undefined },
        expected: unknown,
      })),
    ])(
      'handles $label without replaying the write',
      async ({ receipt, expected }) => {
        const calls: string[] = [];
        const server = new Server(
          { name: 'evidence-desktop', version: '1' },
          { capabilities: { tools: {} } },
        );
        server.setRequestHandler(ListToolsRequestSchema, () => ({
          tools: [
            {
              name: operator,
              annotations: { readOnlyHint: false },
              inputSchema: { type: 'object' as const },
            },
            {
              name: recoveryTool,
              annotations: { readOnlyHint: true },
              inputSchema: { type: 'object' as const },
            },
          ],
        }));
        server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
          const meta = params._meta?.[metadataKey];
          if (params.name === operator) {
            expect(meta).toEqual({ operationId });
            calls.push('write');
            if (source === 'lookup after lost response')
              throw new Error('Connection closed before result');
            return {
              isError: receipt.status === 'unknown',
              content: [
                { type: 'text' as const, text: JSON.stringify(receipt) },
              ],
              structuredContent: { operation: receipt },
            };
          }
          if (meta && !calls.includes('reserve')) {
            expect(meta).toEqual({ control: { reserve: operator } });
            calls.push('reserve');
            return {
              content: [],
              structuredContent: {
                operations: [{ operationId, status: 'not-executed' }],
              },
            };
          }
          if (meta) {
            expect(meta).toEqual({ control: { acknowledge: operationId } });
            calls.push('acknowledge');
            return { content: [], structuredContent: { operations: [] } };
          }
          calls.push(
            params.arguments?.operationId === operationId ? 'lookup' : 'list',
          );
          return {
            content: [],
            structuredContent: {
              operations: calls.includes('acknowledge') ? [] : [receipt],
            },
          };
        });
        const [remote, local] = InMemoryTransport.createLinkedPair();
        await server.connect(remote);
        const connection = await connectMcpTools({
          servers: [],
          localMcp: async () => local,
          cwd: process.cwd(),
          signal: new AbortController().signal,
        });
        try {
          const tool = connection.tools.find((tool) => tool.name === operator)!;
          const recovered = await tool.execute(
            'tool-1',
            { name: 'after' },
            undefined,
            undefined,
            {} as Parameters<typeof tool.execute>[4],
          );
          const didCommit = expected.status === 'committed';
          expect(recovered).toMatchObject({
            isError: !didCommit,
            details: { operation: expected },
          });
          if (!didCommit)
            expect(JSON.stringify(recovered.content)).not.toContain(
              'committed',
            );
          await connection.acknowledge();
          const pending = await connection.recover();
          if (didCommit || !receipt.operationId)
            expect(pending).toBeUndefined();
          else
            expect(JSON.parse(pending!)).toEqual({
              operations: [
                receipt.operationId === operationId ? unknown : receipt,
              ],
            });
          expect(calls).toEqual([
            'reserve',
            'write',
            ...(source === 'lookup after lost response' ? ['lookup'] : []),
            ...(didCommit ? ['acknowledge'] : []),
            'list',
          ]);
        } finally {
          await connection.close();
          await server.close();
        }
      },
    );
  },
);

it('separates read timeout from cancellation and discards the late response', async () => {
  const server = new Server(
    { name: 'read-test', version: '1' },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [
      {
        name: 'read',
        annotations: { readOnlyHint: true },
        inputSchema: { type: 'object' as const },
      },
    ],
  }));
  const received = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const startCancel = Promise.withResolvers<void>();
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    if (params.arguments?.idle === true) {
      received.resolve();
      await release.promise;
      return { content: [{ type: 'text' as const, text: 'late' }] };
    }
    if (params.arguments?.cancel === true) {
      startCancel.resolve();
      await cancelled.promise;
      return { content: [{ type: 'text' as const, text: 'cancelled result' }] };
    }
    return { content: [{ type: 'text' as const, text: 'current' }] };
  });
  const [remote, local] = InMemoryTransport.createLinkedPair();
  await server.connect(remote);
  const connection = await connectMcpTools({
    servers: [],
    localMcp: async () => local,
    cwd: process.cwd(),
    signal: new AbortController().signal,
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const [tool] = connection.tools;
    const execute = (args: Record<string, unknown>, signal?: AbortSignal) =>
      tool.execute(
        randomUUID(),
        args,
        signal,
        undefined,
        {} as Parameters<typeof tool.execute>[4],
      );
    const timeout = expect(execute({ idle: true })).rejects.toThrow(
      'MCP 只读查询超时',
    );
    await received.promise;
    await vi.runAllTimersAsync();
    await timeout;
    const controller = new AbortController();
    const aborted = expect(
      execute({ cancel: true }, controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
    await startCancel.promise;
    controller.abort();
    await aborted;
    connection.guard.resetTurn();
    release.resolve();
    cancelled.resolve();
    expect(await execute({})).toMatchObject({
      content: [{ text: 'current' }],
      isError: false,
    });
  } finally {
    release.resolve();
    cancelled.resolve();
    vi.useRealTimers();
    await connection.close();
    await server.close();
  }
});
