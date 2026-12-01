import type { InquiryFocus } from '@evidence-poc/desktop-contracts/agentIpc';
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
  reviewPending,
  aiConfigured = true,
  onConfigureAi,
}: {
  focus: InquiryFocus;
  conversation: PiConversation;
  reviewPending: boolean;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
}) => {
  const { messages, running, submit, stop, stopError } = conversation;
  const onNew: ExternalThreadAdapter['onNew'] = useCallback(
    async ({ content }) => {
      if (!aiConfigured || reviewPending) return;
      const text = content
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join('');
      await submit(text, focus);
    },
    [aiConfigured, reviewPending, focus, submit],
  );
  const adapter: ExternalThreadAdapter = {
    messages,
    convertMessage,
    isRunning: running,
    isDisabled: !aiConfigured,
    isSendDisabled: reviewPending,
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
            <p>配置大模型后即可围绕选区提问。</p>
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
            composerLabel="访谈内容"
            composerPlaceholder="回答业务问题，或补充已有约定"
          />
        )}
      </div>
    </ExternalThreadProvider>
  );
};
