import { digestBytes } from '@evidence-poc/evidence-schema';
import { LangfuseSpanProcessor } from '@langfuse/otel';
import {
  createObservationAttributes,
  LangfuseOtelSpanAttributes,
} from '@langfuse/tracing';
import { parseKeyPairsIntoRecord } from '@opentelemetry/core';
import {
  ROOT_CONTEXT,
  SpanStatusCode,
  trace,
  type Span,
} from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import {
  BatchSpanProcessor,
  TracerProvider,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace';
import { blockCodes, genAi } from './genAiAttributes.js';
import { redactTraceText } from './redactTraceText.js';
import type { HarnessTelemetry, TurnIdentity } from './otelHarnessTracer.js';

function configuredProcessor(env: NodeJS.ProcessEnv): SpanProcessor {
  if (env.EVIDENCE_OTEL_ENDPOINT) {
    return new BatchSpanProcessor({
      exporter: new OTLPTraceExporter({
        url: env.EVIDENCE_OTEL_ENDPOINT,
        headers: parseKeyPairsIntoRecord(env.EVIDENCE_OTEL_HEADERS),
        timeoutMillis: 2000,
      }),
    });
  }
  return new LangfuseSpanProcessor({
    baseUrl: env.LANGFUSE_BASE_URL,
    publicKey: env.LANGFUSE_PUBLIC_KEY,
    secretKey: env.LANGFUSE_SECRET_KEY,
    timeout: 2,
    mediaUploadEnabled: false,
    shouldExportSpan: ({ otelSpan }) =>
      otelSpan.instrumentationScope.name === 'evidence-agent',
  });
}

const identity = ({ sessionId, turnId }: TurnIdentity) => ({
  [genAi.session]: sessionId,
  ...(turnId && { 'evidence.turn.id': turnId }),
});

export function otlpTelemetry(
  env: NodeJS.ProcessEnv,
  processor?: SpanProcessor,
): HarnessTelemetry {
  const langfuse = !processor && !env.EVIDENCE_OTEL_ENDPOINT;
  const langfuseSession = (sessionId: string) =>
    langfuse
      ? { [LangfuseOtelSpanAttributes.TRACE_SESSION_ID]: sessionId }
      : {};
  const provider = new TracerProvider({
    resource: resourceFromAttributes({ [ATTR_SERVICE_NAME]: 'evidence-pi' }),
    spanProcessors: [processor ?? configuredProcessor(env)],
  });
  const tracer = provider.getTracer('evidence-agent');
  const capture = env.EVIDENCE_OTEL_CAPTURE_CONTENT === '1';
  return {
    async withTurnSpan(turn, run) {
      const root = tracer.startSpan(
        'invoke_agent evidence-pi',
        {
          attributes: {
            ...identity(turn),
            [genAi.operation]: 'invoke_agent',
            ...langfuseSession(turn.sessionId),
            ...(langfuse &&
              createObservationAttributes('generation', {
                model: turn.modelId,
              })),
            [genAi.model]: turn.modelId,
            'evidence.prompt_digest': digestBytes(turn.systemPrompt),
          },
        },
        ROOT_CONTEXT,
      );
      if (capture) {
        const content = redactTraceText(turn.userText);
        root.setAttribute(
          genAi.input,
          JSON.stringify([
            { role: 'user', parts: [{ type: 'text', content }] },
          ]),
        );
      }
      const context = trace.setSpan(ROOT_CONTEXT, root);
      const tools = new Map<string, Span>();
      let previousBlocks: string[] = [];
      let inputTokens = 0,
        outputTokens = 0;
      try {
        const result = await run({
          parent: root.spanContext(),
          startTool(name, callId, args) {
            const span = tracer.startSpan(
              `execute_tool ${name}`,
              {
                attributes: {
                  [genAi.operation]: 'execute_tool',
                  [genAi.tool]: name,
                  [genAi.callId]: callId,
                },
              },
              context,
            );
            tools.set(callId, span);
            if (capture)
              span.setAttribute(
                genAi.arguments,
                redactTraceText(JSON.stringify(args) ?? ''),
              );
          },
          endTool(name, callId, isError, output) {
            const span = tools.get(callId);
            if (!span) return;
            tools.delete(callId);
            if (capture && output)
              span.setAttribute(genAi.result, redactTraceText(output));
            if (name === 'run_sensors') {
              const codes = blockCodes(output);
              if (codes.length)
                span.setAttribute('evidence.sensor.block_codes', codes);
              if (codes.some((code) => previousBlocks.includes(code)))
                root.setAttribute('evidence.sensor_loop', true);
              previousBlocks = codes;
            }
            span.setAttribute('evidence.tool.is_error', isError);
            span.setStatus({
              code: isError ? SpanStatusCode.ERROR : SpanStatusCode.OK,
            });
            span.end();
          },
          recordResponse: capture
            ? (text) => {
                const content = redactTraceText(text);
                root.setAttribute(
                  genAi.output,
                  JSON.stringify([
                    { role: 'assistant', parts: [{ type: 'text', content }] },
                  ]),
                );
              }
            : undefined,
          recordUsage(input, output) {
            inputTokens += input;
            outputTokens += output;
            root.setAttribute(genAi.inputTokens, inputTokens);
            root.setAttribute(genAi.outputTokens, outputTokens);
            if (langfuse)
              root.setAttributes(
                createObservationAttributes('generation', {
                  usageDetails: { input: inputTokens, output: outputTokens },
                }),
              );
          },
        });
        root.setAttribute('evidence.stop_reason', result.stopReason);
        root.setStatus({
          code:
            result.stopReason === 'cancelled'
              ? SpanStatusCode.UNSET
              : SpanStatusCode.OK,
        });
        return result;
      } catch (error) {
        root.setAttribute('evidence.stop_reason', 'error');
        root.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        for (const span of tools.values()) {
          span.setAttribute('evidence.tool.incomplete', true);
          span.end();
        }
        root.end();
      }
    },
    recordFeedback(turn, kind) {
      const signal = {
        'evidence.feedback.kind': kind,
        'evidence.feedback.score': 0,
      };
      const span = tracer.startSpan(
        'evidence.feedback',
        {
          attributes: {
            ...identity(turn),
            ...signal,
            ...langfuseSession(turn.sessionId),
            ...(langfuse && {
              ...createObservationAttributes('event', {}),
              [LangfuseOtelSpanAttributes.TRACE_TAGS]: ['eval-candidate', kind],
            }),
          },
        },
        trace.setSpanContext(ROOT_CONTEXT, turn.parent),
      );
      span.addEvent('evidence.feedback', signal);
      span.end();
    },
    shutdown: () => provider.shutdown(),
  };
}
