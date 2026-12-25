import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buffer } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import {
  client,
  type SessionUpdate,
  type NewSessionRequest,
} from '@agentclientprotocol/sdk';
import {
  createFauxCore,
  fauxAssistantMessage,
  fauxToolCall,
  getCurrentTools,
  normalizeContext,
} from '@earendil-works/pi-ai';
import { SettingsManager } from '@earendil-works/pi-coding-agent';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { createHarnessTelemetry } from '../telemetry/otelHarnessTracer.js';
import { expect, it, vi } from 'vitest';
import { createIsolatedPiModelRuntime } from '../completion/modelOptions.js';
import {
  composeEvidenceSystemPrompt,
  WHAT_IF_PROMPT,
} from '../prompts/index.js';
import { createPiAcpHarnessAgent } from './piAcpHarnessAgent.js';
import { connectMcpTools, MCP_WRITE_APPROVAL_MS } from './mcpToPiTools.js';

type ExportedSpan = {
  name: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  attributes: {
    key: string;
    value: { stringValue?: string; intValue?: string | number };
  }[];
};

it('exports Langfuse observations for MCP, cancellation and a disconnected model stream', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'evidence-acp-'));
  const log = path.join(directory, 'calls');
  const requested = vi.fn();
  let readyToCancel = () => undefined as void;
  const waiting = new Promise<void>((resolve) => {
    readyToCancel = resolve;
  });
  let call = 0;
  let omitUsage = false;
  let overloaded = false;
  let dropSocket: (() => void) | undefined;
  const partial = Promise.withResolvers<void>();
  const exported: ExportedSpan[] = [];
  const provider = createServer(async (req, res) => {
    if (req.url === '/api/public/otel/v1/traces') {
      const body = await buffer(req);
      const { resourceSpans } = JSON.parse(
        (req.headers['content-encoding'] === 'gzip'
          ? gunzipSync(body)
          : body
        ).toString(),
      ) as {
        resourceSpans: { scopeSpans: { spans: ExportedSpan[] }[] }[];
      };
      exported.push(
        ...resourceSpans.flatMap(({ scopeSpans }) =>
          scopeSpans.flatMap(({ spans }) => spans),
        ),
      );
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
      return;
    }
    if (!req.url?.startsWith('/v1/')) {
      req.resume();
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
      return;
    }
    let body = '';
    for await (const chunk of req) body += chunk.toString();
    requested(JSON.parse(body));
    if (overloaded) {
      res.writeHead(529, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          error: { type: 'overloaded_error', message: 'Model is overloaded' },
        }),
      );
      return;
    }
    const round = ++call;
    if (round === 3) {
      readyToCancel();
      return;
    }
    const event = (delta: object, finish_reason: string | null) =>
      `data: ${JSON.stringify({ id: 'completion', model: 'local', choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    if (round === 4) {
      dropSocket = () => res.destroy();
      res.write(
        event({ role: 'assistant', content: 'Before socket drop.' }, null),
      );
      return;
    }
    res.write(
      event({ role: 'assistant', reasoning_content: 'Check canvas. ' }, null),
    );
    if (round === 1) {
      res.write(
        event(
          {
            tool_calls: [
              {
                index: 0,
                id: `call_${round}`,
                type: 'function',
                function: { name: 'update_canvas', arguments: '{}' },
              },
            ],
          },
          null,
        ),
      );
    } else res.write(event({ content: 'Finished.' }, null));
    res.write(event({}, round === 1 ? 'tool_calls' : 'stop'));
    if (omitUsage) {
      res.end('data: [DONE]\n\n');
      return;
    }
    res.write(
      `data: ${JSON.stringify({
        id: 'completion',
        model: 'local',
        choices: [],
        usage: {
          prompt_tokens: 15,
          completion_tokens: 6,
          total_tokens: 21,
          prompt_tokens_details: { cached_tokens: 5 },
          completion_tokens_details: { reasoning_tokens: 2 },
        },
      })}\n\n`,
    );
    res.end('data: [DONE]\n\n');
  });
  await new Promise<void>((resolve) =>
    provider.listen(0, '127.0.0.1', resolve),
  );
  const { port } = provider.address() as AddressInfo;
  await writeFile(
    path.join(directory, 'models.json'),
    JSON.stringify({
      providers: {
        fixture: {
          api: 'openai-completions',
          baseUrl: `http://127.0.0.1:${port}/v1`,
          models: [
            {
              id: 'local',
              reasoning: true,
              cost: { input: 1, output: 2, cacheRead: 0.5, cacheWrite: 1 },
            },
          ],
        },
      },
    }),
  );
  const modelRuntime = await createIsolatedPiModelRuntime(directory, {
    fixture: 'fixture-key',
  });
  const telemetry = await createHarnessTelemetry({
    LANGFUSE_PUBLIC_KEY: 'fixture',
    LANGFUSE_SECRET_KEY: 'fixture',
    LANGFUSE_BASE_URL: `http://127.0.0.1:${port}`,
    LANGFUSE_TRACING_ENVIRONMENT: 'test',
    EVIDENCE_OTEL_CAPTURE_CONTENT: '1',
  });
  const harness = createPiAcpHarnessAgent({
    telemetry,
    sessionDirectory: path.join(directory, 'sessions'),
    getModelOptions: async () => ({
      agentDir: directory,
      modelRuntime,
      model: modelRuntime.getModel('fixture', 'local'),
    }),
  });
  const updates: SessionUpdate[] = [];
  const connection = client()
    .onNotification('session/update', ({ params }) => {
      const { update } = params;
      if (
        update.sessionUpdate === 'agent_message_chunk' &&
        update.content.type === 'text' &&
        update.content.text === 'Before socket drop.'
      )
        partial.resolve();
      updates.push(params.update);
    })
    .connect(harness.app);
  const { agent } = connection;
  try {
    expect(
      await agent.request('initialize', { protocolVersion: 1 }),
    ).toMatchObject({
      protocolVersion: 1,
      agentCapabilities: {
        loadSession: true,
        mcpCapabilities: { http: false, sse: false },
        sessionCapabilities: { systemPrompt: { mode: { override: {} } } },
      },
    });
    const ablatedPrompt = composeEvidenceSystemPrompt({ omit: ['whatIf'] });
    const config: NewSessionRequest = {
      cwd: directory,
      systemPrompt: {
        mode: 'override',
        content: [{ type: 'text', text: ablatedPrompt }],
      },
      mcpServers: [
        {
          name: 'canvas',
          command: process.execPath,
          args: [
            fileURLToPath(new URL('./fixtures/mcp.mjs', import.meta.url)),
            log,
          ],
          env: [],
        },
      ],
    };
    await expect(
      agent.request('session/new', {
        ...config,
        mcpServers: [...config.mcpServers, ...config.mcpServers],
      }),
    ).rejects.toMatchObject({ code: -32602 });
    await expect(
      agent.request('session/new', {
        ...config,
        systemPrompt: {
          content: [{ type: 'text', text: 'valid content' }],
          mode: 'unknown',
        },
      }),
    ).rejects.toMatchObject({ code: -32602 });
    const { sessionId } = await agent.request('session/new', config);
    const prompt = (text: string) =>
      agent.request('session/prompt', {
        sessionId,
        prompt: [{ type: 'text', text }],
      });
    expect(await prompt('update the canvas')).toMatchObject({
      stopReason: 'end_turn',
    });
    expect(await readFile(log, 'utf8')).toBe('committed\n');
    expect(
      updates.find((update) => update.sessionUpdate === 'usage_update'),
    ).toMatchObject({
      _meta: {
        'evidence/llmTurns': 2,
        'evidence/firstInputTokens': 15,
        'evidence/turnUsage': {
          llmTurns: 2,
          inputTokens: 20,
          outputTokens: 12,
          cacheReadTokens: 10,
          cacheWriteTokens: 0,
          costUsd: expect.closeTo(0.000049, 10),
        },
      },
    });
    expect(updates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sessionUpdate: 'agent_thought_chunk',
          content: { type: 'text', text: 'Check canvas. ' },
        }),
        expect.objectContaining({
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'Finished.' },
        }),
        expect.objectContaining({
          sessionUpdate: 'tool_call',
          toolCallId: 'call_1',
        }),
        expect.objectContaining({
          sessionUpdate: 'tool_call_update',
          toolCallId: 'call_1',
          status: 'completed',
        }),
      ]),
    );
    const systemMessage = requested.mock.calls[0][0].messages[0].content;
    expect(systemMessage).toContain(ablatedPrompt);
    expect(systemMessage).not.toContain(WHAT_IF_PROMPT);
    expect(
      requested.mock.calls[0][0].tools.map(
        ({ function: { name } }: { function: { name: string } }) => name,
      ),
    ).toEqual(['update_canvas', 'read_canvas']);
    const pending = prompt('cancel this turn');
    await waiting;
    await agent.notify('session/cancel', { sessionId });
    await expect(pending).resolves.toMatchObject({ stopReason: 'cancelled' });
    const disconnected = prompt('disconnect mid-stream');
    await partial.promise;
    dropSocket!();
    await expect(disconnected).resolves.toMatchObject({
      stopReason: 'end_turn',
    });
    await telemetry.shutdown();
    expect(JSON.stringify(exported)).not.toContain('evidence/turnUsage');
    const attr = (span: ExportedSpan | undefined, key: string) =>
      span?.attributes.find((entry) => entry.key === key)?.value.stringValue;
    const turns = exported.filter(
      (span) => span.name === 'invoke_agent evidence-pi',
    );
    expect(turns.map((span) => attr(span, 'evidence.stop_reason'))).toEqual([
      'end_turn',
      'cancelled',
      'end_turn',
    ]);
    const [root, cancelled, disconnectedTurn] = turns;
    expect(attr(root, 'langfuse.observation.type')).toBe('agent');
    expect(attr(root, 'langfuse.observation.input')).toBe('update the canvas');
    expect(attr(root, 'langfuse.observation.output')).toBe('Finished.');
    const children = exported.filter(
      (span) => span.parentSpanId === root.spanId,
    );
    expect(children.map(({ name }) => name)).toEqual([
      'generate-model-response',
      'execute_tool update_canvas',
      'generate-model-response',
    ]);
    expect(attr(children[1], 'langfuse.observation.type')).toBe('tool');
    const taskId = attr(root, 'evidence.task.id');
    expect(taskId).toEqual(expect.any(String));
    expect(attr(children[1], 'evidence.task.id')).toBe(taskId);
    expect(attr(children[1], 'evidence.operation.id')).toEqual(
      expect.any(String),
    );
    expect(attr(cancelled, 'evidence.task.id')).not.toBe(taskId);
    for (const child of children) {
      expect(child.traceId).toBe(root.traceId);
      expect(attr(child, 'session.id')).toBe(sessionId);
      expect(attr(child, 'langfuse.trace.name')).toBe(root.name);
      expect(attr(child, 'langfuse.environment')).toBe('test');
    }
    for (const generation of [children[0], children[2]]) {
      expect(attr(generation, 'langfuse.observation.type')).toBe('generation');
      expect(attr(generation, 'langfuse.observation.model.name')).toBe('local');
      expect(
        JSON.parse(
          attr(generation, 'langfuse.observation.usage_details') ?? '{}',
        ),
      ).toEqual({
        input: 10,
        input_cached_tokens: 5,
        output: 4,
        output_reasoning_tokens: 2,
      });
    }
    expect(attr(children[0], 'langfuse.observation.output')).toContain(
      'Check canvas.',
    );
    expect(attr(children[2], 'langfuse.observation.input')).toContain('call_1');
    expect(
      exported.filter((span) => span.parentSpanId === cancelled.spanId),
    ).toHaveLength(1);
    const disconnectedGeneration = exported.find(
      (span) => span.parentSpanId === disconnectedTurn.spanId,
    );
    expect(attr(disconnectedGeneration, 'evidence.error.cause_code')).toBe(
      'UND_ERR_SOCKET',
    );
    expect(attr(disconnectedGeneration, 'evidence.error.provider')).toBe(
      'fixture',
    );
    const numberAttribute = (key: string) =>
      Number(
        disconnectedGeneration?.attributes.find((entry) => entry.key === key)
          ?.value.intValue,
      );
    expect(numberAttribute('evidence.error.elapsed_ms')).toBeGreaterThanOrEqual(
      0,
    );
    expect(numberAttribute('evidence.error.received_chunks')).toBe(1);
    expect(JSON.stringify(exported)).not.toContain(ablatedPrompt);
    await agent.request('session/close', { sessionId });
    updates.length = 0;
    await agent.request('session/load', { ...config, sessionId });
    expect(updates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sessionUpdate: 'user_message_chunk',
          content: { type: 'text', text: 'update the canvas' },
        }),
        expect.objectContaining({
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'Finished.' },
        }),
      ]),
    );
    updates.length = 0;
    omitUsage = true;
    await expect(
      prompt('turn without provider counters'),
    ).resolves.toMatchObject({
      stopReason: 'end_turn',
    });
    const latest = updates.find(
      (update) => update.sessionUpdate === 'usage_update',
    );
    expect(latest?._meta?.['evidence/tokens']).toBeDefined();
    expect(latest?._meta).not.toHaveProperty('evidence/turnUsage');
    overloaded = true;
    const retry = vi
      .spyOn(SettingsManager.prototype, 'getRetrySettings')
      .mockReturnValue({
        enabled: false,
        maxRetries: 0,
        baseDelayMs: 1,
        maxAgentDelayMs: 1,
      });
    try {
      await expect(prompt('model overloaded')).rejects.toThrow('模型服务过载');
    } finally {
      retry.mockRestore();
    }
  } finally {
    connection.close();
    await harness.close();
    await telemetry.shutdown();
    provider.closeAllConnections();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);

