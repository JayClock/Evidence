import { useMemo } from 'react';
import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  MessageNotSentError,
  unsupportedHistoryPart,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import type { AgentConversation } from './useAgentConversation';
import { stripStorySuggestions } from './storySuggestions';
import {
  agentReplayBlock,
  blockedAgentReplies,
  findAgentPrompt,
} from './agentReplay';

export interface AgentThreadOptions {
  agent: Pick<
    AgentConversation,
    'messages' | 'running' | 'stop' | 'stopError' | 'focusByMessageId'
  >;
  modelActionsBlocked: boolean;
  aiConfigured?: boolean;
  activeFocus: AgentTurnFocus;
  suggestions?: readonly { id: string; question: string }[];
  dispatchIntent: (intent: CanvasAiIntent) => Promise<boolean>;
  sendReview?: (prompt: string) => Promise<boolean>;
  readOnlyQuestion?: {
    focus: { kind: 'entities'; nodeIds: readonly string[]; readOnly: true };
    enabled: boolean;
    send: (prompt: string) => Promise<boolean>;
  };
  retryLastTurn: (parentId: string | null) => Promise<void>;
}

// A structured trailer is never visible Markdown. Search the combined text so
// a delimiter split between streaming parts cannot reach copy or live regions.
const visibleLength = (text: string) => {
  const markers = [
    '```evidence-story',
    '```evidence-review',
    '```story-suggestions',
  ];
  const start = text.search(
    /```(?:evidence-(?:story|review)|story-suggestions)/u,
  );
  if (start >= 0) return start;
  const suffix = text.slice(text.lastIndexOf('\n') + 1).trimStart();
  return suffix && markers.some((marker) => marker.startsWith(suffix))
    ? text.length - suffix.length
    : text.length;
};
export function convertMessage(
  message: ThreadMessageLike,
  controlled: boolean,
): ThreadMessageLike {
  if (message.role !== 'assistant') return message;
  if (typeof message.content === 'string')
    return {
      ...message,
      content: controlled
        ? message.content.slice(0, visibleLength(message.content)).trimEnd()
        : stripStorySuggestions(message.content),
    };
  const text = message.content
    .flatMap((part) =>
      part?.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
    )
    .join('');
  let remaining = controlled ? visibleLength(text) : text.length;
  const content = message.content.map((part) => {
    if (part?.type !== 'text' || typeof part.text !== 'string') return part;
    const visible = part.text.slice(0, remaining);
    remaining = Math.max(0, remaining - part.text.length);
    return { ...part, text: stripStorySuggestions(visible) };
  });
  return { ...message, content };
}

export function useAgentThreadAdapter({
  agent,
  modelActionsBlocked,
  aiConfigured,
  activeFocus,
  suggestions,
  dispatchIntent,
  retryLastTurn,
  sendReview,
  readOnlyQuestion,
}: AgentThreadOptions) {
  const unconfigured = aiConfigured === false;
  const { messages, focusByMessageId } = agent;
  const blockedReplies = useMemo(
    () => blockedAgentReplies({ messages, focusByMessageId }),
    [messages, focusByMessageId],
  );
  return useMemo<ExternalThreadAdapter>(
    () => ({
      messages: agent.messages,
      convertMessage: (message) => {
        const focus = agent.focusByMessageId.get(`${message.id}:user`);
        if (
          message.role === 'assistant' &&
          message.metadata?.custom?.readOnlyContextId !== undefined
        ) {
          return convertMessage(
            typeof message.content === 'string'
              ? message
              : {
                  ...message,
                  content: message.content.flatMap<
                    Exclude<ThreadMessageLike['content'], string>[number]
                  >((part) => {
                    switch (part?.type) {
                      case 'tool-call':
                      case 'reasoning':
                      case 'source':
                        return [];
                      case 'text':
                        return [part];
                      default:
                        return [unsupportedHistoryPart];
                    }
                  }),
                },
            true,
          );
        }
        return convertMessage(
          message,
          focus?.kind === 'canvas' &&
            !!(focus.reviewDiscussion || focus.storyQuestion),
        );
      },
      isRunning: agent.running,
      isDisabled: modelActionsBlocked && !agent.running,
      isSendDisabled:
        modelActionsBlocked ||
        unconfigured ||
        readOnlyQuestion?.enabled === false,
      // The installed primitives expose only title, prompt and label. The
      // unused secondary label carries the selection ID, never an instruction.
      suggestions: suggestions?.map(({ id, question }) => ({
        title: question,
        prompt: question,
        label: id,
      })),
      onNew: async (message) => {
        if (
          message.attachments?.length ||
          !message.content.every(
            (part): part is Extract<typeof part, { type: 'text' }> =>
              part?.type === 'text' && typeof part.text === 'string',
          )
        ) {
          throw new MessageNotSentError('当前对话只能发送文字，材料未发送。');
        }
        const prompt = message.content
          .map((part) => part.text)
          .join('\n')
          .trim();
        if (readOnlyQuestion) {
          if (
            !prompt ||
            modelActionsBlocked ||
            unconfigured ||
            !readOnlyQuestion.enabled ||
            sendReview ||
            activeFocus !== readOnlyQuestion.focus ||
            activeFocus.kind !== 'entities' ||
            activeFocus.readOnly !== true ||
            activeFocus.nodeIds.length === 0 ||
            activeFocus.rehearsal ||
            activeFocus.inquiry ||
            !(await readOnlyQuestion.send(prompt))
          )
            throw new MessageNotSentError();
          return;
        }
        if (sendReview) {
          if (
            !prompt ||
            modelActionsBlocked ||
            unconfigured ||
            !(await sendReview(prompt))
          )
            throw new MessageNotSentError();
          return;
        }
        if (
          !prompt ||
          modelActionsBlocked ||
          unconfigured ||
          !(await dispatchIntent({ focus: activeFocus, prompt }))
        )
          throw new MessageNotSentError();
      },
      onCancel: agent.stop,
      onReload:
        unconfigured || modelActionsBlocked || sendReview || readOnlyQuestion
          ? undefined
          : async (parentId, config) => {
              const user = findAgentPrompt(agent.messages, parentId);
              if (
                !user?.id ||
                typeof user.content !== 'string' ||
                user.attachments?.length ||
                agentReplayBlock(user, agent.focusByMessageId.get(user.id)) ||
                blockedReplies.has(user.id.slice(0, -':user'.length)) ||
                (config.sourceId && blockedReplies.has(config.sourceId))
              )
                return;
              await retryLastTurn(user.id);
            },
    }),
    [
      agent.messages,
      agent.focusByMessageId,
      agent.running,
      agent.stop,
      blockedReplies,
      modelActionsBlocked,
      unconfigured,
      suggestions,
      dispatchIntent,
      activeFocus,
      retryLastTurn,
      sendReview,
      readOnlyQuestion,
    ],
  );
}
