import { createServer, type IncomingHttpHeaders } from 'node:http';
import { buffer } from 'node:stream/consumers';
import { gunzipSync } from 'node:zlib';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace';
import { assert, expect, it, vi } from 'vitest';
import {
  createHarnessTelemetry,
  noopTelemetry,
  type TurnTrace,
} from './otelHarnessTracer.js';

const turn = {
  sessionId: 'session',
  turnId: 'turn',
  modelId: 'example',
  systemPrompt: 'system-private',
  userText: 'user-private me@example.com',
};
it.each(['otlp', 'langfuse'] as const)(
  'exports to the configured %s processor',
  async (backend) => {
    const exports: {
      url?: string;
      headers: IncomingHttpHeaders;
      body: string;
    }[] = [];
    const scores: unknown[] = [];
    const server = createServer(async (req, res) => {
      const bytes = await buffer(req);
      if (req.url === '/api/public/scores') {
        scores.push(JSON.parse(bytes.toString()));
        res
          .writeHead(202, { 'content-type': 'application/json' })
          .end('{"accepted":1,"rejected":0}');
        return;
      }
      exports.push({
        url: req.url,
        headers: req.headers,
        body: (req.headers['content-encoding'] === 'gzip'
          ? gunzipSync(bytes)
          : bytes
        ).toString(),
      });
      res.writeHead(200, { 'content-type': 'application/json' }).end();
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    assert(address && typeof address !== 'string');
    const baseUrl = `http://127.0.0.1:${address.port}`;
    try {
      const telemetry = await createHarnessTelemetry({
        LANGFUSE_BASE_URL: baseUrl,
        LANGFUSE_PUBLIC_KEY: 'fixture',
        LANGFUSE_SECRET_KEY: 'fixture',
        ...(backend === 'otlp' && {
          EVIDENCE_OTEL_ENDPOINT: `${baseUrl}/v1/traces`,
          EVIDENCE_OTEL_HEADERS: 'x-test=hello%20world',
        }),
      });
      let original: TurnTrace | undefined;
      try {
        await telemetry.withTurnSpan(turn, async (span) => {
          assert(span);
          original = { ...turn, parent: span.parent };
          return { stopReason: 'end_turn' };
        });
        assert(original);
        await telemetry.recordFeedback(original, 'reject_patch');
        for (const checked of [true, false]) {
          await telemetry.withTurnSpan(
            { ...turn, writeTools: new Set(['write']) },
            async (span) => {
              assert(span);
              span.startTool('write', 'w', {});
              span.endTool('write', 'w', false);
              if (checked) {
                span.startTool('run_sensors', 's', {});
                span.endTool('run_sensors', 's', false);
              }
              return { stopReason: 'end_turn' };
            },
          );
        }
        await telemetry.withTurnSpan(
          { ...turn, writeTools: new Set(['write']) },
          async (span) => {
            assert(span);
            span.startTool('write', 'w', {});
            span.startTool('run_sensors', 'concurrent', {});
            span.endTool('write', 'w', true);
            span.endTool('run_sensors', 'concurrent', false);
            return { stopReason: 'end_turn' };
          },
        );
        await telemetry.withTurnSpan(turn, async (span) => {
          assert(span);
          for (const id of ['s1', 's2']) {
            span.startTool('run_sensors', id, {});
            span.endTool(
              'run_sensors',
              id,
              false,
              JSON.stringify({
                issues: [{ severity: 'block', code: 'BLOCK' }],
              }),
            );
          }
          return { stopReason: 'error' };
        });
      } finally {
        await telemetry.shutdown();
      }
      const body = exports.map(({ body }) => body).join(' ');
      expect(body).toContain('gen_ai.conversation.id');
      expect(body).toContain('evidence.feedback');
      if (backend === 'otlp') {
        expect(exports[0]).toMatchObject({
          url: '/v1/traces',
          headers: { 'x-test': 'hello world' },
        });
        expect(body).not.toContain('langfuse.');
        expect(scores).toEqual([]);
      } else {
        expect(exports[0]).toMatchObject({
          url: '/api/public/otel/v1/traces',
          headers: {
            authorization: expect.stringMatching(/^Basic /),
            'x-langfuse-ingestion-version': '4',
          },
        });
        expect(body).toContain('evidence-modeling');
        expect(body).toContain('eval-candidate');
        expect(
          scores
            .flat()
            .map((score) => (score as { name: string }).name)
            .sort(),
        ).toEqual([
          'reject_patch',
          'sensor_loop',
          'turn_error',
          'turn_error',
          'write_without_sensors',
          'write_without_sensors',
        ]);
        expect(scores).toContainEqual([
          expect.objectContaining({
            dataType: 'NUMERIC',
            id: `${original.parent.traceId}-reject_patch`,
            traceId: original.parent.traceId,
            name: 'reject_patch',
            value: 0,
          }),
        ]);
      }
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    }
  },
);

it('leaves an unconfigured harness offline', async () => {
  const telemetry = await createHarnessTelemetry({});
  expect(telemetry).toBe(noopTelemetry);
  await telemetry.withTurnSpan(turn, async (span) => {
    expect(span).toBeUndefined();
    return { stopReason: 'end_turn' };
  });
  await telemetry.shutdown();
});
it.each([false, true])(
  'exports related OTEL spans and gates content (capture=%s)',
  async (capture) => {
    const exporter = new InMemorySpanExporter();
    const processor = new SimpleSpanProcessor({ exporter });
    const telemetry = await createHarnessTelemetry(
      { EVIDENCE_OTEL_CAPTURE_CONTENT: capture ? '1' : '' },
      processor,
    );
    const stdout = vi.spyOn(process.stdout, 'write');
    let original: TurnTrace | undefined;
    try {
      await telemetry.withTurnSpan(turn, async (span) => {
        assert(span);
        original = { ...turn, parent: span.parent };
        span.recordResponse?.('answer-private');
        for (const id of ['call1', 'call2']) {
          span.startTool('run_sensors', id, {
            password: turn.systemPrompt,
            label: 'argument-private',
          });
          span.endTool(
            'run_sensors',
            id,
            false,
            JSON.stringify({
              issues: [
                {
                  severity: 'block',
                  code: 'FM_BLOCK',
                  message: 'result-private',
                },
              ],
            }),
          );
        }
        const generation = span.startGeneration(
          { id: 'example', provider: 'fixture' },
          { messages: [] },
        );
        generation.finish({
          role: 'assistant',
          api: 'openai-completions',
          provider: 'fixture',
          model: 'example',
          stopReason: 'stop',
          timestamp: Date.now(),
          content: [],
          usage: {
            input: 2,
            cacheRead: 1,
            cacheWrite: 2,
            output: 7,
            totalTokens: 12,
            cost: {
              input: 0,
              output: 0,
              cacheRead: 0,
              cacheWrite: 0,
              total: 0,
            },
          },
        });
        return { stopReason: 'end_turn' };
      });
      assert(original);
      await telemetry.recordFeedback(original, 'undo_ai_write');
      await processor.forceFlush();
      const [tool, other, generation, root, feedback] =
        exporter.getFinishedSpans();
      for (const child of [tool, other, generation, feedback]) {
        expect(child.parentSpanContext?.spanId).toBe(root.spanContext().spanId);
        expect(child.spanContext().traceId).toBe(root.spanContext().traceId);
      }
      expect(root.attributes).toMatchObject({
        'evidence.sensor_loop': true,
        'gen_ai.conversation.id': 'session',
      });
      expect(generation.attributes).toMatchObject({
        'gen_ai.usage.input_tokens': 5,
        'gen_ai.usage.output_tokens': 7,
        'gen_ai.usage.cache_read.input_tokens': 1,
        'gen_ai.usage.cache_creation.input_tokens': 2,
      });
      expect(tool.attributes['evidence.sensor.block_codes']).toEqual([
        'FM_BLOCK',
      ]);
      expect(feedback.attributes).toMatchObject({
        'evidence.feedback.kind': 'undo_ai_write',
        'evidence.feedback.score': 0,
      });
      const attrs = JSON.stringify(
        exporter.getFinishedSpans().map((s) => s.attributes),
      );
      expect(attrs).not.toMatch(/system-private|me@example.com/);
      for (const text of [
        'user-private',
        'argument-private',
        'result-private',
        'answer-private',
      ])
        expect(attrs.includes(text)).toBe(capture);
      expect(stdout).not.toHaveBeenCalled();
    } finally {
      stdout.mockRestore();
      await telemetry.shutdown();
    }
  },
);

it('correlates retries, recovery and receipts without exporting arguments or private tool details', async () => {
  const exporter = new InMemorySpanExporter();
  const processor = new SimpleSpanProcessor({ exporter });
  const telemetry = await createHarnessTelemetry({}, processor);
  try {
    await telemetry.withTurnSpan(
      {
        ...turn,
        taskId: 'task-1',
        requestAttempt: 2,
        writeTools: new Set(['upsert_stories']),
      },
      async (span) => {
        assert(span);
        span.recordRequestRetry?.();
        const operationId = 'private-operation';
        const write = (id: string) =>
          span.startTool('upsert_stories', id, {
            descriptions: [{ type: 'journey', id: 'private-name' }],
          });
        write('failed-call');
        span.endTool('upsert_stories', 'failed-call', true, 'private-error', {
          error: {
            operation: 'upsert_stories',
            code: 'review.required',
            reason: 'review_required',
            message: 'private-error',
            actions: [
              { kind: 'request_review', instruction: 'private-action' },
            ],
          },
          operation: { operationId, status: 'rejected' },
        });
        write('saved-call');
        span.endTool(
          'upsert_stories',
          'saved-call',
          false,
          JSON.stringify({
            saveStatus: 'saved',
            checkStatus: 'no-blockers',
            submittedRevision: 8,
            replay: { status: 'passed' },
            value: 'private-value',
          }),
          { operation: { operationId, status: 'committed', revision: 8 } },
        );
        write('lost');
        span.endTool('upsert_stories', 'lost', false, undefined, {
          operation: { operationId: 'private-lost', status: 'unknown' },
        });
        write('stopped');
        span.endTool('upsert_stories', 'stopped', true, undefined, {
          operation: { operationId: 'private-abort', status: 'cancelled' },
        });
        span.startTool('get_model_operation', 'lookup', {});
        span.endTool('get_model_operation', 'lookup', false, undefined, {
          operations: [
            { operationId: 'private-lost', status: 'committed', revision: 9 },
          ],
        });
        return { stopReason: 'end_turn' };
      },
    );
    await processor.forceFlush();
    const [failed, saved, lost, stopped, lookup, root] =
      exporter.getFinishedSpans();
    expect(failed.attributes).toMatchObject({
      'evidence.task.id': 'task-1',
      'evidence.request.attempt': 2,
      'evidence.tool.attempt': 1,
      'evidence.tool.target': 'journey',
      'evidence.tool.result_kind': 'business_rejected',
      'evidence.tool.result_code': 'review.required',
      'evidence.tool.recovery': ['request_review'],
    });
    expect(saved.attributes).toMatchObject({
      'evidence.operation.id': failed.attributes['evidence.operation.id'],
      'evidence.tool.attempt': 2,
      'evidence.tool.revision': 8,
      'evidence.tool.result_kind': 'completed',
      'evidence.tool.save_status': 'saved',
      'evidence.tool.check_status': 'no-blockers',
      'evidence.tool.replay_status': 'passed',
    });
    expect(lost.attributes['evidence.tool.result_kind']).toBe('unknown');
    expect(stopped.attributes['evidence.tool.result_kind']).toBe('cancelled');
    expect(lookup.attributes).toMatchObject({
      'evidence.operation.id': lost.attributes['evidence.operation.id'],
      'evidence.operation.status': 'committed',
      'evidence.tool.attempt': 1,
    });
    expect(root.attributes).toMatchObject({
      'evidence.request.retries': 1,
      'evidence.task.tool_calls': 5,
      'evidence.task.rejected_calls': 1,
      'evidence.task.cancelled_calls': 1,
      'evidence.task.unknown_calls': 1,
    });
    expect(
      JSON.stringify(exporter.getFinishedSpans().map((s) => s.attributes)),
    ).not.toContain('private-');
  } finally {
    await telemetry.shutdown();
  }
});

it('finishes failed and interrupted spans without exporting exception messages or mixing sensor runs', async () => {
  const exporter = new InMemorySpanExporter();
  const processor = new SimpleSpanProcessor({ exporter });
  const telemetry = await createHarnessTelemetry({}, processor);
  try {
    await expect(
      telemetry.withTurnSpan(turn, async (span) => {
        assert(span);
        for (const [n, code] of ['BLOCK_A', '', 'BLOCK_A'].entries()) {
          span.startTool('run_sensors', String(n), {});
          span.endTool(
            'run_sensors',
            String(n),
            false,
            JSON.stringify({
              issues: code ? [{ severity: 'block', code }] : [],
            }),
          );
        }
        span.startTool('inspect', 'failed', {});
        span.endTool('inspect', 'failed', true, 'private tool error');
        span.startTool('inspect', 'unfinished', {});
        throw new Error('private runtime error');
      }),
    ).rejects.toThrow('private runtime error');
    await processor.forceFlush();
    const spans = exporter.getFinishedSpans();
    const root = spans.at(-1);
    assert(root);
    expect(root.attributes['evidence.stop_reason']).toBe('error');
    expect(root.attributes['evidence.sensor_loop']).toBeUndefined();
    expect(spans.at(-3)?.attributes['evidence.tool.is_error']).toBe(true);
    expect(spans.at(-2)?.attributes['evidence.tool.incomplete']).toBe(true);
    expect(
      JSON.stringify(spans.map((s) => [s.status, s.events, s.attributes])),
    ).not.toContain('private');
  } finally {
    await telemetry.shutdown();
  }
});
