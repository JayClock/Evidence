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
  retryLastTurn: (parentId: string | null) => Promise<void>;
}

const stripProtocol = (text: string) =>
  stripStorySuggestions(text).replace(
    /^\s*```evidence-(?:review|story)[^\n]*(?:\n[\s\S]*?(?:^\s*```\s*$|$(?![\s\S])))?/gm,
    '',
  );

const convertMessage = (
  message: ThreadMessageLike,
  review: boolean,
): ThreadMessageLike => {
  const strip = review ? stripProtocol : stripStorySuggestions;
  if (message.role !== 'assistant') return message;
  const content =
    typeof message.content === 'string'
      ? strip(message.content)
      : message.content.map((part) =>
          part.type === 'text' ? { ...part, text: strip(part.text) } : part,
        );
  return { ...message, content };
};

export function useAgentThreadAdapter({
  agent,
  modelActionsBlocked,
  aiConfigured,
  activeFocus,
  suggestions,
  dispatchIntent,
  retryLastTurn,
  sendReview,
}: AgentThreadOptions) {
  const unconfigured = aiConfigured === false;
  return useMemo<ExternalThreadAdapter>(
    () => ({
      messages: agent.messages,
      convertMessage: (message) => {
        const focus = agent.focusByMessageId.get(`${message.id}:user`);
        return convertMessage(
          message,
          focus?.kind === 'canvas' &&
            !!(focus.reviewDiscussion || focus.storyQuestion),
        );
      },
      isRunning: agent.running,
      isDisabled: modelActionsBlocked && !agent.running,
      isSendDisabled: modelActionsBlocked || unconfigured,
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
        unconfigured || sendReview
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
    ],
  );
}
