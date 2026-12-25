import type {
  Api,
  AssistantMessage,
  Context,
  Model,
} from '@earendil-works/pi-ai';
import type { SpanContext } from '@opentelemetry/api';
import type { SpanProcessor } from '@opentelemetry/sdk-trace';

export const TURN_TRACE_NAME = 'invoke_agent evidence-pi';
export type FeedbackKind =
  | 'undo_ai_write'
  | 'reject_patch'
  | 'retry_turn'
  | 'overwrite_ai_write';
export type AutoFailureKind =
  | 'sensor_loop'
  | 'turn_error'
  | 'write_without_sensors';
export interface TurnIdentity {
  sessionId: string;
  turnId?: string;
  taskId?: string;
  requestAttempt?: number;
}
export interface TurnTrace extends TurnIdentity {
  parent: SpanContext;
}
export type RequestModel = Pick<Model<Api>, 'id' | 'provider'>;
export interface GenerationErrorInfo {
  name?: string;
  message: string;
  code?: string;
  causeCode?: string;
  elapsedMs: number;
  provider?: string;
  receivedChunks: number;
}

export interface GenerationSpan {
  finish(response: AssistantMessage, error?: GenerationErrorInfo): void;
  interrupt(cancelled: boolean, error?: GenerationErrorInfo): void;
}
export interface TurnSpan {
  readonly parent: SpanContext;
  startGeneration(model: RequestModel, context: Context): GenerationSpan;
  startTool(name: string, callId: string, args: unknown): void;
  endTool(
    name: string,
    callId: string,
    isError: boolean,
    output?: string,
    details?: unknown,
  ): void;
  recordRequestRetry?: () => void;
  recordResponse?: (text: string) => void;
}
export interface HarnessTelemetry {
  startExperimentTrial?(trial: {
    runId: string;
    runName: string;
    datasetId: string;
    itemId: string;
    caseName: string;
    variant: string;
    input: string;
  }): {
    traceId: string;
    observationId: string;
    finish(output?: string, failed?: boolean): void;
  };
  withTurnSpan<T extends { stopReason: string }>(
    turn: TurnIdentity & {
      modelId?: string;
      writeTools?: ReadonlySet<string>;
      workspaceExample?: string;
      systemPrompt: string;
      userText: string;
    },
    run: (span?: TurnSpan) => Promise<T>,
  ): Promise<T>;
  recordFeedback(turn: TurnTrace, kind: FeedbackKind): Promise<void>;
  shutdown(): Promise<void>;
}
export const noopTelemetry: HarnessTelemetry = {
  withTurnSpan: (_turn, run) => run(),
  recordFeedback: () => Promise.resolve(),
  shutdown: () => Promise.resolve(),
};

/** Keep the SDK, exporter, hash and content processing off the default startup path. */
export async function createHarnessTelemetry(
  env: NodeJS.ProcessEnv = process.env,
  processor?: SpanProcessor,
): Promise<HarnessTelemetry> {
  const langfuse = env.LANGFUSE_PUBLIC_KEY && env.LANGFUSE_SECRET_KEY;
  if (!env.EVIDENCE_OTEL_ENDPOINT && !langfuse && !processor)
    return noopTelemetry;
  try {
    const { otlpTelemetry } = await import('./otlpTelemetry.js');
    return otlpTelemetry(env, processor);
  } catch {
    console.warn('Evidence could not initialize trace export.');
    return noopTelemetry;
  }
}
