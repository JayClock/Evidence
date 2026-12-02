import type { AgentTurnFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { ArrowUpRight } from 'lucide-react';
import { Badge, Button, badgeVariants, cn } from '@evidence-poc/desktop-ui-kit';
import {
  Thread,
  ExternalThreadProvider,
  type ExternalThreadAdapter,
  type ThreadComponents,
  type ThreadMessageLike,
} from '@evidence-poc/desktop-ui-chat';
import type { PiConversation } from '../../state/usePiConversation';

const convertMessage = (message: ThreadMessageLike) => message;
const noWelcome = () => null;
const ignoreMessage = async () => undefined;

const defaultFocusLabel = (focus: AgentTurnFocus) => {
  switch (focus.kind) {
    case 'canvas':
      return '全局画布';
    case 'relationship':
      return focus.edgeId;
    case 'what_if':
      return `异常推演 · ${focus.entityId}`;
    case 'entities':
      return focus.nodeIds.length === 1
        ? focus.nodeIds[0]
        : `已选 ${focus.nodeIds.length} 个对象`;
  }
};

export interface EvidenceAgentThreadProps {
  conversation: Pick<
    PiConversation,
    'messages' | 'running' | 'stop' | 'stopError' | 'focusByMessageId'
  >;
  resolveFocusLabel?: (focus: AgentTurnFocus) => string;
  onSelectFocus?: (focus: AgentTurnFocus) => void;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
}

/** The official Thread owns chat rendering; Evidence supplies scope and actions. */
export const EvidenceAgentThread = ({
  conversation,
  resolveFocusLabel = defaultFocusLabel,
  onSelectFocus,
  aiConfigured = true,
  onConfigureAi,
}: EvidenceAgentThreadProps) => {
  const { messages, running, stop, stopError, focusByMessageId } = conversation;
  const components: ThreadComponents = {
    Welcome: noWelcome,
    renderUserMessageHeader: (messageId) => {
      const focus = focusByMessageId.get(messageId);
      if (!focus) return null;
      const label = resolveFocusLabel(focus);
      const readOnly =
        (focus.kind === 'entities' || focus.kind === 'relationship') &&
        focus.readOnly === true;
      const caption = readOnly ? `只读体检 · ${label}` : label;
      const variant =
        readOnly || focus.kind === 'what_if'
          ? 'warning'
          : focus.kind === 'canvas'
            ? 'businessMode'
            : 'info';
      return focus.kind !== 'canvas' && onSelectFocus ? (
        <button
          type="button"
          className={cn(
            badgeVariants({ variant }),
            'max-w-full cursor-pointer hover:underline focus-visible:outline-ring',
          )}
          onClick={() => onSelectFocus(focus)}
        >
          <span className="truncate">{caption}</span>
          <ArrowUpRight className="size-3 shrink-0" aria-hidden />
        </button>
      ) : (
        <Badge variant={variant} className="max-w-full">
          <span className="truncate">{caption}</span>
        </Badge>
      );
    },
  };
  const adapter: ExternalThreadAdapter = {
    messages,
    convertMessage,
    isRunning: running,
    isDisabled: !aiConfigured,
    isSendDisabled: true,
    onNew: ignoreMessage,
    onCancel: stop,
  };

  return (
    <ExternalThreadProvider adapter={adapter}>
      <div
        className="flex min-h-0 flex-1 flex-col text-sm [&_.aui-user-message-content]:bg-accent [&_.aui-user-message-content]:px-3"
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
          <Thread showComposer={false} components={components} />
        )}
      </div>
    </ExternalThreadProvider>
  );
};
