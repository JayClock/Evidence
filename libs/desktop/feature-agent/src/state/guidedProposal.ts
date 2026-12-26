import { isRecord } from '@evidence/schema';
import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import type { AgentConversation } from './useAgentConversation';

export interface GuidedProposal {
  messageId: string;
  changes: string[];
  impact: string;
}

const guidanceFence = '```evidence-guidance';

export function assistantText(content: ThreadMessageLike['content']) {
  if (typeof content === 'string') return content;
  let text = '';
  for (const part of content) {
    if (part?.type === 'text' && typeof part.text === 'string')
      text += part.text;
  }
  return text;
}

export function guidedVisibleLength(text: string, streaming: boolean) {
  let start = text.indexOf(guidanceFence);
  if (start >= 0) {
    while (text[start - 1] === '`') start--;
    return start;
  }
  const lastTick = text.lastIndexOf('`');
  if (lastTick < 0) return text.length;
  start = lastTick;
  while (text[start - 1] === '`') start--;
  const suffix = text.slice(start);
  // Bare backticks may be an ordinary closing fence in a finished response.
  return (streaming || lastTick < text.length - 1) &&
    guidanceFence.startsWith(suffix)
    ? start
    : text.length;
}

const terminalBlock =
  /^```evidence-guidance[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*(?:\r?\n\s*)?$/u;

function atFenceStart(
  content: ThreadMessageLike['content'],
  text: string,
  start: number,
) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  if (!text.slice(lineStart, start).trim()) return true;
  if (typeof content === 'string') return false;
  // Separate text parts render as separate Markdown blocks. The trailer may
  // begin a new part even when the preceding part has no trailing newline.
  let offset = 0;
  for (const part of content) {
    if (part?.type !== 'text' || typeof part.text !== 'string') continue;
    offset += part.text.length;
    if (offset > start) return false;
    if (offset === start) return true;
  }
  return false;
}

const boundedText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max && !!value.trim();

type ProposalHistory = Pick<
  AgentConversation,
  'messages' | 'running' | 'focusByMessageId'
>;

export function getGuidedProposal(
  agent: ProposalHistory,
  revision: number,
  composerScope?: string,
): GuidedProposal | undefined {
  if (agent.running) return undefined;
  const reply = agent.messages.at(-1);
  const prompt = agent.messages.at(-2);
  if (
    reply?.role !== 'assistant' ||
    !reply.id ||
    reply.status?.type !== 'complete' ||
    prompt?.role !== 'user' ||
    prompt.id !== `${reply.id}:user`
  )
    return undefined;
  const focus = agent.focusByMessageId.get(prompt.id);
  const meta = prompt.metadata?.custom;
  if (
    !focus ||
    focus.kind === 'what_if' ||
    (focus.guidedModeling !== 'discuss' &&
      focus.guidedModeling !== 'write' &&
      focus.guidedModeling !== 'handover') ||
    (typeof prompt.content === 'string' &&
      prompt.content.startsWith('确认并更新：')) ||
    meta?.revision !== revision ||
    meta.composerScope !== composerScope ||
    meta.notStarted
  )
    return undefined;

  const text = assistantText(reply.content);
  const start = text.indexOf(guidanceFence);
  if (start < 0 || !atFenceStart(reply.content, text, start)) return undefined;
  const block = terminalBlock.exec(text.slice(start));
  if (!block) return undefined;
  try {
    const value: unknown = JSON.parse(block[1]);
    if (!isRecord(value) || Object.keys(value).length !== 2) return undefined;
    const { changes, impact } = value;
    if (
      !Array.isArray(changes) ||
      changes.length < 1 ||
      changes.length > 8 ||
      !changes.every(
        (change) => boundedText(change, 300) && !/^影响范围：/mu.test(change),
      ) ||
      !boundedText(impact, 600)
    )
      return undefined;
    return { messageId: reply.id, changes, impact };
  } catch {
    return undefined;
  }
}

export function guidedConfirmationText({ changes, impact }: GuidedProposal) {
  return `确认并更新：\n${changes.join('\n')}\n影响范围：${impact}`;
}
