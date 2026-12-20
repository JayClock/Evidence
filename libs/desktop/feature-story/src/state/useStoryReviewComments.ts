import { useRef, useState } from 'react';
import type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/desktop-contracts/agentIpc';

export interface QueuedComment {
  id: number;
  flowId: string;
  stepKey?: string;
  comment: StoryReviewComment;
}

export type ValidateComments = (
  focus: StoryReviewFocus,
  items?: readonly Pick<QueuedComment, 'stepKey'>[],
) => {
  focus?: StoryReviewFocus;
  invalid: number[];
};

export interface StoryCommentBatch {
  focus: StoryReviewFocus;
  items: readonly QueuedComment[];
}

export interface StoryCommentListPosition {
  commentId: number;
  offset: number;
}

export type StageStoryComments = (
  batch: StoryCommentBatch,
) =>
  | { accepted: true; onListExited?: () => void }
  | { accepted: false; reason: string };

export function useStoryReviewComments() {
  const [queue, setQueue] = useState<QueuedComment[]>([]);
  const nextId = useRef(0);
  const add = (
    flowId: string,
    comment: StoryReviewComment,
    stepKey?: string,
  ) => {
    const id = nextId.current++;
    setQueue((previous) => [...previous, { id, flowId, stepKey, comment }]);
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
  const forFlow = (flowId?: string | null) =>
    queue.filter((item) => item.flowId === flowId);

  const prepare = (
    flowId: string,
    validate: ValidateComments,
  ): { batch?: StoryCommentBatch; invalid: readonly QueuedComment[] } => {
    const items = forFlow(flowId);
    if (!items.length) return { invalid: [] };
    const { focus, invalid } = validate(
      { flowId, comments: items.map(({ comment }) => comment) },
      items,
    );
    const stale = items.filter((_, index) => invalid.includes(index));
    if (stale.length) return { invalid: stale };
    if (focus?.flowId !== flowId || focus.comments.length !== items.length)
      return { invalid: items };
    return { batch: { focus, items }, invalid: [] };
  };

  const settle = ({ items }: StoryCommentBatch) => {
    // Every edit creates a new object, even if the wording is restored later.
    const submitted = new Set(items);
    setQueue((previous) => previous.filter((item) => !submitted.has(item)));
  };

  return { queue, forFlow, add, remove, update, prepare, settle };
}
