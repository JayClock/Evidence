import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { StoryReviewComment } from '@evidence/desktop-contracts/agentIpc';
import { useStoryReviewComments } from './useStoryReviewComments';

it('A3 preserves invalid, newly added and edited comments when a batch settles', async () => {
  const { result } = renderHook(() => useStoryReviewComments());
  const target: StoryReviewComment = {
    storyId: 'first-story',
    stepId: 'first-step',
    stepSequence: 1,
    workObjectRef: '11111111-1111-4111-8111-111111111111',
    comment: '旧意见',
  };
  act(() => {
    result.current.add('first-story', target);
    result.current.add('first-story', { ...target, comment: '可提交意见' });
    result.current.add('first-story', {
      ...target,
      stepId: 'deleted-step',
      comment: '已失效意见',
    });
  });
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((complete) => {
    resolve = complete;
  });
  const send = vi.fn(() => promise);
  const submitted = result.current.submit(
    result.current.queue,
    (focus) => ({
      focus: { ...focus, comments: focus.comments.slice(0, 2) },
      invalid: [2],
    }),
    send,
  );
  const failure = expect(submitted).rejects.toThrow('已失效意见');
  act(() => {
    result.current.update(0, '编辑后的意见');
    result.current.add('first-story', { ...target, comment: '新意见' });
  });
  await act(async () => {
    resolve(true);
    await failure;
  });
  expect(send).toHaveBeenCalledExactlyOnceWith({
    flowId: 'first-story',
    comments: [target, { ...target, comment: '可提交意见' }],
  });
  expect(result.current.queue.map(({ comment }) => comment.comment)).toEqual([
    '编辑后的意见',
    '已失效意见',
    '新意见',
  ]);
});