it('keeps a write tool open throughout approval and cancels it if the bridge never replies', async () => {
  const server = new Server(
    { name: 'approval-test', version: '1' },
    { capabilities: { tools: {} } },
  );
  const [remote, local] = InMemoryTransport.createLinkedPair();
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [{ name: 'write', inputSchema: { type: 'object' as const } }],
  }));
  const started = Promise.withResolvers<AbortSignal>();
  const finish = Promise.withResolvers<void>();
  server.setRequestHandler(CallToolRequestSchema, async (_, { signal }) => {
    started.resolve(signal);
    await finish.promise;
    return { content: [] };
  });
  await server.connect(remote);
  const connection = await connectMcpTools({
    servers: [],
    localMcp: async () => local,
    cwd: process.cwd(),
    signal: new AbortController().signal,
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const tool = connection.tools[0]!;
    const call = tool.execute(
      'test',
      {},
      undefined,
      undefined,
      {} as Parameters<typeof tool.execute>[4],
    );
    const timedOut = expect(call).rejects.toThrow(/timed out/i);
    const signal = await started.promise;
    await vi.advanceTimersByTimeAsync(MCP_WRITE_APPROVAL_MS);
    expect(signal.aborted).toBe(false);
    await vi.runAllTimersAsync();
    await timedOut;
    expect(signal.aborted).toBe(true);
  } finally {
    finish.resolve();
    vi.useRealTimers();
    await connection.close();
    await server.close();
  }
});

