import type { AgentSessionEvent } from '@earendil-works/pi-coding-agent';
import type {
  AgentStreamEvent,
  AssistantPart,
} from '../client/streamEvents.js';
import type { TurnSpan } from '../telemetry/otelHarnessTracer.js';

export interface PiEventProjector {
  startTool(toolCallId: string, toolName: string, input: unknown): void;
  endTool(
    toolCallId: string,
    toolName: string,
    output: string | undefined,
    isError: boolean,
  ): void;
  update(event: AgentSessionEvent, span?: TurnSpan): void;
  finish(): void;
}

export function createPiEventProjector(
  publish: (event: AgentStreamEvent) => void,
): PiEventProjector {
  let parts: AssistantPart[] = [];
  let assistantStarted = false;
  const tools = new Set<string>();
  const snapshot = (done: boolean) => {
    if (parts.length)
      publish({ type: 'assistant-message', parts: [...parts], done });
  };
  const finish = () => {
    snapshot(true);
    parts = [];
  };
  const startTool: PiEventProjector['startTool'] = (
    toolCallId,
    toolName,
    input,
  ) => {
    tools.add(toolCallId);
    parts.push({ type: 'tool-call', toolCallId, toolName, input });
    snapshot(false);
    publish({ type: 'tool-call-started', toolCallId, toolName, input });
  };
  const endTool: PiEventProjector['endTool'] = (
    toolCallId,
    toolName,
    output,
    isError,
  ) => {
    if (!tools.has(toolCallId)) startTool(toolCallId, toolName, undefined);
    publish({
      type: 'tool-call-completed',
      toolCallId,
      toolName,
      output,
      isError,
    });
  };
  return {
    startTool,
    endTool,
    finish,
    update(event, span) {
      switch (event.type) {
        case 'message_start':
          if (event.message.role === 'assistant') {
            if (assistantStarted) finish();
            assistantStarted = true;
          }
          break;
        case 'message_end':
          if (
            span &&
            event.message.role === 'assistant' &&
            event.message.stopReason !== 'error'
          ) {
            span.recordResponse?.(
              event.message.content
                .flatMap((part) => (part.type === 'text' ? [part.text] : []))
                .join('\n'),
            );
          }
          break;
        case 'message_update': {
          const delta = event.assistantMessageEvent;
          if (delta.type !== 'text_delta' && delta.type !== 'thinking_delta')
            break;
          if (!delta.delta) break;
          if (delta.type === 'thinking_delta') {
            const thought = delta.partial.content[delta.contentIndex];
            if (thought?.type !== 'thinking' || thought.redacted) break;
          }
          const type = delta.type === 'text_delta' ? 'text' : 'reasoning';
          const last = parts.at(-1);
          if (last?.type === type)
            parts[parts.length - 1] = { type, text: last.text + delta.delta };
          else parts.push({ type, text: delta.delta });
          snapshot(false);
          break;
        }
        case 'auto_retry_start':
          span?.recordRequestRetry?.();
          break;
        case 'tool_execution_start':
          span?.startTool(event.toolName, event.toolCallId, event.args);
          startTool(event.toolCallId, event.toolName, event.args);
          break;
        case 'tool_execution_end': {
          const isError = event.isError || event.result?.isError === true;
          const output = safeToolOutput(event.result);
          span?.endTool(
            event.toolName,
            event.toolCallId,
            isError,
            output,
            event.result?.details,
          );
          endTool(event.toolCallId, event.toolName, output, isError);
          break;
        }
      }
    },
  };
}

const safeToolOutput = (
  result: { content?: { type: string; text?: string }[] } | undefined,
) =>
  result?.content
    ?.flatMap((item) =>
      item.type === 'text' && item.text !== undefined ? [item.text] : [],
    )
    .join('\n');
