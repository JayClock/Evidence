import { randomUUID } from 'node:crypto';
import { createEmptyDomainModel } from '@evidence/schema';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createMcpBearerToken, TOOL_NAMES } from '@evidence/mcp';
import { expect, it, vi } from 'vitest';
import { startMcpBridgeRuntime } from './bridgeRuntime.js';
import { createMcpRequestHandler } from './requestHandler.js';

const appState = {
  isRunning: true,
  activeProject: {
    rootPath: '/workspace',
    modelRoot: '/workspace/.evidence/model',
    modelId: 'procurement',
    documentRevision: 2,
  },
  selection: null,
  sensorsSummary: null,
  mcp: { connections: 0, calls: 0 },
};

const editor = () => {
  const sent: { channel: string; payload: unknown }[] = [];
  const contents = {
    isDestroyed: () => false,
    send: (channel: string, payload: unknown) =>
      sent.push({ channel, payload }),
    capturePage: vi.fn(async () => ({
      toPNG: () => Buffer.from('png'),
      getSize: () => ({ width: 320, height: 120 }),
    })),
  };
  return {
    contents: contents as never,
    sent,
    capturePage: contents.capturePage,
  };
};

type Options = Parameters<typeof startMcpBridgeRuntime>[0];
const setup = (options: Partial<Options> = {}) =>
  startMcpBridgeRuntime({
    getActiveContents: () => null,
    commitOperator: async () => {
      throw new Error('Unexpected MCP write');
    },
    createHandler: (deps) => createMcpRequestHandler(deps),
    publishStatus: () => undefined,
    ...options,
  });

const connect = async (endpoint: string, token: string) => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  return client;
};

it('routes authenticated agent calls to the owning editor and revokes expired credentials', async () => {
  const owner = editor();
  const foreground = editor();
  let sessionToken: string | undefined = createMcpBearerToken();
  const read = vi
    .fn<(_contents: unknown, _request: unknown) => Promise<typeof appState>>()
    .mockResolvedValue(appState);
  const runtime = await setup({
    getActiveContents: () => foreground.contents,
    getSessionContents: (token) =>
      token === sessionToken ? owner.contents : null,
    createHandler: ({ contents, ...deps }) =>
      createMcpRequestHandler({
        ...deps,
        readSession: (request) => read(contents, request),
      }),
  });
  const client = await connect(runtime.endpoint, sessionToken);
  try {
    expect(
      (await client.listTools()).tools.some(
        ({ name }) => name === TOOL_NAMES.appState,
      ),
    ).toBe(true);
    const pending = client.callTool({ name: TOOL_NAMES.appState });
    expect((await pending).content).toEqual([
      { type: 'text', text: expect.stringContaining('procurement') },
    ]);
    expect(read).toHaveBeenCalledExactlyOnceWith(owner.contents, {
      method: TOOL_NAMES.appState,
    });
    expect(owner.sent).toEqual([]);
    expect(runtime.status()).toMatchObject({ listening: true, calls: 1 });
    expect(JSON.stringify(runtime.status())).not.toContain(runtime.token);
    sessionToken = undefined;
    await expect(
      client.callTool({ name: TOOL_NAMES.appState }),
    ).rejects.toMatchObject({ code: 401 });
    expect(foreground.sent).toEqual([]);
  } finally {
    await client.close();
    await runtime.dispose();
  }
});

it('routes a write once to the CLI with its operation identity and no renderer round trip', async () => {
  const owner = editor();
  const operationId = randomUUID();
  const operation = {
    operationId,
    status: 'committed',
    revision: 3,
    editorSessionId: randomUUID(),
    checkpointId: randomUUID(),
    sourceDigest: `sha256:${'0'.repeat(64)}`,
  } as const;
  const writer = vi.fn<Options['commitOperator']>().mockResolvedValue({
    success: true,
    appliedCommands: ['trace_evidence'],
    createdIds: [],
    createdEntities: [],
    revision: 3,
    undoable: true,
    diagnostics: [],
    operation,
  });
  const runtime = await setup({
    getActiveContents: () => owner.contents,
    commitOperator: writer,
    createHandler: (deps) =>
      createMcpRequestHandler({
        ...deps,
        readSession: async () => ({
          document: createEmptyDomainModel(),
          summary: { contracts: 0, fulfillments: 0, entities: 0, rules: 0 },
        }),
      }),
  });
  const client = await connect(runtime.endpoint, runtime.token);
  try {
    const input = {
      anchorEvidenceRef: 'evidence.receipt',
      tracesTo: [{ targetRef: 'evidence.request' }],
    };
    const pending = client.callTool({
      name: TOOL_NAMES.trace_evidence,
      arguments: input,
      _meta: { 'evidence/modelOperation': { operationId } },
    });
    const reply = await pending;
    expect(owner.sent).toEqual([]);
    expect(writer).toHaveBeenCalledWith(
      owner.contents,
      expect.objectContaining({
        operator: 'trace_evidence',
        command: {
          operator: 'trace_evidence',
          input: expect.objectContaining(input),
        },
        baseline: expect.objectContaining({ manifest: expect.any(Object) }),
      }),
      operationId,
      true,
    );
    expect(writer).toHaveBeenCalledTimes(1);
    expect(reply).toMatchObject({
      content: [{ type: 'text', text: expect.any(String) }],
      structuredContent: { operation },
    });
    const [{ text }] = reply.content as [{ text: string }];
    expect(JSON.parse(text)).toMatchObject({ success: true });
  } finally {
    await client.close();
    await runtime.dispose();
  }
});

it('captures only the authorized canvas and restores its controls', async () => {
  const owner = editor();
  const runtime = await setup({ getActiveContents: () => owner.contents });
  const client = await connect(runtime.endpoint, runtime.token);
  try {
    const pending = client.callTool({ name: TOOL_NAMES.screenshot });
    await vi.waitFor(() => expect(owner.sent).toHaveLength(1));
    const { requestId } = owner.sent[0]!.payload as { requestId: string };
    runtime.respond(editor().contents, {
      requestId,
      success: true,
      result: null,
    });
    const rect = { x: 24, y: 24, width: 320, height: 120 };
    runtime.respond(owner.contents, { requestId, success: true, result: rect });
    expect((await pending).content).toContainEqual({
      type: 'image',
      mimeType: 'image/png',
      data: Buffer.from('png').toString('base64'),
    });
    expect(owner.capturePage).toHaveBeenCalledWith(rect);
    expect(owner.sent.slice(1).map(({ payload }) => payload)).toEqual([
      true,
      false,
    ]);
  } finally {
    await client.close();
    await runtime.dispose();
  }
});
