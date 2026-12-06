import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { createEvidenceMcpBridgeClient } from '@evidence-poc/evidence-mcp';
import { describe, expect, it, vi } from 'vitest';

import type { McpStatus } from '@evidence-poc/desktop-contracts/mcpIpc';
import { startMcpBridgeRuntime } from './mcpBridgeRuntime.js';
import { createMcpRequestHandler } from './mcpRequestHandler.js';

const endpointFor = (name: string): string =>
  join(tmpdir(), `evidence-mcp-runtime-${process.pid}-${name}.sock`);

const deliveryService = () => ({
  topology: async () => ({
    modelId: 'product-procurement',
    modelName: '商品采购',
    modelVersion: '1.1.0',
    contexts: [],
    links: [],
    limitations: [],
  }),
  nextHops: vi.fn(async () => ({ entrypoints: [] })),
  openapi: async () => ({
    modelId: 'product-procurement',
    modelVersion: '1.1.0',
    pathCount: 0,
    document: {},
    limitations: [],
  }),
});

const appState = {
  isRunning: true,
  activeProject: {
    rootPath: '/models/procurement',
    modelRoot: '/models/procurement/.evidence/model',
    modelId: 'product-procurement',
    modelVersion: '1.1.0',
    documentRevision: 2,
  },
  selection: null,
  sensorsSummary: null,
  mcp: { connections: 0, calls: 0 },
};

/**
 * Stands in for the renderer: `webContents.send` records the request and the
 * test answers it through `runtime.respond`.
 */
const fakeContents = () => {
  const sent: { channel: string; payload: unknown }[] = [];
  const contents = {
    isDestroyed: () => false,
    send: (channel: string, payload: unknown) => {
      sent.push({ channel, payload });
    },
    capturePage: vi.fn(async () => ({
      toPNG: () => Buffer.from('png'),
      getSize: () => ({ width: 320, height: 120 }),
    })),
  };

  return { contents, sent };
};