it('stops repeated MCP validation errors on the third attempt and resets the guard next turn', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'evidence-acp-guard-'));
  const modelRuntime = await createIsolatedPiModelRuntime(directory, {
    openai: 'fixture-key',
  });
  const faux = createFauxCore({});
  const toolSets: string[][] = [];
  vi.spyOn(modelRuntime, 'streamSimple').mockImplementation(
    (model, context, options) => {
      const transcript = normalizeContext(context);
      toolSets.push(
        getCurrentTools(transcript.messages).map((tool) => tool.name),
      );
      return faux.streamSimple(model, transcript, options);
    },
  );

  const readFocus = 'get_focus_context';
  const bootstrap = 'get_modeling_bootstrap_context';
  const growth = ['grow_domain', 'grow_contract'];
  const rebind = 'upsert_entities';
  const readOnly = { readOnlyHint: true };
  const mcp = new Server(
    { name: 'fixture', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );
  mcp.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [
      ...[bootstrap, ...growth, 'update_model_manifest'].map((name) => ({
        name,
        annotations: { readOnlyHint: name === bootstrap },
        inputSchema: { type: 'object' as const, properties: {} },
      })),
      {
        name: readFocus,
        annotations: readOnly,
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
      {
        name: rebind,
        annotations: { readOnlyHint: false },
        inputSchema: {
          type: 'object',
          properties: {
            entities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  ref: { type: 'string' },
                  responsibleRoleRef: { type: 'string' },
                },
                required: ['ref'],
                additionalProperties: false,
              },
            },
          },
          required: ['entities'],
          additionalProperties: false,
        },
      },
    ],
  }));
  const onCall = vi.fn(
    ({
      params,
    }: {
      params: { name: string; arguments?: Record<string, unknown> };
    }) =>
      params.name === readFocus
        ? { content: [{ type: 'text' as const, text: 'Current selection' }] }
        : {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: `履约请求与履约确认必须由不同参与方角色负责。`,
              },
            ],
          },
  );
  mcp.setRequestHandler(CallToolRequestSchema, onCall);

  const harness = createPiAcpHarnessAgent({
    sessionDirectory: path.join(directory, 'sessions'),
    getModelOptions: async () => ({
      agentDir: directory,
      modelRuntime,
      model: modelRuntime.getModel('openai', 'gpt-4o-mini'),
    }),
    localMcp: async () => {
      const [serverTransport, clientTransport] =
        InMemoryTransport.createLinkedPair();
      await mcp.connect(serverTransport);
      return clientTransport;
    },
  });
  const updates: SessionUpdate[] = [];
  const connection = client()
    .onNotification('session/update', ({ params }) => {
      updates.push(params.update);
    })
    .connect(harness.app);
  const callFocus = (index: number) =>
    fauxToolCall(
      readFocus,
      { nodeRefs: [], edgeRef: null, gapSlotFocus: {}, storyReviewFocus: {} },
      { id: `focus_${index}` },
    );
  const callRebind = (index: number) =>
    fauxToolCall(
      rebind,
      { entities: [{ ref: 'receipt', responsibleRoleRef: 'role.buyer' }] },
      { id: `rebind_${index}` },
    );
  try {
    await connection.agent.request('initialize', { protocolVersion: 1 });
    const { sessionId } = await connection.agent.request('session/new', {
      cwd: directory,
      mcpServers: [],
    });
    const prompt = () =>
      connection.agent.request('session/prompt', {
        sessionId,
        prompt: [{ type: 'text', text: 'Review the canvas.' }],
      });
    faux.setResponses([
      fauxAssistantMessage([callRebind(1), callRebind(2), callRebind(3)]),
      fauxAssistantMessage([callFocus(1), callFocus(2), callFocus(3)]),
      fauxAssistantMessage(
        fauxToolCall(readFocus, {}, { id: 'focus_corrected' }),
      ),
      fauxAssistantMessage('Done.'),
    ]);
    await expect(prompt()).resolves.toMatchObject({ stopReason: 'end_turn' });
    expect(onCall.mock.calls.map(([request]) => request.params.name)).toEqual([
      rebind,
      rebind,
      readFocus,
    ]);

    const output = (id: string) =>
      updates.find(
        (
          update,
        ): update is Extract<
          SessionUpdate,
          { sessionUpdate: 'tool_call_update' }
        > =>
          update.sessionUpdate === 'tool_call_update' &&
          update.toolCallId === id,
      )?.rawOutput;
    expect(output('rebind_1')).toBe(
      '履约请求与履约确认必须由不同参与方角色负责。',
    );
    expect(output('rebind_2')).toContain('[HARNESS_GUARD]');
    expect(output('rebind_3')).toContain('[HARNESS_CIRCUIT_OPEN]');
    expect(output('focus_1')).toContain('Validation failed');
    expect(output('focus_2')).toContain('[HARNESS_GUARD]');
    expect(output('focus_3')).toContain('[HARNESS_CIRCUIT_OPEN]');
    expect(output('focus_corrected')).toBe('Current selection');

    faux.setResponses([
      fauxAssistantMessage(callRebind(4)),
      fauxAssistantMessage('Done.'),
    ]);
    await expect(prompt()).resolves.toMatchObject({ stopReason: 'end_turn' });
    expect(
      onCall.mock.calls.filter(([request]) => request.params.name === rebind),
    ).toHaveLength(3);
    expect(output('rebind_4')).toBe(
      '履约请求与履约确认必须由不同参与方角色负责。',
    );
    const [first, second] = updates.filter(
      (update) => update.sessionUpdate === 'usage_update',
    );
    const before = first._meta?.['evidence/tokens'] as Record<string, number>;
    const after = second._meta?.['evidence/tokens'] as Record<string, number>;
    expect(after.cacheWrite).toBeGreaterThan(before.cacheWrite);
    expect(second._meta?.['evidence/turnUsage']).toEqual({
      llmTurns: 2,
      inputTokens: after.input - before.input,
      outputTokens: after.output - before.output,
      cacheReadTokens: after.cacheRead - before.cacheRead,
      cacheWriteTokens: after.cacheWrite - before.cacheWrite,
      costUsd: null,
    });

    const beforeDraft = onCall.mock.calls.length;
    const normalTools = toolSets[0];
    const firstDraft = toolSets.length;
    faux.setResponses([
      fauxAssistantMessage(fauxToolCall(readFocus, {}, { id: 'initial-read' })),
      fauxAssistantMessage(callRebind(5)),
      fauxAssistantMessage('Done.'),
    ]);
    await expect(
      connection.agent.request('session/prompt', {
        sessionId,
        prompt: [{ type: 'text', text: 'Review the empty canvas.' }],
        _meta: { 'evidence/emptyModel': true },
      }),
    ).resolves.toMatchObject({ stopReason: 'end_turn' });
    expect(
      onCall.mock.calls
        .slice(beforeDraft)
        .map(([request]) => request.params.name),
    ).toEqual([readFocus, rebind]);
    expect(normalTools).toEqual(expect.arrayContaining([...growth, rebind]));
    expect(toolSets[firstDraft]).toEqual([
      bootstrap,
      'update_model_manifest',
      readFocus,
    ]);
    expect(new Set(toolSets[firstDraft + 1])).toEqual(new Set(normalTools));
  } finally {
    connection.close();
    await harness.close();
    await mcp.close();
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);
