import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import { ArrowUpRight, Crosshair } from 'lucide-react';
import { useMemo } from 'react';
import { Badge, Button, badgeVariants, cn } from '@evidence/desktop-ui-kit';
import { Thread, type ThreadComponents } from '@evidence/desktop-ui-chat';
import type { AgentConversation } from '../../state/useAgentConversation';
import { blockedAgentReplies } from '../../state/agentReplay';

import {
  EvidenceToolCard,
  summarizeEvidenceToolGroup,
  ToolPresentation,
  toolResultNeedsAttention,
} from './toolUis';

function EvidenceThreadWelcome({ guided = false }: { guided?: boolean }) {
  return (
    <div className="space-y-1 px-3 py-4 text-center">
      <h3 className="text-sm font-semibold">画布 AI 对话已就绪</h3>
      <p className="text-xs text-muted-foreground">
        {guided
          ? '输入业务内容，开始对话。'
          : '在输入框选择对话模式，再输入业务内容。'}
      </p>
    </div>
  );
}

function GuidedThreadWelcome() {
  return <EvidenceThreadWelcome guided />;
}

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
    'messages' | 'stopError' | 'focusByMessageId'
  >;

  renderAssistantMessageFooter?: ThreadComponents['renderAssistantMessageFooter'];
  compactToolGroup?: ThreadComponents['compactToolGroup'];
  renderQuestionAction?: ThreadComponents['renderAssistantActionBarExtra'];
  replayDisabled?: boolean;
  guided?: boolean;
  canLocateMessage?: (messageId: string) => boolean;
  onLocateMessage?: (messageId: string) => void;
  resolveFocusLabel?: (focus: AgentTurnFocus) => string;
  onSelectFocus?: (focus: AgentTurnFocus) => void;
  aiConfigured?: boolean;
  engineeringLens?: boolean;
  modelRevision?: number;
  onConfigureAi?: () => void;
  onConfigureExternal?: () => void;
}

/** The official Thread owns chat rendering; Evidence supplies scope and actions. */
export const EvidenceAgentThread = ({
  conversation,
  compactToolGroup,
  renderAssistantMessageFooter,
  renderQuestionAction,
  replayDisabled,
  guided,
  canLocateMessage,
  onLocateMessage,
  resolveFocusLabel = defaultFocusLabel,
  onSelectFocus,
  aiConfigured = true,
  engineeringLens = false,
  modelRevision,
  onConfigureAi,
  onConfigureExternal,
}: EvidenceAgentThreadProps) => {
  const { messages, stopError, focusByMessageId } = conversation;
  const glossaryMessages = useMemo(
    () =>
      new Set(
        messages
          .filter(
            ({ metadata }) => metadata?.custom?.readOnlyContextId !== undefined,
          )
          .map(({ id }) => id),
      ),
    [messages],
  );
  const blockedReplies = useMemo(
    () => blockedAgentReplies({ messages, focusByMessageId }),
    [messages, focusByMessageId],
  );
  const components = useMemo<ThreadComponents>(
    () => ({
      renderAssistantMessageFooter,
      canReloadMessage: (messageId) =>
        !replayDisabled && !blockedReplies.has(messageId),
      Welcome: guided ? GuidedThreadWelcome : EvidenceThreadWelcome,
      ToolCard: EvidenceToolCard,
      summarizeToolGroup: (parts, active) =>
        summarizeEvidenceToolGroup(parts, active, modelRevision),
      compactToolGroup,
      toolResultNeedsAttention: (name, result) =>
        toolResultNeedsAttention(name, result, modelRevision),
      renderAssistantActionBarExtra: (messageId) => {
        const edit = renderQuestionAction?.(messageId);
        if (!onLocateMessage || !canLocateMessage?.(messageId)) return edit;
        return (
          <>
            {edit}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => onLocateMessage(messageId)}
            >
              <Crosshair aria-hidden="true" className="size-3.5" />
              定位变更
            </Button>
          </>
        );
      },
      renderUserMessageHeader: (messageId) => {
        const focus = focusByMessageId.get(messageId);
        if (!focus) return null;
        const label = resolveFocusLabel(focus);
        const readOnly = 'readOnly' in focus && focus.readOnly === true;
        const glossary = glossaryMessages.has(messageId);
        const caption = glossary
          ? `词典提问 · ${label}`
          : focus.kind === 'canvas' && focus.reviewDiscussion
            ? `只读审阅 · ${label}`
            : readOnly
              ? `只读提问 · ${label}`
              : label;
        const variant =
          focus.kind === 'what_if'
            ? 'warning'
            : focus.kind === 'canvas'
              ? 'secondary'
              : 'info';
        return !glossary && focus.kind !== 'canvas' && onSelectFocus ? (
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
    }),
    [
      compactToolGroup,
      modelRevision,
      renderAssistantMessageFooter,
      renderQuestionAction,
      replayDisabled,
      guided,
      canLocateMessage,
      onLocateMessage,

      focusByMessageId,
      glossaryMessages,
      blockedReplies,
      resolveFocusLabel,
      onSelectFocus,
    ],
  );

  const toolPresentation = useMemo(
    () => ({ engineeringLens, revision: modelRevision }),
    [engineeringLens, modelRevision],
  );
  return (
    <ToolPresentation.Provider value={toolPresentation}>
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
          <Thread components={components} />
        )}
      </div>
    </ToolPresentation.Provider>
  );
};
