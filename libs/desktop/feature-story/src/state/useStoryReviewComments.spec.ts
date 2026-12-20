import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { useStoryReviewComments } from './useStoryReviewComments';

const target: StoryReviewComment = {
  storyId: 'first-story',
  stepId: 'first-step',
  stepSequence: 1,
  workObjectRef: '11111111-1111-4111-8111-111111111111',
  comment: '旧意见',
};
const validate = (focus: StoryReviewFocus) => ({ focus, invalid: [] });

it('M04 validates only the selected flow and blocks the whole draft if a target is stale', () => {
  const { result } = renderHook(() => useStoryReviewComments());
  act(() => {
    result.current.add('first-story', target, 'first-story#first-step');
    result.current.add('first-story', {
      ...target,
      stepId: 'deleted-step',
      comment: '已失效意见',
    });
    result.current.add('second-story', {
      ...target,
      comment: '另一个故事的意见',
    });
  });
  const check = vi.fn((focus: StoryReviewFocus) => ({
    focus: { ...focus, comments: [target] },
    invalid: [1],
  }));
  const first = result.current.forFlow('first-story');
  expect(result.current.prepare('first-story', check)).toEqual({
    invalid: [first[1]],
  });
  expect(check).toHaveBeenCalledExactlyOnceWith(
    {
      flowId: 'first-story',
      comments: [target, expect.objectContaining({ stepId: 'deleted-step' })],
    },
    [expect.objectContaining({ stepKey: 'first-story#first-step' }), first[1]],
  );
  expect(result.current.queue).toHaveLength(3);
});

it('M05 settles only the original versions and ignores duplicate or late settlement', () => {
  const { result } = renderHook(() => useStoryReviewComments());
  act(() => {
    result.current.add('first-story', target);
    result.current.add('first-story', { ...target, comment: '可提交意见' });
    result.current.add('second-story', {
      ...target,
      comment: '另一个故事的意见',
    });
  });
  const { batch } = result.current.prepare('first-story', validate);
  expect(batch?.focus).toEqual({
    flowId: 'first-story',
    comments: [target, { ...target, comment: '可提交意见' }],
  });
  if (!batch) throw Error('Expected a valid batch');

  act(() => {
    result.current.update(0, '编辑后的意见');
    result.current.update(0, target.comment);
    result.current.add('first-story', { ...target, comment: '新意见' });
  });
  act(() => result.current.settle(batch));
  act(() => result.current.settle(batch));
  expect(
    result.current.forFlow('first-story').map(({ comment }) => comment.comment),
  ).toEqual(['旧意见', '新意见']);
  expect(result.current.forFlow('second-story')).toHaveLength(1);
});
