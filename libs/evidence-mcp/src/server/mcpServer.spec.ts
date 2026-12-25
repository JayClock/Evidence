import { createAcceptanceModel } from '@evidence/api/testing';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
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
  getModelOperation: vi.fn(async () => ({ operations: [] })),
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
      tools.find(({ name }) => name === TOOL_NAMES.modelOperation)?.annotations,
    ).toMatchObject({ readOnlyHint: true });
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

  it('exposes a correctable field without forwarding raw story validation errors', async () => {
    const session = createInProcessMcpSession({
      rootPath: '/repo',
      modelRoot: '/repo/.evidence/model',
      initial: { document: createProcurementModel(), revision: 3 },
    });
    const server = createEvidenceMcpServer({ appClient: session.client });
    const [local, remote] = InMemoryTransport.createLinkedPair();
    await server.connect(remote);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(local);
    for (const field of ['id', 'signed_at']) {
      const story = createPaymentStory();
      story.steps[0]!.values = { quantity: 1, [field]: 'private-value' };
      const result = await mcp.callTool({
        name: 'upsert_stories',
        arguments: { stories: [{ kind: 'fulfillment', story }] },
      });
      expect(result).toMatchObject({
        isError: true,
        content: [{ text: expect.stringContaining('OPERATION_FAILED') }],
        structuredContent: {
          error: {
            code: 'story.value',
            target: { path: ['stories', 0, 'steps', 0, 'values', field] },
            actions: [{ kind: 'correct_arguments' }],
          },
        },
      });
      expect(JSON.stringify(result)).not.toMatch(
        /private-value|domain model issue/,
      );
    }
    expect(session.getSnapshot()).toMatchObject({ revision: 3, history: [] });
  });

  it('reports model failures with executable recovery without converting a missing update into a create', async () => {
    const model = createProcurementModel();
    const existing = model.relationships[0]!;
    const session = createInProcessMcpSession({
      rootPath: '/repo',
      modelRoot: '/repo/.evidence/model',
      initial: { document: model, revision: 3 },
    });
    const commitOperator = vi.fn(session.client.commitOperator);
    const server = createEvidenceMcpServer({
      appClient: { ...session.client, commitOperator },
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);
    const update = (args: Record<string, unknown>) =>
      mcp.callTool({
        name: TOOL_NAMES.upsert_relationships,
        arguments: { relationships: [args] },
      });
    const { sourceRef, targetRef, kind } = existing;
    const endpoints = { sourceRef, targetRef, kind };
    const missing = await update({ ...endpoints, relationshipId: 'auto' });
    expect(missing).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: 'relationship.notFound',
          reason: 'not_found',
          operation: TOOL_NAMES.upsert_relationships,
          target: { kind: 'relationship', reference: 'auto' },
          actions: [
            { kind: 'lookup', tool: TOOL_NAMES.domainModel },
            { kind: 'correct_arguments' },
          ],
        },
      },
    });
    expect(session.snapshot()?.document.relationships).toEqual(
      model.relationships,
    );
    const lookup = missing.structuredContent as {
      error: {
        actions: { tool: string; arguments: Record<string, unknown> }[];
      };
    };
    const action = lookup.error.actions[0]!;
    const verified = await mcp.callTool({
      name: action.tool,
      arguments: action.arguments,
    });
    expect(verified).not.toHaveProperty('structuredContent');
    expect(verified.content).toEqual([
      { type: 'text', text: expect.stringContaining(existing.id) },
    ]);

    const conflict = await update({
      relationshipId: existing.id,
      sourceRef: targetRef,
    });
    expect(conflict).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: 'relationship.shape',
          reason: 'invalid_endpoint',
          target: { reference: existing.id },
          actions: [{ kind: 'lookup' }, { kind: 'correct_arguments' }],
        },
      },
    });
    await expect(
      update({ ...endpoints, targetRef: sourceRef }),
    ).resolves.toMatchObject({
      isError: true,
      structuredContent: { error: { reason: 'invalid_endpoint' } },
    });
    const absentStory = await mcp.callTool({
      name: TOOL_NAMES.inspectStory,
      arguments: { storyId: 'unknown-story' },
    });
    expect(absentStory).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          reason: 'not_found',
          target: { kind: 'flow', reference: 'unknown-story' },
          actions: [{ kind: 'lookup', tool: TOOL_NAMES.inspectStory }],
        },
      },
    });
    await expect(
      mcp.callTool({
        name: TOOL_NAMES.delete_stories,
        arguments: { storyIds: ['unknown-story'] },
      }),
    ).resolves.toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: 'story.notFound',
          reason: 'not_found',
          target: { kind: 'story', reference: 'unknown-story' },
        },
      },
    });
    expect(session.snapshot()?.revision).toBe(3);

    const corrected = await update({
      relationshipId: existing.id,
      label: '核对后修改关系',
    });
    expect(corrected).not.toHaveProperty('isError');
    expect(session.snapshot()?.document.relationships[0]).toMatchObject({
      ...endpoints,
      id: existing.id,
      label: '核对后修改关系',
    });
    expect(session.snapshot()?.revision).toBe(4);

    // An explicitly requested new edge uses endpoints alone. Remove the
    // existing edge in a new snapshot so the call must actually create it.
    const newModel = {
      ...model,
      relationships: model.relationships.filter(
        (edge) => edge.id !== existing.id,
      ),
    };
    session.replace({ document: newModel, revision: 5 });
    const created = await update(endpoints);
    expect(created).not.toHaveProperty('isError');
    expect(created).not.toHaveProperty('structuredContent');
    expect(session.snapshot()?.revision).toBe(6);
    expect(session.snapshot()?.document.relationships).toContainEqual(
      expect.objectContaining(endpoints),
    );
    expect(commitOperator).toHaveBeenCalledTimes(6);
  });

  it('directs a rejected operator back to review without reporting a write', async () => {
    const appClient = client();
    vi.mocked(appClient.commitOperator).mockResolvedValueOnce({
      success: false,
      code: 'review.required',
      error: 'approval denied',
      revision: 3,
      undoable: false,
      diagnostics: [],
    });
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);
    const rejected = await mcp.callTool({
      name: TOOL_NAMES.update_model_manifest,
      arguments: { name: 'change without approval' },
    });
    expect(rejected).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: 'review.required',
          reason: 'review_required',
          actions: [{ kind: 'request_review' }],
        },
      },
    });
    expect(appClient.commitOperator).toHaveBeenCalledOnce();
  });

  it('lets an agent recover a missing ID through the catalog and continue with an exact typed read', async () => {
    const appClient = client();
    const { document, summary } = await appClient.getDomainModel({});
    const story = createPaymentStory();
    const journey = {
      type: 'journey' as const,
      id: 'finance-flow',
      title: '财务核算全程',
      rootStoryId: story.id,
      roleBindings: [],
      prerequisiteBindings: [],
    };
    document.stories = [story];
    document.journeys = [journey];
    vi.mocked(appClient.getDomainModel).mockResolvedValue({
      document,
      summary,
    });
    vi.mocked(appClient.getDomainModel).mockClear();
    const server = createEvidenceMcpServer({ appClient });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const mcp = new Client({ name: 'agent-test', version: '0.0.1' });
    connected = mcp;
    await mcp.connect(clientTransport);

    const { tools } = await mcp.listTools();
    expect(
      tools.find(({ name }) => name === TOOL_NAMES.searchModelFlows),
    ).toMatchObject({
      annotations: { readOnlyHint: true },
      inputSchema: {
        properties: {
          query: { type: 'string' },
          type: { enum: ['story', 'journey', 'domainStory', 'readStory'] },
        },
      },
    });
    const malformed = await mcp.callTool({
      name: TOOL_NAMES.searchModelFlows,
      arguments: { id: 'finance-flow', query: journey.title },
    });
    expect(malformed.isError).toBe(true);
    expect(appClient.getDomainModel).not.toHaveBeenCalled();

    const missing = await mcp.callTool({
      name: TOOL_NAMES.inspectStory,
      arguments: { storyId: 'guessed-flow', type: 'journey' },
    });
    expect(missing).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: 'flow.notFound',
          target: { kind: 'flow', reference: 'guessed-flow' },
        },
      },
      content: [{ text: expect.stringContaining('search_model_flows') }],
    });
    const catalog = await mcp.callTool({
      name: TOOL_NAMES.searchModelFlows,
      arguments: { type: 'journey' },
    });
    const [text] = catalog.content as { type: 'text'; text: string }[];
    const result = JSON.parse(text!.text);
    expect(result).toMatchObject({
      status: 'directory',
      total: 1,
      candidates: [{ id: journey.id, type: 'journey', title: journey.title }],
    });
    const read = await mcp.callTool({
      name: TOOL_NAMES.searchModelFlows,
      arguments: { query: journey.title, type: 'journey' },
    });
    const [exact] = read.content as { type: 'text'; text: string }[];
    const selection = JSON.parse(exact!.text);
    expect(selection).toMatchObject({
      status: 'exact',
      candidates: [
        { id: journey.id, match: { kind: 'exact', field: 'title' } },
      ],
    });
    const candidate = selection.candidates[0].read;
    const detail = await mcp.callTool({
      name: candidate.tool,
      arguments: candidate.arguments,
    });
    expect(detail.content).toEqual([
      { type: 'text', text: JSON.stringify({ journey }) },
    ]);
    expect(appClient.commitOperator).not.toHaveBeenCalled();
    expect(appClient.readModelDiagnostics).not.toHaveBeenCalled();
    expect(appClient.runStageGate).not.toHaveBeenCalled();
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
      expect(result).toMatchObject({
        isError: true,
        structuredContent: {
          error: {
            operation: 'upsert_entities',
            reason: 'invalid_arguments',
            actions: [{ kind: 'correct_arguments' }],
          },
        },
      });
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
