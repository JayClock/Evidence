import type {
  SessionNotification,
  ToolCallUpdate,
} from '@agentclientprotocol/sdk';

export type AcpConfigOptionCategory =
  | 'mode'
  | 'model'
  | 'model_config'
  | 'thought_level'
  | (string & {});

export interface AcpConfigSelectChoice {
  value: string;
  name: string;
  description?: string | null;
}

export interface AcpConfigSelectGroup {
  group: string;
  name: string;
  options: readonly AcpConfigSelectChoice[];
}

/** ACP configuration projected without protocol extension metadata. */
export type AcpConfigOption = {
  id: string;
  name: string;
  description?: string | null;
  category?: AcpConfigOptionCategory | null;
} & (
  | {
      type: 'select';
      currentValue: string;
      options:
        | readonly AcpConfigSelectChoice[]
        | readonly AcpConfigSelectGroup[];
    }
  | { type: 'boolean'; currentValue: boolean }
);

export type AssistantPart =
  | { type: 'text' | 'reasoning'; text: string }
  | { type: 'tool-call'; toolCallId: string; toolName: string; input: unknown };

/** Browser-safe snapshots without provider metadata or redacted reasoning. */
export type AgentStreamEvent =
  | {
      type: 'assistant-message';
      parts: readonly AssistantPart[];
      done: boolean;
    }
  | {
      type: 'tool-call-started';
      toolCallId: string;
      toolName: string;
      input: unknown;
    }
  | {
      type: 'tool-call-completed';
      toolCallId: string;
      toolName: string;
      output: unknown;
      isError: boolean;
    }
  | { type: 'agent-settled'; aborted: boolean }
  | { type: 'agent-error'; message: string };

/** Accumulates ACP deltas once so the renderer can keep consuming snapshots. */
export const createAcpEventProjector = (
  publish: (event: AgentStreamEvent) => void,
) => {
  let parts: AssistantPart[] = [];
  let lastMessageId: string | undefined;
  const tools = new Map<string, ToolCallUpdate>();
  const snapshot = (done: boolean) => {
    if (parts.length)
      publish({ type: 'assistant-message', parts: [...parts], done });
  };
  const finishMessage = () => {
    snapshot(true);
    parts = [];
    lastMessageId = undefined;
  };
  return {
    update({ update }: SessionNotification) {
      switch (update.sessionUpdate) {
        case 'agent_message_chunk':
        case 'agent_thought_chunk': {
          if (update.content.type !== 'text' || !update.content.text) return;
          const { messageId } = update;
          if (messageId != null && lastMessageId && messageId !== lastMessageId)
            finishMessage();
          if (messageId != null) lastMessageId = messageId;
          const type =
            update.sessionUpdate === 'agent_message_chunk'
              ? 'text'
              : 'reasoning';
          const last = parts.at(-1);
          if (last?.type === type)
            parts[parts.length - 1] = {
              type,
              text: last.text + update.content.text,
            };
          else parts.push({ type, text: update.content.text });
          snapshot(false);
          break;
        }
        case 'tool_call':
        case 'tool_call_update': {
          const { toolCallId } = update;
          const previous = tools.get(toolCallId);
          const tool = {
            ...previous,
            ...update,
            name: update.name ?? previous?.name,
            title: update.title ?? previous?.title,
            status: update.status ?? previous?.status,
          };
          tools.set(toolCallId, tool);
          const toolName = tool.name ?? tool.title ?? '工具';
          if (!previous) {
            parts.push({
              type: 'tool-call',
              toolCallId,
              toolName,
              input: tool.rawInput,
            });
            snapshot(false);
          }
          if (
            !previous ||
            tool.rawInput !== previous.rawInput ||
            toolName !== (previous.name ?? previous.title)
          ) {
            publish({
              type: 'tool-call-started',
              toolCallId,
              toolName,
              input: tool.rawInput,
            });
          }
          if (tool.status === 'completed' || tool.status === 'failed') {
            publish({
              type: 'tool-call-completed',
              toolCallId,
              toolName,
              output:
                tool.rawOutput ??
                tool.content?.map((entry) =>
                  entry.type === 'content' && entry.content.type === 'text'
                    ? entry.content.text
                    : entry,
                ),
              isError: tool.status === 'failed',
            });
          }
          break;
        }
      }
    },
    finishMessage,
    finish(aborted: boolean) {
      finishMessage();
      tools.clear();
      publish({ type: 'agent-settled', aborted });
    },
  };
};
