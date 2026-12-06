import { describe, expect, it } from 'vitest';

import type {
  EvidenceMcpAppRequest,
  McpAppState,
  McpStageGateResult,
} from '@evidence-poc/evidence-mcp';

import {
  createMcpRequestHandler,
  type McpSensorService,
} from './mcpRequestHandler.js';

/** A delivery read that answers without projecting a real project. */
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

const appState = (): McpAppState => ({
  isRunning: true,
  activeProject: {
    rootPath: '/models/procurement',
    modelRoot: '/models/procurement/.evidence/model',
    modelId: 'product-procurement',
    modelVersion: '1.1.0',
    documentRevision: 4,
  },
  selection: {
    kind: 'entities' as const,
    primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
    attributeName: null,
  },
  sensorsSummary: null,
  mcp: { connections: 1, calls: 2 },
});

const sensors = (): McpSensorService & {
  keyDataCalls: string[];
  gateCalls: { rootPath: string; target: string }[];
} => {
  const keyDataCalls: string[] = [];
  const gateCalls: { rootPath: string; target: string }[] = [];

  return {
    keyDataCalls,
    gateCalls,
    readKeyDataAudit: async (rootPath) => {
      keyDataCalls.push(rootPath);

      return {
        producedBy: 'native',
        keyDataCount: 3,
        counts: { 'needs-decision': 1 },
        needsDecision: [],
        derived: [],
        note: '待决清单',
      };
    },
    checkStageGate: async (input): Promise<McpStageGateResult> => {
      gateCalls.push({ rootPath: input.rootPath, target: input.target });

      return {
        passed: false,
        exitCode: 1,
        blockingReasons: ['key data decision owed'],
      };
    },
  };
};

describe('createMcpRequestHandler', () => {
  it('sends reads to the editor and patches to the main-process writer', async () => {
    const seen: { method: string; payload: unknown }[] = [];
    const handler = createMcpRequestHandler({
      applyModelPatch: async (patch) => {
        seen.push({ method: 'main_commit', payload: patch });
        return {
          success: true,
          appliedCommands: [patch.operator],
          createdIds: [],
          createdEntities: [],
          revision: 5,
          undoable: true,
          diagnostics: [],
        };
      },
      renderer: async (method, payload) => {
        seen.push({ method, payload });

        return appState();
      },
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async () => ({ data: 'ZmFrZQ==', width: 1, height: 1 }),
    });

    await handler({ method: 'get_app_state' });
    await handler({
      method: 'apply_model_patch',
      patch: {
        operator: 'apply_model_patch',
        rationale: '补充来源',
        patches: [
          { op: 'replace', path: '/entities/0/label', value: 'updated' },
        ],
      },
    });

    expect(seen.map((entry) => entry.method)).toEqual([
      'get_app_state',
      'main_commit',
    ]);
    expect(seen[1]?.payload).toMatchObject({ rationale: '补充来源' });
  });

  it('runs the key data audit for the active project root', async () => {
    const service = sensors();
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async () => appState(),
      delivery: deliveryService(),
      sensors: service,
      capture: async () => ({ data: '', width: 1, height: 1 }),
    });

    const result = await handler({ method: 'get_key_data_audit' });

    expect(service.keyDataCalls).toEqual(['/models/procurement']);
    expect(result).toMatchObject({ producedBy: 'native' });
  });

  it('refuses sensor work when no project is open', async () => {
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async () => ({
        ...appState(),
        activeProject: null,
      }),
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async () => ({ data: '', width: 1, height: 1 }),
    });

    await expect(
      handler({ method: 'run_stage_gate', target: 'api' }),
    ).rejects.toMatchObject({ code: 'NO_ACTIVE_PROJECT' });
  });

  it('captures the rect the renderer measured', async () => {
    const captured: { x: number; y: number; width: number; height: number }[] =
      [];
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async (method) =>
        method === 'get_capture_rect'
          ? { x: 24, y: 24, width: 320, height: 120 }
          : appState(),
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async (rect) => {
        captured.push(rect);

        return { data: 'ZmFrZQ==', width: 320, height: 120 };
      },
    });

    const result = await handler({
      method: 'get_canvas_screenshot',
      targetNodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });

    expect(captured).toEqual([{ x: 24, y: 24, width: 320, height: 120 }]);
    expect(result).toMatchObject({
      nodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      mimeType: 'image/png',
      data: 'ZmFrZQ==',
    });
  });

  it('reports an empty canvas instead of an empty image', async () => {
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async () => null,
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async () => ({ data: '', width: 0, height: 0 }),
    });

    await expect(
      handler({ method: 'get_canvas_screenshot' }),
    ).rejects.toMatchObject({ code: 'SCREENSHOT_FAILED' });
  });

  it('rejects the removed replay method instead of returning an empty success', async () => {
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async () => appState(),
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async () => ({ data: '', width: 0, height: 0 }),
    });
    await expect(
      handler({
        method: 'run_scenario_replay',
      } as unknown as EvidenceMcpAppRequest),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_METHOD' });
  });
  it('counts served calls', async () => {
    const calls: EvidenceMcpAppRequest['method'][] = [];
    const handler = createMcpRequestHandler({
      applyModelPatch: async () => {
        throw new Error('Unexpected MCP write');
      },
      renderer: async () => appState(),
      delivery: deliveryService(),
      sensors: sensors(),
      capture: async () => ({ data: '', width: 1, height: 1 }),
      onCall: (method) => calls.push(method),
    });

    await handler({ method: 'get_domain_model', includeRules: false });

    expect(calls).toEqual(['get_domain_model']);
  });
});
