import type { AgentTurnFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { useCallback } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import {
  Thread,
  ExternalThreadProvider,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence-poc/desktop-ui-chat';
import type { PiConversation } from '../../state/usePiConversation';

const convertMessage = (message: ThreadMessageLike) => message;
const threadComponents = { Welcome: () => null };

/** The official Thread owns chat rendering; Evidence supplies scope and actions. */
export const EvidenceAgentThread = ({
  focus,
  conversation,
  sendDisabled,
  onSubmit,
  aiConfigured = true,
  onConfigureAi,
  showComposer = true,
}: {
  focus: AgentTurnFocus;
  conversation: Pick<
    PiConversation,
    'messages' | 'running' | 'stop' | 'stopError'
  >;
  sendDisabled: boolean;
  showComposer?: boolean;
  onSubmit: (
    text: string,
    focus: AgentTurnFocus,
  ) => ReturnType<PiConversation['submit']>;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
}) => {
  const { messages, running, stop, stopError } = conversation;
  const onNew: ExternalThreadAdapter['onNew'] = useCallback(
    async ({ content }) => {
      if (!aiConfigured || sendDisabled) return;
      const text = content
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join('');
      await onSubmit(text, focus);
    },
    [aiConfigured, sendDisabled, focus, onSubmit],
  );
  const adapter: ExternalThreadAdapter = {
    messages,
    convertMessage,
    isRunning: running,
    isDisabled: !aiConfigured,
    isSendDisabled: sendDisabled,
    onNew,
    onCancel: stop,
  };
  return (
    <ExternalThreadProvider adapter={adapter}>
      <div
        className="flex min-h-0 flex-1 flex-col"
        data-evidence-agent-thread=""
      >
        {!aiConfigured && (
          <div className="flex shrink-0 flex-col items-start gap-2 p-3 text-xs">
            <p>配置大模型后即可开始问询。</p>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onConfigureAi}
            >
              配置 Pi 模型
            </Button>
          </div>
        )}
        {stopError && (
          <p role="alert" className="px-3 text-sm">
            {stopError}
          </p>
        )}
        {(aiConfigured || messages.length > 0) && (
          <Thread
            components={threadComponents}
            showComposer={showComposer}
            composerLabel="访谈内容"
            composerPlaceholder="回答业务问题，或补充已有约定"
          />
        )}
      </div>
    </ExternalThreadProvider>
  );
};
