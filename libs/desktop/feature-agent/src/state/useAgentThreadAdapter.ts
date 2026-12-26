import { useMemo } from 'react';
import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  MessageNotSentError,
  unsupportedHistoryPart,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import { assistantText, guidedVisibleLength } from './guidedProposal';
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
  readOnlyMode?: boolean;
  readOnlyQuestion?: {
    focus: { kind: 'entities'; nodeIds: readonly string[]; readOnly: true };
    enabled: boolean;
    send: (prompt: string) => Promise<boolean>;
  };
  retryLastTurn: (parentId: string | null) => Promise<void>;
}

const commandPrefix =
  /^(?:(?:请(?:帮我|你)?|帮我|能否|能不能|麻烦(?:你)?|直接|接着|然后|现在)\s*)*/u;
const writeCommand =
  /^(?:修改|修订|更新|编辑|调整|设置|写入|保存|提交|新增|创建|添加|补上|补充|删除|移除|重命名|改名|改(?:一下|成|为|掉)|(?:(?:please|can you|could you)\s+)*(?:edit|modify|change|update|set|save|apply|create|add|delete|remove|rename)\b)/iu;
const directedWrite =
  /^(?:把|将)[^?？]*?(?:改成|改为|改掉|设为|换成|删掉|写入|保存为)/u;
const asksAboutEffects =
  /(?:会(?:影响|导致|触发|产生|改变)|有(?:什么|哪些)(?:影响|风险|后果)|如何操作|怎么操作)[^?？]*[?？]$/u;

// Only flag explicit instructions. The runtime enforces read-only access even
// when the phrasing does not match one of these commands.
export function requestsModelChange(prompt: string) {
  return prompt
    .normalize('NFKC')
    .split(/[\n,。;!]/u)
    .some((clause) => {
      const command = clause.trim().replace(commandPrefix, '');
      return (
        !asksAboutEffects.test(command) &&
        (writeCommand.test(command) || directedWrite.test(command))
      );
    });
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
  guided = false,
): ThreadMessageLike {
  if (message.role !== 'assistant') return message;
  const { content } = message;
  let remaining = Infinity;
  if (controlled || guided) {
    const text = assistantText(content);
    remaining = controlled ? visibleLength(text) : text.length;
    if (guided) {
      const guidedEnd = guidedVisibleLength(
        text,
        message.status?.type === 'running',
      );
      if (guidedEnd < text.length)
        remaining = text
          .slice(0, Math.min(remaining, guidedEnd))
          .trimEnd().length;
    }
  }
  if (typeof content === 'string') {
    return {
      ...message,
      content: stripStorySuggestions(
        controlled || remaining < content.length
          ? content.slice(0, remaining).trimEnd()
          : content,
      ),
    };
  }
  const parts: (typeof content)[number][] = [];
  for (const part of content) {
    if (part?.type !== 'text' || typeof part.text !== 'string') {
      parts.push(part);
      continue;
    }
    if (guided && remaining === 0) continue;
    const visible = part.text.slice(0, remaining);
    remaining = Math.max(0, remaining - part.text.length);
    const text = stripStorySuggestions(visible);
    parts.push(text === part.text ? part : { ...part, text });
  }
  return { ...message, content: parts };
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
  readOnlyMode,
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
          focus?.kind !== 'what_if' && !!focus?.guidedModeling,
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
      suggestions: suggestions?.flatMap(({ id, question }) =>
        requestsModelChange(question)
          ? []
          : [{ title: question, prompt: question, label: id }],
      ),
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
        if (!prompt || modelActionsBlocked || unconfigured)
          throw new MessageNotSentError();
        if (
          readOnlyMode &&
          (activeFocus.kind === 'what_if' || requestsModelChange(prompt))
        )
          throw new MessageNotSentError('请切换到「修改模型」以发送这条草稿。');
        if (
          !(await dispatchIntent({
            focus: activeFocus,
            prompt,
            ...(readOnlyMode && { readOnly: true, sketch: false }),
          }))
        )
          throw new MessageNotSentError();
      },
      onCancel: agent.stop,
      onReload:
        unconfigured ||
        modelActionsBlocked ||
        sendReview ||
        readOnlyMode ||
        readOnlyQuestion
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
      readOnlyMode,
      readOnlyQuestion,
    ],
  );
}