describe('startMcpBridgeRuntime', () => {
  it('round-trips a renderer-bound call over the socket', async () => {
    const endpoint = endpointFor('roundtrip');
    const { contents, sent } = fakeContents();
    const statuses: McpStatus[] = [];
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => contents as never,
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      createHandler: ({ renderer, applyModelPatch, capture, onCall }) =>
        createMcpRequestHandler({
          renderer,
          applyModelPatch,
          capture,
          delivery: deliveryService(),
          sensors: {
            readKeyDataAudit: async () => ({
              producedBy: 'unavailable',
              keyDataCount: 0,
              counts: {},
              needsDecision: [],
              derived: [],
              note: '',
            }),
            checkStageGate: async () => ({
              passed: true,
              exitCode: 0,
              blockingReasons: [],
            }),
          },
          onCall,
        }),
      publishStatus: (status) => statuses.push(status),
    });

    try {
      const client = createEvidenceMcpBridgeClient({ endpoint });
      const pending = client.getAppState();

      await vi.waitFor(() => {
        expect(sent).toHaveLength(1);
      });

      const [{ payload }] = sent;
      const request = payload as { requestId: string };

      runtime.respond(contents as never, {
        requestId: request.requestId,
        success: true,
        result: appState,
      });

      await expect(pending).resolves.toMatchObject({
        activeProject: { modelId: 'product-procurement' },
      });
      expect(runtime.status()).toMatchObject({ listening: true, calls: 1 });
      expect(statuses.at(-1)?.calls).toBe(1);
    } finally {
      await runtime.dispose();
    }
  });

  it('routes ACP calls only to their owning editor and rejects expired tokens', async () => {
    const endpoint = endpointFor('acp');
    const owner = fakeContents();
    const foreground = fakeContents();
    const token = randomUUID();
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => foreground.contents as never,
      getSessionContents: (sessionToken) =>
        sessionToken === token ? (owner.contents as never) : null,
      applyModelPatch: async () => {
        throw new Error('read test');
      },
      createHandler:
        ({ renderer }) =>
        async (request) => {
          if (request.method !== 'get_app_state')
            throw new Error('Unexpected MCP request');
          return (await renderer(request.method, request)) as typeof appState;
        },
      publishStatus: () => undefined,
    });
    try {
      const pending = createEvidenceMcpBridgeClient({
        endpoint,
        sessionToken: token,
      }).getAppState();
      await vi.waitFor(() => expect(owner.sent).toHaveLength(1));
      expect(owner.sent[0].payload).toMatchObject({
        method: 'get_app_state',
        payload: { method: 'get_app_state' },
      });
      expect(JSON.stringify(owner.sent)).not.toContain(token);
      expect(foreground.sent).toEqual([]);
      const { requestId } = owner.sent[0].payload as { requestId: string };
      runtime.respond(owner.contents as never, {
        requestId,
        success: true,
        result: appState,
      });
      await expect(pending).resolves.toEqual(appState);
      await expect(
        createEvidenceMcpBridgeClient({
          endpoint,
          sessionToken: randomUUID(),
        }).getAppState(),
      ).rejects.toMatchObject({ code: 'NO_ACTIVE_PROJECT' });
      expect(foreground.sent).toEqual([]);
    } finally {
      await runtime.dispose();
    }
  });

  it('surfaces a renderer error as a rejection', async () => {
    const endpoint = endpointFor('error');
    const { contents, sent } = fakeContents();
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => contents as never,
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      createHandler: ({ renderer, applyModelPatch, capture, onCall }) =>
        createMcpRequestHandler({
          renderer,
          applyModelPatch,
          capture,
          delivery: deliveryService(),
          sensors: {
            readKeyDataAudit: async () => ({
              producedBy: 'unavailable',
              keyDataCount: 0,
              counts: {},
              needsDecision: [],
              derived: [],
              note: '',
            }),
            checkStageGate: async () => ({
              passed: true,
              exitCode: 0,
              blockingReasons: [],
            }),
          },
          onCall,
        }),
      publishStatus: () => undefined,
    });

    try {
      const client = createEvidenceMcpBridgeClient({ endpoint });
      const pending = client.getSelectedEntity();

      await vi.waitFor(() => {
        expect(sent).toHaveLength(1);
      });

      const { requestId } = sent[0]!.payload as { requestId: string };

      runtime.respond(contents as never, {
        requestId,
        success: false,
        error: { code: 'NO_SELECTION', message: '画布上没有选中的业务对象。' },
      });

      await expect(pending).rejects.toThrowError(/没有选中的业务对象/);
      expect(runtime.status().error).toContain('没有选中的业务对象');
    } finally {
      await runtime.dispose();
    }
  });

  it('captures the canvas and restores chrome afterwards', async () => {
    const endpoint = endpointFor('capture');
    const { contents, sent } = fakeContents();
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => contents as never,
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      createHandler: ({ renderer, applyModelPatch, capture, onCall }) =>
        createMcpRequestHandler({
          renderer,
          applyModelPatch,
          capture,
          delivery: deliveryService(),
          sensors: {
            readKeyDataAudit: async () => ({
              producedBy: 'unavailable',
              keyDataCount: 0,
              counts: {},
              needsDecision: [],
              derived: [],
              note: '',
            }),
            checkStageGate: async () => ({
              passed: true,
              exitCode: 0,
              blockingReasons: [],
            }),
          },
          onCall,
        }),
      publishStatus: () => undefined,
    });

    try {
      const client = createEvidenceMcpBridgeClient({ endpoint });
      const pending = client.getScreenshot({
        targetNodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      });

      await vi.waitFor(() => {
        expect(sent).toHaveLength(1);
      });

      runtime.respond(contents as never, {
        requestId: (sent[0]!.payload as { requestId: string }).requestId,
        success: true,
        result: { x: 24, y: 24, width: 320, height: 120 },
      });

      await expect(pending).resolves.toMatchObject({
        nodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        width: 320,
        height: 120,
      });
      expect(contents.capturePage).toHaveBeenCalledWith({
        x: 24,
        y: 24,
        width: 320,
        height: 120,
      });
      expect(
        sent.filter((entry) => entry.channel.endsWith('capture-mode')),
      ).toEqual([
        { channel: 'evidence:mcp:capture-mode', payload: true },
        { channel: 'evidence:mcp:capture-mode', payload: false },
      ]);
    } finally {
      await runtime.dispose();
    }
  });

  it('refuses model calls when no editor window is open', async () => {
    const endpoint = endpointFor('nowindow');
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => null,
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      createHandler: ({ renderer, applyModelPatch, capture, onCall }) =>
        createMcpRequestHandler({
          renderer,
          applyModelPatch,
          capture,
          delivery: deliveryService(),
          sensors: {
            readKeyDataAudit: async () => ({
              producedBy: 'unavailable',
              keyDataCount: 0,
              counts: {},
              needsDecision: [],
              derived: [],
              note: '',
            }),
            checkStageGate: async () => ({
              passed: true,
              exitCode: 0,
              blockingReasons: [],
            }),
          },
          onCall,
        }),
      publishStatus: () => undefined,
    });

    try {
      const client = createEvidenceMcpBridgeClient({ endpoint });

      await expect(client.getDomainModel({})).rejects.toThrowError(
        /没有打开的模型窗口/,
      );
    } finally {
      await runtime.dispose();
    }
  });
  it('forwards a write ticket to its editor and accepts replies only from that editor', async () => {
    const endpoint = endpointFor('write');
    const { contents, sent } = fakeContents();
    const { contents: other } = fakeContents();
    const patch = {
      operator: 'apply_model_patch' as const,
      rationale: '修改名称',
      patches: [
        { op: 'replace' as const, path: '/manifest/name', value: 'new' },
      ],
    };
    const writer = vi.fn<
      Parameters<typeof startMcpBridgeRuntime>[0]['applyModelPatch']
    >((_contents, _patch, authorize) => authorize('write-ticket'));
    const runtime = await startMcpBridgeRuntime({
      endpoint,
      getActiveContents: () => contents as never,
      applyModelPatch: writer,
      createHandler:
        ({ applyModelPatch }) =>
        async (request) => {
          if (request.method !== 'apply_model_patch')
            throw new Error('Unexpected MCP request');
          return applyModelPatch(request.patch);
        },
      publishStatus: () => undefined,
    });
    try {
      const client = createEvidenceMcpBridgeClient({ endpoint });
      const pending = client.applyModelPatch(patch);
      await vi.waitFor(() => expect(sent).toHaveLength(1));
      expect(writer).toHaveBeenCalledWith(
        contents,
        patch,
        expect.any(Function),
      );
      const request = sent[0].payload as { requestId: string };
      expect(request).toEqual({
        requestId: expect.any(String),
        method: 'commit_model_patch',
        payload: 'write-ticket',
      });
      runtime.respond(other as never, {
        requestId: request.requestId,
        success: true,
        result: 'wrong editor',
      });
      const result = {
        success: true,
        appliedCommands: [patch.operator],
        createdIds: [],
        revision: 2,
        undoable: true,
        diagnostics: [],
      };
      runtime.respond(contents as never, {
        requestId: request.requestId,
        success: true,
        result,
      });
      await expect(pending).resolves.toEqual(result);
    } finally {
      await runtime.dispose();
    }
  });
});
