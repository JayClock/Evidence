import type { TurnTrace } from './otelHarnessTracer.js';

export const TURN_TRACE_NOTIFICATION = '_evidence/turn_trace';

// W3C trace context crosses only the built-in ACP connection. Never trust a
// sender-provided OTLP endpoint, session object or baggage.
export function parseTurnTrace(value: unknown): TurnTrace | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    !('traceparent' in value) ||
    typeof value.traceparent !== 'string' ||
    !('sessionId' in value) ||
    typeof value.sessionId !== 'string' ||
    !('turnId' in value) ||
    typeof value.turnId !== 'string'
  )
    return;
  const match = /^00-([a-f0-9]{32})-([a-f0-9]{16})-(0[01])$/.exec(
    value.traceparent,
  );
  if (!match || /^0+$/.test(match[1]) || /^0+$/.test(match[2])) return;
  return {
    sessionId: value.sessionId,
    turnId: value.turnId,
    parent: {
      traceId: match[1],
      spanId: match[2],
      traceFlags: Number(match[3]),
      isRemote: true,
    },
  };
}
