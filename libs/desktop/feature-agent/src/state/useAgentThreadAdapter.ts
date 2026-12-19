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
  suggestions: readonly (Partial<CanvasAiIntent> & {
    title: string;
    prompt: string;
  })[];
  dispatchIntent: (intent: CanvasAiIntent) => Promise<boolean>;
  retryLastTurn: (parentId: string | null) => Promise<void>;
}

const convertMessage = (message: ThreadMessageLike): ThreadMessageLike => {
  if (message.role !== 'assistant') return message;
  const content =
    typeof message.content === 'string'
      ? stripStorySuggestions(message.content)
      : message.content.map((part) =>
          part.type === 'text'
            ? { ...part, text: stripStorySuggestions(part.text) }
            : part,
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
}: AgentThreadOptions) {
  const unconfigured = aiConfigured === false;
  return useMemo<ExternalThreadAdapter>(
    () => ({
      messages: agent.messages,
      convertMessage,
      isRunning: agent.running,
      isDisabled: modelActionsBlocked && !agent.running,
      isSendDisabled: modelActionsBlocked || unconfigured,
      suggestions,
      onNew: async (message) => {
        const prompt = message.content
          .filter((part) => part.type === 'text')
          .map((part) => part.text)
          .join('\n')
          .trim();
        const suggestion = suggestions.find((item) => item.prompt === prompt);
        if (
          prompt &&
          !(await dispatchIntent({
            focus: suggestion?.focus ?? activeFocus,
            prompt,
            readOnly: suggestion?.readOnly,
            rehearsal: suggestion?.rehearsal,
          }))
        )
          throw new MessageNotSentError();
      },
      onCancel: agent.stop,
      onReload: unconfigured
        ? undefined
        : async (parentId) => {
            await retryLastTurn(parentId);
          },
    }),
    [
      agent.messages,
      agent.running,
      agent.stop,
      modelActionsBlocked,
      unconfigured,
      suggestions,
      dispatchIntent,
      activeFocus,
      retryLastTurn,
    ],
  );
}
