import { createAcceptanceModel } from '@evidence/api/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createInProcessMcpSession } from '../runtime/inProcessMcpSession.js';
import type { EvidenceMcpAppClient } from '../types.js';
import { createEvidenceMcpServer } from './mcpServer.js';
import { TOOL_NAMES } from './toolset.js';

const client = (): EvidenceMcpAppClient => ({
  readModelDiagnostics: vi.fn(async () => ({ value: null })),
  getModelHistory: vi.fn(async () => ({
    revision: 3,
    total: 0,
    transactions: [],
  })),
  getAppState: vi.fn(async () => ({
    isRunning: true,
    activeProject: {
      rootPath: '/repo',
      modelRoot: '/repo/.evidence/model',
      modelId: 'product-procurement',
      documentRevision: 3,
    },
    selection: null,
    sensorsSummary: null,
    mcp: { connections: 1, calls: 0 },
  })),
  getDomainModel: vi.fn(async () => ({
    document: {
      manifest: {
        type: 'fm_model' as const,
        id: 'product-procurement',
        name: '商品采购（Product Procurement）',
        ruleLanguage: 'CEL' as const,
        entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
      },
      entities: [],
      relationships: [],
      stories: [],
      readStories: [],
      journeys: [],
      rules: [],
    },
    summary: { contracts: 1, fulfillments: 1, entities: 0, rules: 0 },
  })),
  getScreenshot: vi.fn(async () => ({
    nodeId: null,
    width: 10,
    height: 10,
    mimeType: 'image/png' as const,
    data: 'ZmFrZQ==',
  })),
  commitOperator: vi.fn<EvidenceMcpAppClient['commitOperator']>(
    async (patch) => ({
      success: true,
      appliedCommands: [patch.operator],
      createdIds: [],
      createdEntities: [],
      revision: 4,
      undoable: true,
      diagnostics: [],
    }),
  ),
  runStageGate: vi.fn(async () => ({
    passed: false,
    exitCode: 1,
    blockingReasons: ['key data decision owed'],
  })),
  getApiNetworkNextHops: vi.fn(async () => ({ entrypoints: [] })),
  getApiTopology: vi.fn(async () => ({
    modelId: 'product-procurement',
    modelName: '商品采购',
    contexts: [],
    links: [],
    limitations: [],
  })),
  previewOpenApiContract: vi.fn(async () => ({
    modelId: 'product-procurement',
    pathCount: 0,
    document: {},
    limitations: [],
  })),
});

let connected: Client | null = null;

afterEach(async () => {
  await connected?.close();
  connected = null;
});

