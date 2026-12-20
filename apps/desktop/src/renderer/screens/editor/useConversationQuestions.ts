import { useMemo, useLayoutEffect, useRef } from 'react';
import {
  questionKey,
  type FollowUpQuestion,
  type AgentTurnFocus,
} from '@evidence/desktop-contracts/agentIpc';
import type { EditorModeling } from './useEditorModeling';
import { reviewScopeOf, type EditorReview } from './useEditorReview';
import type { useStoryConversation } from './useStoryConversation';

interface Capabilities {
  fields: boolean;
  rules: boolean;
  next: boolean;
  contract: boolean;
  engineering: boolean;
  review?: 'step' | 'assumption' | 'dispute';
  field?: boolean;
}

export function startingQuestions(c: Capabilities): string[] {
  if (c.review === 'assumption')
    return ['为什么需要确认？', '当前口径有哪些凭证依据？'];
  if (c.review === 'dispute')
    return ['争议双方的依据分别是什么？', '还缺哪些凭证？'];
  const questions: string[] = [];
  if (c.field) questions.push('这个字段来自哪里？');
  if (c.engineering && c.contract) questions.push('接口如何传递这张凭证？');
  if (c.rules)
    questions.push(
      c.field ? '哪些规则使用了这个字段？' : '这一步有哪些业务规则？',
    );
  if (c.fields && !c.field) questions.push('这些字段来自哪里？');
  if (c.next) questions.push('下一步由谁办理？');
  questions.push('这一步由谁办理，目的是什么？');
  return questions.slice(0, 3);
}

// Keep old turns readable, but let an updated receipt raise the same question again.
export function askedAtRevision(
  history: readonly { id?: string; content: unknown }[],
  focuses: ReadonlyMap<string, AgentTurnFocus>,
  revision: number,
) {
  return history.flatMap(({ id, content }) => {
    const focus = id && focuses.get(id);
    if (!focus || focus.kind !== 'canvas' || typeof content !== 'string')
      return [];
    const bound = focus.storyQuestion ?? focus.reviewDiscussion;
    return bound?.revision === revision ? [content] : [];
  });
}

export function availableQuestions(
  items: readonly FollowUpQuestion[],
  asked: readonly string[],
  c: Capabilities,
) {
  const seen = new Set(asked.map(questionKey));
  const questions: string[] = [];
  for (const { topic, question } of items) {
    if (
      (topic === 'contract' && !c.contract) ||
      (topic === 'next' && !c.next) ||
      (topic === 'rule' && !c.rules && !c.review) ||
      (topic === 'clarify' && !c.review) ||
      (topic === 'what_if' && !c.fields)
    )
      continue;
    const key = questionKey(question);
    if (key && !seen.has(key)) {
      seen.add(key);
      questions.push(question);
    }
  }
  return questions;
}

export function useConversationQuestions({
  agent,
  conversation,
  review,
  scope,
  revision,
  enabled,
  engineering,
  contract,
}: {
  agent: EditorModeling['agent'];
  conversation: ReturnType<typeof useStoryConversation>;
  review: EditorReview;
  scope?: string;
  revision: number;
  enabled: boolean;
  engineering: boolean;
  contract: boolean;
}) {
  const history = useMemo(
    () =>
      agent.messages.filter(
        (m) => m.role === 'user' && m.metadata?.custom?.composerScope === scope,
      ),
    [agent.messages, scope],
  );
  const latest = history.at(-1)?.id?.slice(0, -':user'.length);
  const target = review.subject?.target;
  const { hasFields: fields, hasRules: rules, hasNext: next } = conversation;
  const previousStoryTurnId =
    latest && !target && conversation.answerSource(latest) ? latest : undefined;
  const receipt = latest ? review.receipts.get(latest) : undefined;
  const verified =
    !!previousStoryTurnId ||
    (!!target &&
      !!receipt &&
      receipt.proposal.revision === revision &&
      reviewScopeOf(receipt.proposal) === scope &&
      (receipt.proposal.suggestion.kind === 'explain' ||
        receipt.proposal.suggestion.kind === 'clarify') &&
      !receipt.proposal.preview);
  const group = latest && verified ? agent.followUps.get(latest) : undefined;
  const visible =
    !!scope &&
    enabled &&
    conversation.resolved &&
    (!!target || !!conversation.question);
  const questions = useMemo(() => {
    if (!visible) return [];
    const caps: Capabilities = {
      fields,
      rules,
      next,
      engineering,
      contract,
      review: target?.kind,
      field: target?.kind === 'step' && !!target.fieldName,
    };
    const labels = !latest
      ? startingQuestions(caps)
      : group?.requestId === latest && group.revision === revision
        ? availableQuestions(
            group.items,
            askedAtRevision(history, agent.focusByMessageId, revision),
            caps,
          )
        : [];
    // Re-entry and new turns mint new ids, even for identical labels.
    return labels.map((question) => ({ id: crypto.randomUUID(), question }));
  }, [
    visible,
    fields,
    rules,
    next,
    engineering,
    contract,
    target,
    latest,
    group,
    revision,
    history,
    agent.focusByMessageId,
  ]);
  const current = useRef(questions);
  useLayoutEffect(() => {
    current.current = questions;
    return () => {
      current.current = [];
    };
  }, [questions]);
  return {
    questions,
    previousStoryTurnId,
    resolve: (id: string) =>
      current.current === questions
        ? questions.find((item) => item.id === id)
        : undefined,
  };
}
