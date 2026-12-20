import { useMemo } from 'react';
import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  MessageNotSentError,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import type { AgentConversation } from './useAgentConversation';
import { stripStorySuggestions } from './storySuggestions';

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
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('');
  let remaining = controlled ? visibleLength(text) : text.length;
  const content = message.content.map((part) => {
    if (part.type !== 'text') return part;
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
                  content: message.content.filter(
                    ({ type }) => type === 'text',
                  ),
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
        const prompt = message.content
          .filter((part) => part.type === 'text')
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
        unconfigured || sendReview || readOnlyQuestion
          ? undefined
          : async (parentId) => {
              await retryLastTurn(parentId);
            },
    }),
    [
      agent.messages,
      agent.focusByMessageId,
      agent.running,
      agent.stop,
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
