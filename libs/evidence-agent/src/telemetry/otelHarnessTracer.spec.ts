import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace';
import { expect, it, vi } from 'vitest';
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
    let original: TurnTrace;
    try {
      await telemetry.withTurnSpan(turn, async (span) => {
        original = { ...turn, parent: span!.parent };
        for (const id of ['call1', 'call2']) {
          span!.startTool('run_sensors', id, {
            password: turn.systemPrompt,
            label: 'argument-private',
          });
          span!.endTool(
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
        span!.recordUsage(2, 3);
        span!.recordUsage(3, 4);
        return { stopReason: 'end_turn' };
      });
      telemetry.recordFeedback(original!, 'undo_ai_write');
      await processor.forceFlush();
      const [tool, other, root, feedback] = exporter.getFinishedSpans();
      for (const child of [tool, other, feedback]) {
        expect(child.parentSpanContext?.spanId).toBe(root.spanContext().spanId);
        expect(child.spanContext().traceId).toBe(root.spanContext().traceId);
      }
      expect(root.attributes).toMatchObject({
        'gen_ai.usage.input_tokens': 5,
        'gen_ai.usage.output_tokens': 7,
        'evidence.sensor_loop': true,
        'gen_ai.conversation.id': 'session',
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
      expect(attrs).not.toMatch(
        /system-private|me@example.com/,
      );
      for (const text of ['user-private', 'argument-private', 'result-private'])
        expect(attrs.includes(text)).toBe(capture);
      expect(stdout).not.toHaveBeenCalled();
    } finally {
      stdout.mockRestore();
      await telemetry.shutdown();
    }
  },
);
