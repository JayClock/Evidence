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
import { createHarnessTelemetry } from '../telemetry/otelHarnessTracer.js';
import { expect, it, vi } from 'vitest';
import { createIsolatedPiModelRuntime } from '../completion/modelOptions.js';
import {
  composeEvidenceSystemPrompt,
  WHAT_IF_PROMPT,
} from '../prompts/index.js';
import { createPiAcpHarnessAgent } from './piAcpHarnessAgent.js';

type ExportedSpan = {
  name: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  attributes: { key: string; value: { stringValue?: string } }[];
};

it('exports typed Langfuse observations for a Pi turn with MCP and for a cancelled turn', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'evidence-acp-'));
  const log = path.join(directory, 'calls');
  const requested = vi.fn();
  let readyToCancel = () => undefined as void;
  const waiting = new Promise<void>((resolve) => {
    readyToCancel = resolve;
  });
  let call = 0;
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
    let body = '';
    for await (const chunk of req) body += chunk.toString();
    requested(JSON.parse(body));
    const round = ++call;
    if (round === 3) {
      readyToCancel();
      return;
    }
    const event = (delta: object, finish_reason: string | null) =>
      `data: ${JSON.stringify({ id: 'completion', model: 'local', choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write(
      event({ role: 'assistant', reasoning_content: 'Check canvas. ' }, null),
    );
    if (round % 2 === 1) {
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
    res.write(event({}, round % 2 === 1 ? 'tool_calls' : 'stop'));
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
          models: [{ id: 'local', reasoning: true }],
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
    await telemetry.shutdown();
    const attr = (span: ExportedSpan | undefined, key: string) =>
      span?.attributes.find((entry) => entry.key === key)?.value.stringValue;
    const turns = exported.filter(
      (span) => span.name === 'invoke_agent evidence-pi',
    );
    expect(turns.map((span) => attr(span, 'evidence.stop_reason'))).toEqual([
      'end_turn',
      'cancelled',
    ]);
    const [root, cancelled] = turns;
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
  } finally {
    connection.close();
    await harness.close();
    await telemetry.shutdown();
    provider.closeAllConnections();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);