describe('createEvidenceMcpServer', () => {
  it('returns the same target and revision when an agent rechecks the saved outcome', async () => {
    const document = createAcceptanceModel();
    const host = createInProcessMcpSession({
      rootPath: '/repo',
      modelRoot: '/repo/.evidence/model',
      initial: { document, revision: 10 },
    });
    const server = createEvidenceMcpServer({ appClient: host.client });
    const [agentTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const agent = new Client({ name: 'receipt-test', version: '0.0.1' });
    connected = agent;
    await agent.connect(agentTransport);

    const story = { ...document.stories[0]!, title: '核对收款凭证' };
    const saved = await agent.callTool({
      name: TOOL_NAMES.upsert_stories,
      arguments: { stories: [{ kind: 'fulfillment', story }] },
    });
    expect(saved.isError).not.toBe(true);
    const savedContent = saved.content as { text: string }[];
    const { receiptId } = JSON.parse(savedContent[0]!.text) as {
      receiptId: string;
    };
    const rechecked = await agent.callTool({
      name: TOOL_NAMES.runSensors,
      arguments: { receiptId },
    });
    expect(rechecked.isError).not.toBe(true);
    const recheckedContent = rechecked.content as { text: string }[];
    expect(JSON.parse(recheckedContent[0]!.text)).toMatchObject({
      receiptId,
      submittedRevision: 11,
      saveStatus: 'saved',
      check: { stage: 'recheck', checkedRevision: 11 },
      replay: {
        status: 'passed',
        targets: [{ storyId: story.id, status: 'passed' }],
      },
    });
    expect(await host.client.getModelHistory({})).toMatchObject({
      revision: 11,
      total: 1,
    });
  });
  it('lists the tools with their read-only annotations', async () => {
    const server = createEvidenceMcpServer({ appClient: client() });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    await server.connect(serverTransport);

    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const { tools } = await mcp.listTools();

    expect(tools.map((tool) => tool.name)).toContain(TOOL_NAMES.appState);
    expect(tools.map(({ name }) => name).sort()).toEqual(
      Object.values(TOOL_NAMES).sort(),
    );
    expect(
      tools.find(({ name }) => name === TOOL_NAMES.inspectContextMap)
        ?.annotations,
    ).toMatchObject({ readOnlyHint: true });
    expect(
      tools.find(({ name }) => name === TOOL_NAMES.scanModelHealth)
        ?.annotations,
    ).toMatchObject({ readOnlyHint: true });
    expect(
      tools.find(({ name }) => name === TOOL_NAMES.upsert_entities)
        ?.annotations,
    ).toMatchObject({ readOnlyHint: false });
    expect(
      tools.find(({ name }) => name === 'grow_fulfillment')?.inputSchema,
    ).toHaveProperty('properties.rules');
  });

  it('rejects malformed shared operator input over the real MCP transport before loading or patching', async () => {
    const appClient = client();
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const pair = {
      evidenceRef: '367801a6-62a9-50b5-a9f7-104ef020d9b7',
      request: {
        mode: 'create',
        key: 'request.refund',
        name: 'Refund',
        label: '退款申请',
      },
    };
    for (const input of [
      { ...pair, request: { ...pair.request, id: 'Invalid Id' } },
      { ...pair, extra: true },
    ]) {
      const result = await mcp.callTool({
        name: 'upsert_entities',
        arguments: input,
      });
      expect(result.isError).toBe(true);
    }
    expect(appClient.getDomainModel).not.toHaveBeenCalled();
    expect(appClient.commitOperator).not.toHaveBeenCalled();
  });

  it('checks mutually exclusive evaluation modes over the MCP transport', async () => {
    const appClient = client();
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const result = await mcp.callTool({
      name: TOOL_NAMES.evaluateRuleOrScenario,
      arguments: { mode: 'scenario', storyId: 'payment', inputs: {} },
    });
    expect(result.isError).toBe(true);
    expect(appClient.getDomainModel).not.toHaveBeenCalled();
  });

  it('rejects obsolete tool arguments at the MCP boundary before touching the model', async () => {
    const appClient = client();
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    for (const [name, args, hint] of [
      [
        TOOL_NAMES.focusContext,
        { gapSlotFocus: {}, storyReviewFocus: {} },
        'gapSlotFocus',
      ],
      [
        TOOL_NAMES.upsert_relationships,
        {
          relationships: [
            { kind: 'references', proposalRef: 'proposal.quote' },
          ],
        },
        'proposalRef',
      ],
      [
        TOOL_NAMES.upsert_entities,
        { entities: [{ ref: 'evidence.quote', id: 'injected' }] },
        'id',
      ],
    ] as const) {
      const result = await mcp.callTool({ name, arguments: args });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toContain(hint);
    }
    expect(appClient.getAppState).not.toHaveBeenCalled();
    expect(appClient.getDomainModel).not.toHaveBeenCalled();
    expect(appClient.commitOperator).not.toHaveBeenCalled();

    const current = await mcp.callTool({
      name: TOOL_NAMES.focusContext,
      arguments: {},
    });
    expect(current.isError).toBeUndefined();
    expect(JSON.stringify(current.content)).toContain('selection');
  });

  it('returns a tool error when the desktop call fails', async () => {
    const appClient = client();
    vi.mocked(appClient.getDomainModel).mockRejectedValue(
      new Error('model is unavailable'),
    );
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    await server.connect(serverTransport);

    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const result = await mcp.callTool({
      name: TOOL_NAMES.focusContext,
      arguments: {},
    });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('model is unavailable');
  });

  it('answers a read-only call with the projected payload', async () => {
    const server = createEvidenceMcpServer({ appClient: client() });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    await server.connect(serverTransport);

    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const result = await mcp.callTool({
      name: TOOL_NAMES.domainModel,
      arguments: { contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe' },
    });
    const [content] = result.content as { type: string; text: string }[];

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(content!.text)).toMatchObject({
      summary: { contracts: 1 },
    });
  });
});
