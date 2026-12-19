import { useRef, useState } from 'react';
import type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/desktop-contracts/agentIpc';

export interface QueuedComment {
  id: number;
  flowId: string;
  comment: StoryReviewComment;
}

export type ValidateComments = (focus: StoryReviewFocus) => {
  focus?: StoryReviewFocus;
  invalid: number[];
};

export function useStoryReviewComments() {
  const [queue, setQueue] = useState<QueuedComment[]>([]);
  const nextId = useRef(0);
  const add = (flowId: string, comment: StoryReviewComment) => {
    const id = nextId.current++;
    setQueue((previous) => [...previous, { id, flowId, comment }]);
  };
  const remove = (id: number) =>
    setQueue((previous) => previous.filter((item) => item.id !== id));
  const update = (id: number, comment: string) =>
    setQueue((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, comment: { ...item.comment, comment } }
          : item,
      ),
    );
  const submit = async (
    batch: readonly QueuedComment[],
    validate: ValidateComments,
    send: (focus: StoryReviewFocus) => Promise<boolean>,
  ) => {
    const groups = new Map<string, QueuedComment[]>();
    for (const item of batch) {
      const group = groups.get(item.flowId) ?? [];
      group.push(item);
      groups.set(item.flowId, group);
    }
    const invalid: string[] = [];
    for (const [flowId, items] of groups) {
      const { focus, invalid: stale } = validate({
        flowId,
        comments: items.map(({ comment }) => comment),
      });
      invalid.push(...stale.map((index) => items[index].comment.comment));
      if (!focus) continue;
      if (!(await send(focus)))
        throw Error('本轮修订未完成，余下修改意见已保留。');
      const submitted = new Set(
        items.filter((_, index) => !stale.includes(index)),
      );
      // Remove only the exact versions that were sent. New and edited rows survive.
      setQueue((previous) => previous.filter((item) => !submitted.has(item)));
    }
    if (invalid.length)
      throw Error(`意见目标已变化，已保留 · ${invalid.join('、')}`);
  };
  return { queue, add, remove, update, submit };
}
