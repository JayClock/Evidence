import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { deferredStoryRead } from '../../test-support/storyQueryProvider';
import type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/desktop-contracts/agentIpc';
import {
  useStoryReviewComments,
  type StoryReviewComments,
  type ValidateComments,
} from './useStoryReviewComments';

const target: StoryReviewComment = {
  storyId: 'first-story',
  stepId: 'first-step',
  stepSequence: 1,
  workObjectRef: '11111111-1111-4111-8111-111111111111',
  comment: '旧意见',
};
const validate: ValidateComments = (focus) => ({ focus, invalid: [] });

function stage(comments: StoryReviewComments, check = validate) {
  const { batch } = comments.prepare('first-story', check);
  if (!batch) throw Error('Expected a valid batch');
  act(() => expect(comments.stage(batch, 0, '修改意见草稿')).toBe(true));
  return batch;
}

it('M04 validates only the selected flow and blocks the whole draft if a target is stale', () => {
  const { result } = renderHook(() =>
    useStoryReviewComments('first-workspace'),
  );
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

it('M04 revalidates all targets at send and keeps valid and invalid opinions when a step disappears', async () => {
  const { result } = renderHook(() =>
    useStoryReviewComments('first-workspace'),
  );
  act(() => {
    result.current.add('first-story', target);
    result.current.add('first-story', { ...target, stepId: 'second-step' });
  });
  let stepExists = true;
  const batch = stage(result.current, (focus) =>
    stepExists
      ? validate(focus)
      : { focus: { ...focus, comments: [target] }, invalid: [1] },
  );
  stepExists = false;
  const send = vi.fn(async () => true);
  await act(async () =>
    expect(await result.current.submit(batch.id, 0, send)).toBe('stale'),
  );
  expect(send).not.toHaveBeenCalled();
  expect(result.current.draft).toBeUndefined();
  expect(
    result.current.forFlow('first-story').map(({ comment }) => comment.stepId),
  ).toEqual(['first-step', 'second-step']);
});

it('M05 sends once and settles only the original versions', async () => {
  const { result } = renderHook(() =>
    useStoryReviewComments('first-workspace'),
  );
  act(() => {
    result.current.add('first-story', target);
    result.current.add('first-story', { ...target, comment: '可提交意见' });
    result.current.add('second-story', {
      ...target,
      comment: '另一个故事的意见',
    });
  });
  const batch = stage(result.current);
  const response = deferredStoryRead<boolean>();
  const send = vi.fn(() => response.promise);
  expect(send).not.toHaveBeenCalled();
  let pending!: Promise<unknown>;
  act(() => {
    pending = result.current.submit(batch.id, 0, send);
    result.current.update(0, '编辑后的意见');
    result.current.update(0, target.comment);
    result.current.add('first-story', { ...target, comment: '新意见' });
  });
  expect(await result.current.submit(batch.id, 0, send)).toBe('failed');
  expect(send).toHaveBeenCalledTimes(1);
  await act(async () => {
    response.resolve(true);
    expect(await pending).toBe('committed');
  });
  expect(await result.current.submit(batch.id, 0, send)).toBe('failed');
  expect(
    result.current.forFlow('first-story').map(({ comment }) => comment.comment),
  ).toEqual(['旧意见', '新意见']);
  expect(result.current.forFlow('second-story')).toHaveLength(1);
});

it('M05 ignores a success received after a workspace change', async () => {
  const { result, rerender } = renderHook(
    ({ workspace }) => useStoryReviewComments(workspace),
    { initialProps: { workspace: 'original-workspace' } },
  );
  act(() => result.current.add('first-story', target));
  const previous = stage(result.current);
  const response = deferredStoryRead<boolean>();
  let pending!: Promise<unknown>;
  act(() => {
    pending = result.current.submit(previous.id, 0, () => response.promise);
  });
  rerender({ workspace: 'reopened-workspace' });
  act(() =>
    result.current.add('first-story', {
      ...target,
      comment: '重新打开后的新意见',
    }),
  );
  const next = stage(result.current);
  await act(async () => {
    response.resolve(true);
    expect(await pending).toBe('failed');
  });
  expect(result.current.draft?.batch.id).toBe(next.id);
  expect(result.current.queue.map(({ comment }) => comment.comment)).toEqual([
    '旧意见',
    '重新打开后的新意见',
  ]);
  await act(async () =>
    expect(await result.current.submit(next.id, 0, async () => true)).toBe(
      'committed',
    ),
  );
  expect(result.current.queue).toEqual([]);
});
