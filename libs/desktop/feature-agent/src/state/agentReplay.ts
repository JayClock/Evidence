import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';

type ReplayHistory = {
  messages: readonly ThreadMessageLike[];
  focusByMessageId: ReadonlyMap<string, AgentTurnFocus>;
};

export function findAgentPrompt(
  messages: ReplayHistory['messages'],
  parentId: string | null,
) {
  return parentId === null
    ? messages.findLast((message) => message.role === 'user')
    : messages.find(
        (message) => message.id === parentId && message.role === 'user',
      );
}

export function agentReplayBlock(
  message: ThreadMessageLike,
  focus?: AgentTurnFocus,
) {
  if (
    message.metadata?.custom?.readOnlyContextId !== undefined ||
    (focus && 'readOnly' in focus && focus.readOnly === true)
  )
    return 'controlled';
  if (
    focus?.kind !== 'what_if' &&
    (focus?.guidedModeling === 'write' || focus?.guidedModeling === 'handover')
  )
    return 'controlled';
  if (focus?.kind !== 'canvas') return undefined;
  if (focus.reviewDiscussion || focus.reviewRequest || focus.reviewExecution)
    return 'controlled';
  if (focus.storyReviewFocus) return 'story-review';
  return undefined;
}

/** The reply ID normally points to its original user turn, never the active draft. */
export function blockedAgentReplies({
  messages,
  focusByMessageId,
}: ReplayHistory) {
  const blocked = new Set<string>();
  for (const message of messages) {
    const { id, role } = message;
    if (!id) continue;
    if (role === 'assistant' && agentReplayBlock(message)) blocked.add(id);
    if (
      role === 'user' &&
      id.endsWith(':user') &&
      (typeof message.content !== 'string' ||
        message.attachments?.length ||
        agentReplayBlock(message, focusByMessageId.get(id)))
    )
      blocked.add(id.slice(0, -':user'.length));
  }
  return blocked;
}
