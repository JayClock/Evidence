import type { SpanContext } from '@opentelemetry/api';
import type { SpanProcessor } from '@opentelemetry/sdk-trace';

export type FeedbackKind =
  | 'undo_ai_write'
  | 'reject_patch'
  | 'retry_turn'
  | 'overwrite_ai_write';
export interface TurnIdentity {
  sessionId: string;
  turnId?: string;
}
export interface TurnTrace extends TurnIdentity {
  parent: SpanContext;
}
export interface TurnSpan {
  readonly parent: SpanContext;
  startTool(name: string, callId: string, args: unknown): void;
  endTool(
    name: string,
    callId: string,
    isError: boolean,
    output?: string,
  ): void;
  recordResponse?: (text: string) => void;
  recordUsage(input: number, output: number): void;
}
export interface HarnessTelemetry {
  withTurnSpan<T extends { stopReason: string }>(
    turn: TurnIdentity & {
      modelId?: string;
      systemPrompt: string;
      userText: string;
    },
    run: (span?: TurnSpan) => Promise<T>,
  ): Promise<T>;
  recordFeedback(turn: TurnTrace, kind: FeedbackKind): void;
  shutdown(): Promise<void>;
}
export const noopTelemetry: HarnessTelemetry = {
  withTurnSpan: (_turn, run) => run(),
  recordFeedback: () => undefined,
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
  const { otlpTelemetry } = await import('./otlpTelemetry.js');
  return otlpTelemetry(env, processor);
}
