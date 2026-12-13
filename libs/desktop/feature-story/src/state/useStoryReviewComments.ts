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

export function useStoryReviewComments() {
  const [queue, setQueue] = useState<QueuedComment[]>([]);
  const nextId = useRef(0);
  const add = (flowId: string, comment: StoryReviewComment) => {
    const id = nextId.current++;
    setQueue((previous) => [...previous, { id, flowId, comment }]);
  };
  const remove = (id: number) =>
    setQueue((previous) => previous.filter((item) => item.id !== id));
  const submit = async (
    flowId: string,
    send: (focus: StoryReviewFocus) => Promise<boolean>,
  ) => {
    const batch = queue.filter((item) => item.flowId === flowId);
    if (
      !batch.length ||
      !(await send({ flowId, comments: batch.map(({ comment }) => comment) }))
    )
      return false;
    const submitted = new Set(batch.map(({ id }) => id));
    setQueue((previous) => previous.filter(({ id }) => !submitted.has(id)));
    return true;
  };
  return { queue, add, remove, submit };
}
