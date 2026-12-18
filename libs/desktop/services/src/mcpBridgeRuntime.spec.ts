import { createEmptyDomainModel } from '@evidence/schema';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createMcpBearerToken, TOOL_NAMES } from '@evidence/mcp';
import { expect, it, vi } from 'vitest';
import { startMcpBridgeRuntime } from './mcpBridgeRuntime.js';
import { createMcpRequestHandler } from './mcpRequestHandler.js';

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

it('routes authenticated ACP calls to the owning editor and revokes expired credentials', async () => {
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

it('keeps the renderer authorization ticket and rejects another window’s reply', async () => {
  const owner = editor();
  const other = editor();
  const writer = vi.fn<Options['commitOperator']>(
    (_editor, _patch, authorize) => authorize('write-ticket'),
  );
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
    });
    await vi.waitFor(() => expect(owner.sent).toHaveLength(1));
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
      expect.any(Function),
    );
    const { requestId } = owner.sent[0]!.payload as { requestId: string };
    expect(owner.sent[0]!.payload).toEqual({
      requestId,
      method: 'commit_model_patch',
      payload: 'write-ticket',
    });
    runtime.respond(other.contents, {
      requestId,
      success: true,
      result: { success: false, error: 'wrong window' },
    });
    runtime.respond(owner.contents, {
      requestId,
      success: true,
      result: { success: true },
    });
    const reply = await pending;
    expect(reply).toMatchObject({
      content: [{ type: 'text', text: expect.any(String) }],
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
