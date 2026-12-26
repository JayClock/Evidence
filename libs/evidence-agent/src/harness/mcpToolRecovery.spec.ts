import { ToolFailureSchema } from '@evidence/model-session/tool-recovery';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { expect, it, vi } from 'vitest';
import { connectMcpTools } from './mcpToPiTools.js';

it('stops guessing IDs even across locales and executes a discovery-backed correction', async () => {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = new Server(
    { name: 'fixture', version: '1' },
    { capabilities: { tools: {} } },
  );
  const operation = 'upsert_relationships';
  const lookup = 'get_domain_model';
  const stored: string[] = [];
  const call = vi.fn(
    async (params: { name: string; arguments?: Record<string, unknown> }) => {
      if (params.name === lookup)
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                document: { relationships: [{ id: 'saved-edge' }] },
              }),
            },
          ],
        };
      const [{ relationshipId, sourceRef }] = params.arguments
        ?.relationships as { relationshipId: string; sourceRef: string }[];
      if (relationshipId === 'saved-edge' || sourceRef === 'evidence.other') {
        stored.push(relationshipId);
        return { content: [{ type: 'text' as const, text: 'saved' }] };
      }
      const message =
        relationshipId === 'auto' ? '找不到关系。' : 'Relationship unavailable';
      return {
        isError: true,
        content: [{ type: 'text' as const, text: message }],
        structuredContent: {
          error: {
            code: 'relationship.notFound',
            reason: 'not_found',
            operation,
            message,
            target: {
              kind: 'relationship',
              reference: relationshipId,
              path: ['relationships', 0, 'relationshipId'],
            },
            actions: [
              {
                kind: 'lookup',
                tool: lookup,
                arguments: {},
                instruction: 'List existing relationships',
              },
            ],
          },
        },
      };
    },
  );
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [operation, lookup].map((name) => ({
      name,
      inputSchema: { type: 'object' },
      annotations: { readOnlyHint: name === lookup },
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => call(params));
  await server.connect(serverTransport);
  const connection = await connectMcpTools({
    servers: [],
    localMcp: async () => clientTransport,
    cwd: '.',
    signal: new AbortController().signal,
  });
  try {
    const write = connection.tools.find(({ name }) => name === operation)!;
    const read = connection.tools.find(({ name }) => name === lookup)!;
    const context = {} as Parameters<typeof write.execute>[4];
    const update = (relationshipId: string, sourceRef = 'evidence.original') =>
      write.execute(
        'tool-call',
        { relationships: [{ relationshipId, sourceRef }] },
        undefined,
        undefined,
        context,
      );
    const failure = ({ details }: { details?: unknown }) => {
      if (!details || typeof details !== 'object' || !('error' in details))
        throw new Error('Expected structured tool failure');
      return ToolFailureSchema.parse(details.error);
    };
    const errors = [];
    for (const id of ['auto', 'placeholder']) errors.push(await update(id));
    expect(errors.map((result) => failure(result).code)).toEqual([
      'relationship.notFound',
      'relationship.notFound',
    ]);
    const blocked = await update('another-guess');
    const { actions, code } = failure(blocked);
    expect(code).toBe('agent.retry_limit');
    expect(call).toHaveBeenCalledTimes(2);
    expect(stored).toEqual([]);
    const action = actions[0];
    if (action.kind !== 'lookup') throw new Error('Expected a lookup');
    expect(read.name).toBe(action.tool);
    await read.execute(
      'lookup',
      action.arguments,
      undefined,
      undefined,
      context,
    );
    await expect(update('another-guess')).resolves.toEqual(blocked);
    expect(call).toHaveBeenCalledTimes(3);
    await expect(update('saved-edge')).resolves.toMatchObject({
      isError: false,
    });
    await expect(
      update('independent', 'evidence.other'),
    ).resolves.toMatchObject({ isError: false });
    expect(stored).toEqual(['saved-edge', 'independent']);
    expect(call).toHaveBeenCalledTimes(5);
    connection.guard.resetTurn();
    await expect(update('another-guess')).resolves.toMatchObject({
      isError: true,
      details: { error: { code: 'relationship.notFound' } },
    });
    expect(call).toHaveBeenCalledTimes(6);
  } finally {
    await connection.close();
    await server.close();
  }
});
