import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
  Comparison,
  EvidenceStoryApi,
} from '@evidence/desktop-contracts/story';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence/desktop-testing/story';
import { alignStoryVariations } from '@evidence/model-core';
import {
  useStoryComparison,
  useStoryComparisonState,
} from './useStoryComparison';

it('discards late variant and checkpoint responses after the selection or revision changes', async () => {
  const document = createDesktopStoryFixture();
  const requests: Array<(result: Comparison) => void> = [];
  const compare = vi.fn<EvidenceStoryApi['compare']>(
    () => new Promise((resolve) => requests.push(resolve)),
  );
  const source = {
    document,
    rootPath: '/workspace',
    revision: 3,
    flowId: 'flow',
    compare,
  };
  const { result, rerender } = renderHook(useStoryComparison, {
    initialProps: {
      ...source,
      variantId: 'a',
      checkpointId: undefined as string | undefined,
    },
  });
  rerender({ ...source, variantId: 'b', checkpointId: undefined });
  const latest = { after: storySnapshot().selected?.projection };
  await act(async () => requests[1](latest));
  await act(async () => requests[0]({}));
  expect(result.current).toBe(latest);
  rerender({ ...source, variantId: '', checkpointId: 'turn' });
  expect(result.current).toBeUndefined();
  rerender({ ...source, revision: 4, variantId: '', checkpointId: 'turn' });
  await act(async () => requests[2](latest));
  expect(result.current).toBeUndefined();
  const current = { before: latest.after };
  await act(async () => requests[3](current));
  expect(result.current).toBe(current);
  expect(compare).toHaveBeenCalledTimes(4);
});

it('exposes failure and retries the same selected comparison', async () => {
  const document = createDesktopStoryFixture();
  const data = { before: storySnapshot().selected?.projection };
  const compare = vi
    .fn<EvidenceStoryApi['compare']>()
    .mockRejectedValueOnce(new Error('当前版本已变化'))
    .mockResolvedValueOnce(data);
  const { result } = renderHook(() =>
    useStoryComparisonState({
      document,
      rootPath: '/workspace',
      revision: 3,
      flowId: 'flow',
      variantId: 'other',
      compare,
    }),
  );
  expect(result.current.loading).toBe(true);
  await act(async () => undefined);
  expect(result.current).toMatchObject({
    loading: false,
    error: '当前版本已变化',
  });
  act(() => result.current.retry());
  expect(result.current).toMatchObject({
    loading: true,
    error: undefined,
    data: undefined,
  });
  await act(async () => undefined);
  expect(result.current.data).toBe(data);
  expect(compare.mock.calls[1]).toEqual(compare.mock.calls[0]);
});

it('never pairs repeated or same-label steps by position', () => {
  const projection = storySnapshot().selected!.projection;
  const [scene] = projection.scenes;
  const left = {
    ...projection,
    scenes: [
      scene,
      { ...scene, stepIndex: 2, stepId: 'second', stepRef: 'base#second' },
    ],
  };
  const right = {
    ...projection,
    scenes: [
      {
        ...scene,
        storyId: 'variant',
        stepRef: 'variant#first',
      },
      {
        ...scene,
        storyId: 'variant',
        stepIndex: 2,
        stepId: 'different',
        stepRef: 'variant#different',
        activity: {
          ...scene.activity,
          workObject: {
            ...scene.activity.workObject,
            entityId: 'distinct-entity',
          },
        },
      },
    ],
  };
  const rows = alignStoryVariations(left, right);
  expect(rows).toHaveLength(4);
  expect(
    rows.every(
      ({ kind, base, variant }) =>
        kind === 'variation_fork' && !!base !== !!variant,
    ),
  ).toBe(true);
});
