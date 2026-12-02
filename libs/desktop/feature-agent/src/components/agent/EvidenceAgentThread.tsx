import type { AgentTurnFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { ArrowUpRight, Crosshair } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge, Button, badgeVariants, cn } from '@evidence-poc/desktop-ui-kit';
import {
  Thread,
  ExternalThreadProvider,
  type ExternalThreadAdapter,
  type ThreadComponents,
  type ThreadMessageLike,
} from '@evidence-poc/desktop-ui-chat';
import { AgentPermissionCard } from './AgentPermissionCard';
import type { AgentConversation } from '../../state/useAgentConversation';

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
    AgentConversation,
    'messages' | 'running' | 'stop' | 'stopError' | 'focusByMessageId'
  > &
    Partial<Pick<AgentConversation, 'permissions' | 'resolvePermission'>>;
  pendingPatch?: ReactNode;
  pendingPatchMessageId?: string;
  canLocateMessage?: (messageId: string) => boolean;
  onLocateMessage?: (messageId: string) => void;
  resolveFocusLabel?: (focus: AgentTurnFocus) => string;
  onSelectFocus?: (focus: AgentTurnFocus) => void;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onConfigureExternal?: () => void;
}

/** The official Thread owns chat rendering; Evidence supplies scope and actions. */
export const EvidenceAgentThread = ({
  conversation,
  pendingPatch,
  pendingPatchMessageId,
  canLocateMessage,
  onLocateMessage,
  resolveFocusLabel = defaultFocusLabel,
  onSelectFocus,
  aiConfigured = true,
  onConfigureAi,
  onConfigureExternal,
}: EvidenceAgentThreadProps) => {
  const {
    messages,
    running,
    stop,
    stopError,
    focusByMessageId,
    permissions,
    resolvePermission,
  } = conversation;
  const assistantId = running ? messages.at(-1)?.id : undefined;
  const patchAnchorId = pendingPatch
    ? (pendingPatchMessageId ??
      messages.filter(({ role }) => role === 'assistant').at(-1)?.id)
    : undefined;
  const components: ThreadComponents = {
    Welcome: noWelcome,
    renderAssistantActionBarExtra: (messageId) =>
      onLocateMessage && canLocateMessage?.(messageId) ? (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-primary"
          onClick={() => onLocateMessage(messageId)}
        >
          <Crosshair aria-hidden="true" className="size-3.5" />
          定位变更
        </Button>
      ) : null,
    renderAssistantMessageFooter: (messageId) => (
      <>
        {messageId === assistantId &&
        permissions?.length &&
        resolvePermission ? (
          <div
            className="my-2 flex flex-col gap-2"
            role="group"
            aria-label="待审批请求"
          >
            {permissions.map((request, index) => (
              <AgentPermissionCard
                key={request.requestId}
                request={request}
                resolve={resolvePermission}
                shortcutEnabled={index === 0}
              />
            ))}
          </div>
        ) : null}
        {messageId === patchAnchorId ? pendingPatch : null}
      </>
    ),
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
          <aside className="flex shrink-0 flex-col items-start gap-2 border-b border-border p-3 text-xs">
            <p>选择一个对话引擎即可开始问询。已输入的内容会保留在输入框。</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onConfigureAi}
              >
                配置内置 API Key
              </Button>
              {onConfigureExternal ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={onConfigureExternal}
                >
                  接入本机 Claude / Codex
                </Button>
              ) : null}
            </div>
          </aside>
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
