import { digestBytes } from '@evidence/schema';
import type { Context } from '@earendil-works/pi-ai';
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
import { sensorCheck, genAi } from './genAiAttributes.js';
import { modelingResult, toolTarget } from './modelingTool.js';
import { redactTraceText } from './redactTraceText.js';
import { traceJson, traceMessage } from './piTraceContent.js';
import {
  TURN_TRACE_NAME,
  type AutoFailureKind,
  type FeedbackKind,
  type GenerationErrorInfo,
  type GenerationSpan,
  type HarnessTelemetry,
  type RequestModel,
  type TurnIdentity,
} from './otelHarnessTracer.js';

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
    environment: env.LANGFUSE_TRACING_ENVIRONMENT,
    release: env.LANGFUSE_RELEASE,
    timeout: 2,
    mediaUploadEnabled: false,
    shouldExportSpan: ({ otelSpan }) =>
      otelSpan.instrumentationScope.name === 'evidence-agent',
  });
}

export function otlpTelemetry(
  env: NodeJS.ProcessEnv,
  processor?: SpanProcessor,
): HarnessTelemetry {
  const langfuse = !processor && !env.EVIDENCE_OTEL_ENDPOINT;
  const provider = new TracerProvider({
    resource: resourceFromAttributes({ [ATTR_SERVICE_NAME]: 'evidence' }),
    spanProcessors: [processor ?? configuredProcessor(env)],
  });
  const tracer = provider.getTracer('evidence-agent');
  const capture = env.EVIDENCE_OTEL_CAPTURE_CONTENT === '1';
  let experiment:
    | { root: Span; attributes: Record<string, string> }
    | undefined;
  const parentContext = (span = experiment?.root) =>
    span ? trace.setSpan(ROOT_CONTEXT, span) : ROOT_CONTEXT;
  const observation: typeof createObservationAttributes = (type, attrs) =>
    langfuse ? createObservationAttributes(type, attrs) : {};
  const identity = ({
    sessionId,
    turnId,
    taskId = turnId,
    requestAttempt = 1,
  }: TurnIdentity) => ({
    [genAi.session]: sessionId,
    ...(turnId && { 'evidence.turn.id': turnId }),
    ...(taskId && { 'evidence.task.id': taskId }),
    'evidence.request.attempt': requestAttempt,
    ...(langfuse && {
      ...(!experiment && {
        [LangfuseOtelSpanAttributes.TRACE_NAME]: TURN_TRACE_NAME,
        [LangfuseOtelSpanAttributes.TRACE_TAGS]: ['evidence-modeling'],
      }),
      [LangfuseOtelSpanAttributes.TRACE_SESSION_ID]: sessionId,
      [`${LangfuseOtelSpanAttributes.OBSERVATION_METADATA}.turnId`]: turnId,
      [`${LangfuseOtelSpanAttributes.OBSERVATION_METADATA}.taskId`]: taskId,
      [`${LangfuseOtelSpanAttributes.OBSERVATION_METADATA}.requestAttempt`]:
        requestAttempt,
    }),
  });

  const pending = new Set<Promise<void>>();
  async function score(traceId: string, kind: FeedbackKind | AutoFailureKind) {
    if (!langfuse) return;
    const { LangfuseClient } = await import('@langfuse/client');
    const { api } = new LangfuseClient({
      baseUrl: env.LANGFUSE_BASE_URL,
      publicKey: env.LANGFUSE_PUBLIC_KEY,
      secretKey: env.LANGFUSE_SECRET_KEY,
    });
    const result = await api.scores.create(
      [
        {
          id: `${traceId}-${kind}`,
          traceId,
          name: kind,
          dataType: 'NUMERIC',
          value: 0,
          environment: env.LANGFUSE_TRACING_ENVIRONMENT,
        },
      ],
      { timeoutInSeconds: 2, maxRetries: 0 },
    );
    if ('rejected' in result && result.rejected)
      throw new Error('Langfuse rejected the Evidence feedback score.');
  }
  function markFailures(
    span: Span,
    tag: string,
    failures: Set<AutoFailureKind>,
  ) {
    if (!failures.size) return;
    span.setAttribute('evidence.auto_failures', [...failures]);
    if (!langfuse || experiment) return;
    span.setAttribute(LangfuseOtelSpanAttributes.TRACE_TAGS, [
      tag,
      'eval-candidate',
    ]);
    for (const kind of failures) {
      const task = score(span.spanContext().traceId, kind).catch(() => {
        console.warn('Evidence could not export an automatic failure score.');
      });
      pending.add(task);
      void task.then(() => pending.delete(task));
    }
  }
  const startGeneration = (
    name: string,
    model: RequestModel,
    context: Context,
    parent: Span,
    turn: TurnIdentity,
  ): GenerationSpan => {
    const input = capture
      ? context.messages
          .filter((message) => message.role !== 'system')
          .slice(-8)
          .map(traceMessage)
      : undefined;
    const span = tracer.startSpan(
      name,
      {
        attributes: {
          ...experiment?.attributes,
          ...identity(turn),
          [genAi.operation]: 'chat',
          [genAi.provider]: model.provider,
          [genAi.model]: model.id,
          [genAi.input]: input?.length ? JSON.stringify(input) : undefined,
          ...observation('generation', {
            model: model.id,
            input: input?.length ? input : undefined,
            metadata: {
              provider: model.provider,
              promptDigest: context.systemPrompt
                ? digestBytes(context.systemPrompt)
                : undefined,
            },
          }),
        },
      },
      parentContext(parent),
    );
    const recordError = (error: GenerationErrorInfo) => {
      const { name, code, causeCode, elapsedMs, provider, receivedChunks } =
        error;
      const message = capture ? redactTraceText(error.message) : undefined;
      span.setAttributes({
        'evidence.error.name': name,
        'evidence.error.code': code,
        'evidence.error.cause_code': causeCode,
        'evidence.error.elapsed_ms': elapsedMs,
        'evidence.error.provider': provider,
        'evidence.error.received_chunks': receivedChunks,
        'evidence.error.message': message,
        ...observation('generation', {
          metadata: {
            errorName: name,
            errorCode: code,
            causeCode,
            elapsedMs,
            provider,
            receivedChunks,
            errorMessage: message,
          },
        }),
      });
    };
    let finished = false;
    return {
      finish(response, error) {
        if (finished) return;
        finished = true;
        const { usage, stopReason } = response;
        const failed = stopReason === 'error';
        const output =
          capture && !failed && response.content.length
            ? [traceMessage(response)]
            : undefined;
        const reasoning = Math.min(usage.reasoning ?? 0, usage.output);
        const cacheWrite1h = Math.min(
          usage.cacheWrite1h ?? 0,
          usage.cacheWrite,
        );
        span.setAttributes({
          [genAi.provider]: response.provider,
          [genAi.responseModel]: response.responseModel ?? response.model,
          [genAi.finishReasons]: [stopReason],
          [genAi.inputTokens]: usage.input + usage.cacheRead + usage.cacheWrite,
          [genAi.outputTokens]: usage.output,
          [genAi.cacheReadTokens]: usage.cacheRead,
          [genAi.cacheWriteTokens]: usage.cacheWrite,
          [genAi.output]: output ? JSON.stringify(output) : undefined,
          ...observation('generation', {
            model: response.responseModel ?? response.model,
            output,
            metadata: { provider: response.provider, stopReason },
            modelParameters: response.thinkingLevel
              ? { thinkingLevel: response.thinkingLevel }
              : undefined,
            usageDetails: {
              input: usage.input,
              output: usage.output - reasoning,
              ...(usage.cacheRead > 0 && {
                input_cached_tokens: usage.cacheRead,
              }),
              ...(usage.cacheWrite > cacheWrite1h && {
                input_cache_creation: usage.cacheWrite - cacheWrite1h,
              }),
              ...(cacheWrite1h > 0 && {
                input_cache_creation_1h: cacheWrite1h,
              }),
              ...(reasoning > 0 && { output_reasoning_tokens: reasoning }),
            },
            costDetails: usage.cost.totalFromProvider
              ? { total: usage.cost.total }
              : undefined,
          }),
        });
        span.setStatus({
          code: failed
            ? SpanStatusCode.ERROR
            : stopReason === 'aborted'
              ? SpanStatusCode.UNSET
              : SpanStatusCode.OK,
        });
        if (error) recordError(error);
        span.end();
      },
      interrupt(cancelled, error) {
        if (finished) return;
        finished = true;
        span.setAttribute(genAi.finishReasons, [
          cancelled ? 'aborted' : 'error',
        ]);
        if (error) recordError(error);
        if (!cancelled) span.setStatus({ code: SpanStatusCode.ERROR });
        span.end();
      },
    };
  };

  return {
    startExperimentTrial: langfuse
      ? ({ runId, runName, datasetId, itemId, caseName, variant, input }) => {
          const root = tracer.startSpan(caseName, {}, ROOT_CONTEXT);
          const { traceId, spanId } = root.spanContext();
          const attributes = {
            [LangfuseOtelSpanAttributes.EXPERIMENT_ID]: runId,
            [LangfuseOtelSpanAttributes.EXPERIMENT_NAME]: runName,
            [LangfuseOtelSpanAttributes.EXPERIMENT_DATASET_ID]: datasetId,
            [LangfuseOtelSpanAttributes.EXPERIMENT_ITEM_ID]: itemId,
            [LangfuseOtelSpanAttributes.EXPERIMENT_ITEM_ROOT_OBSERVATION_ID]:
              spanId,
          };
          experiment = { root, attributes };
          root.setAttributes({
            ...attributes,
            [LangfuseOtelSpanAttributes.TRACE_NAME]: caseName,
            [LangfuseOtelSpanAttributes.TRACE_TAGS]: ['evidence-eval'],
            ...observation('span', {
              input: capture ? redactTraceText(input) : undefined,
              metadata: { variant },
            }),
          });
          return {
            traceId,
            observationId: spanId,
            finish(output, failed) {
              if (capture && output)
                root.setAttributes(
                  observation('span', {
                    // Keep the full trial transcript; individual spans still
                    // use the usual excerpt limit. Content capture and redaction apply.
                    output: redactTraceText(output, Number.POSITIVE_INFINITY),
                  }),
                );
              if (failed) root.setStatus({ code: SpanStatusCode.ERROR });
              root.end();
            },
          };
        }
      : undefined,
    async withTurnSpan(turn, run) {
      experiment?.root.setAttributes({
        [genAi.session]: turn.sessionId,
        [LangfuseOtelSpanAttributes.TRACE_SESSION_ID]: turn.sessionId,
        'evidence.task.id': turn.taskId ?? turn.turnId,
      });
      const input = capture ? redactTraceText(turn.userText) : undefined;
      const promptDigest = digestBytes(turn.systemPrompt);
      const root = tracer.startSpan(
        TURN_TRACE_NAME,
        {
          attributes: {
            ...identity(turn),
            ...experiment?.attributes,
            [genAi.operation]: 'invoke_agent',
            [genAi.model]: turn.modelId,
            [genAi.input]:
              input === undefined
                ? undefined
                : JSON.stringify([
                    { role: 'user', parts: [{ type: 'text', content: input }] },
                  ]),
            'evidence.prompt_digest': promptDigest,
            'evidence.workspace_example': turn.workspaceExample,
            ...observation('agent', {
              input,
              metadata: {
                promptDigest,
                workspaceExample: turn.workspaceExample,
              },
            }),
          },
        },
        parentContext(),
      );
      const context = parentContext(root);
      const tools = new Map<string, Span>();
      const generations = new Set<GenerationSpan>();
      const failures = new Set<AutoFailureKind>();
      let writes = 0,
        checkedWrites = 0;
      const pendingWrites = new Set<string>();
      const sensorStarts = new Map<string, number>();
      let previousBlocks: string[] = [];
      let response = '';
      let stopReason = 'error';
      let requestRetries = 0;
      const toolAttempts = new Map<string, number>();
      const targets = new Map<string, string>();
      let completed = 0,
        rejected = 0,
        cancelled = 0,
        unknown = 0,
        failed = 0;
      try {
        const result = await run({
          parent: root.spanContext(),
          startGeneration(model, request) {
            const generation = startGeneration(
              'generate-model-response',
              model,
              request,
              root,
              turn,
            );
            generations.add(generation);
            return {
              finish(message, error) {
                generation.finish(message, error);
                generations.delete(generation);
              },
              interrupt(cancelled, error) {
                generation.interrupt(cancelled, error);
                generations.delete(generation);
              },
            };
          },
          recordRequestRetry() {
            requestRetries++;
          },
          startTool(name, callId, args) {
            const input = capture ? traceJson(args) : undefined;
            const target = toolTarget(args);
            if (target) targets.set(callId, target);
            const span = tracer.startSpan(
              `execute_tool ${name}`,
              {
                attributes: {
                  ...identity(turn),
                  ...experiment?.attributes,
                  [genAi.operation]: 'execute_tool',
                  [genAi.tool]: name,
                  [genAi.callId]: callId,
                  [genAi.arguments]: input,
                  ...observation('tool', {
                    input,
                    metadata: { toolCallId: callId },
                  }),
                },
              },
              context,
            );
            if (turn.writeTools?.has(name)) pendingWrites.add(callId);
            if (name === 'run_sensors') sensorStarts.set(callId, writes);
            tools.set(callId, span);
          },
          endTool(name, callId, isError, output, details) {
            const span = tools.get(callId);
            if (!span) return;
            tools.delete(callId);
            if (isError) failures.add('turn_error');
            const wasWrite = pendingWrites.delete(callId);
            if (wasWrite) writes++;
            const inlineCodes =
              !isError && wasWrite ? sensorCheck(output, true) : undefined;
            if (inlineCodes) checkedWrites = writes;
            if (name === 'run_sensors' && !isError)
              checkedWrites = Math.max(
                checkedWrites,
                sensorStarts.get(callId) ?? 0,
              );
            sensorStarts.delete(callId);
            const content =
              capture && !isError && output
                ? redactTraceText(output)
                : undefined;
            if (content) {
              span.setAttribute(genAi.result, content);
              span.setAttributes(observation('tool', { output: content }));
            }
            if (inlineCodes?.length)
              span.setAttribute('evidence.sensor.block_codes', inlineCodes);
            if (name === 'run_sensors' && !isError) {
              const codes = sensorCheck(output, false) ?? [];
              if (codes.length)
                span.setAttribute('evidence.sensor.block_codes', codes);
              if (codes.some((code) => previousBlocks.includes(code))) {
                failures.add('sensor_loop');
                root.setAttribute('evidence.sensor_loop', true);
                root.setAttributes(
                  observation('agent', { metadata: { sensorLoop: true } }),
                );
              }
              previousBlocks = codes;
            }
            const evidence = modelingResult(isError, wasWrite, output, details);
            const operationId =
              evidence.operationId ??
              digestBytes(
                JSON.stringify([turn.sessionId, turn.turnId, name, callId]),
              );
            const key = name + ':' + operationId;
            const attempt = (toolAttempts.get(key) ?? 0) + 1;
            toolAttempts.set(key, attempt);
            const target = targets.get(callId) ?? evidence.target;
            targets.delete(callId);
            switch (evidence.resultKind) {
              case 'completed':
                completed++;
                break;
              case 'business_rejected':
                rejected++;
                break;
              case 'cancelled':
                cancelled++;
                break;
              case 'unknown':
                unknown++;
                break;
              case 'failed':
                failed++;
                break;
            }
            span.setAttributes({
              'evidence.operation.id': operationId,
              'evidence.operation.status': evidence.operationStatus,
              'evidence.tool.attempt': attempt,
              'evidence.tool.target': target,
              'evidence.tool.revision': evidence.revision,
              'evidence.tool.result_kind': evidence.resultKind,
              'evidence.tool.result_code': evidence.resultCode,
              'evidence.tool.reason': evidence.reason,
              'evidence.tool.recovery': evidence.recovery,
              'evidence.tool.save_status': evidence.saveStatus,
              'evidence.tool.check_status': evidence.checkStatus,
              'evidence.tool.replay_status': evidence.replayStatus,
              'evidence.tool.is_error': isError,
              ...observation('tool', {
                metadata: { ...evidence, operationId, target, attempt },
              }),
            });
            span.setStatus({
              code: isError ? SpanStatusCode.ERROR : SpanStatusCode.OK,
            });
            span.end();
          },
          recordResponse: capture
            ? (text) => {
                if (text && response.length < 2048)
                  response = [response, redactTraceText(text)]
                    .filter(Boolean)
                    .join('\n')
                    .slice(0, 2048);
              }
            : undefined,
        });
        stopReason = result.stopReason;
        return result;
      } finally {
        for (const generation of generations)
          generation.interrupt(stopReason === 'cancelled');
        for (const span of tools.values()) {
          span.setAttribute('evidence.tool.incomplete', true);
          span.setAttribute(
            'evidence.tool.result_kind',
            stopReason === 'cancelled' ? 'cancelled' : 'unknown',
          );
          if (stopReason === 'cancelled') cancelled++;
          else unknown++;
          if (stopReason !== 'cancelled')
            span.setStatus({ code: SpanStatusCode.ERROR });
          span.end();
        }
        if (response) {
          root.setAttribute(
            genAi.output,
            JSON.stringify([
              {
                role: 'assistant',
                parts: [{ type: 'text', content: response }],
              },
            ]),
          );
        }
        root.setAttribute('evidence.stop_reason', stopReason);
        // Tool counts describe execution only. A turn ending normally cannot prove task success.
        const toolCalls = completed + rejected + cancelled + unknown + failed;
        root.setAttributes({
          'evidence.request.retries': requestRetries,
          'evidence.task.tool_calls': toolCalls,
          'evidence.task.rejected_calls': rejected,
          'evidence.task.failed_calls': failed,
          'evidence.task.unknown_calls': unknown,
          'evidence.task.cancelled_calls': cancelled,
          ...observation('agent', {
            output: response || undefined,
            metadata: {
              stopReason,
              requestRetries,
              toolCalls,
              rejected,
              failed,
              unknown,
              cancelled,
            },
          }),
        });
        root.setStatus({
          code:
            stopReason === 'error'
              ? SpanStatusCode.ERROR
              : stopReason === 'cancelled'
                ? SpanStatusCode.UNSET
                : SpanStatusCode.OK,
        });
        if (stopReason === 'error') failures.add('turn_error');
        if (pendingWrites.size || writes > checkedWrites)
          failures.add('write_without_sensors');
        markFailures(root, 'evidence-modeling', failures);
        root.end();
      }
    },
    async recordFeedback(turn, kind) {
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
            ...observation('event', { metadata: { feedbackKind: kind } }),
          },
        },
        trace.setSpanContext(ROOT_CONTEXT, turn.parent),
      );
      span.addEvent('evidence.feedback', signal);
      span.end();
      await score(turn.parent.traceId, kind);
    },
    async shutdown() {
      await Promise.all([provider.shutdown(), ...pending]);
    },
  };
}
