import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  Comparison,
  EvidenceStoryApi,
} from '@evidence/desktop-contracts/story';
import { storySnapshot } from '@evidence/desktop-testing/story';
import { alignStoryVariations } from '@evidence/model-core';
import { QueryClient } from '@tanstack/react-query';
import {
  useStoryComparisonRetention,
  useStoryComparisonState,
} from './useStoryComparison';
import {
  STORY_REFRESH_DELAY,
  storyQueryPolicy,
  storyQueryScope,
  useStoryQueryScope,
} from './storyQueries';
import {
  deferredStoryRead,
  storyQueryTestProvider,
} from '../../test-support/storyQueryProvider';

const flushReads = () => act(async () => undefined);
afterEach(() => vi.useRealTimers());

it('negative control: discards late variant and checkpoint responses after selection or revision changes', async () => {
  vi.useFakeTimers();
  const requests: Array<(result: Comparison) => void> = [];
  const compare = vi.fn<EvidenceStoryApi['compare']>(
    () => new Promise((resolve) => requests.push(resolve)),
  );
  const source = {
    handle: 'comparison-test',
    rootPath: '/workspace',
    revision: 3,
    flowId: 'flow',
    compare,
  };
  const { result, rerender } = renderHook(useStoryComparisonState, {
    wrapper: storyQueryTestProvider(),
    initialProps: {
      ...source,
      variantId: 'a',
      checkpointId: undefined as string | undefined,
    },
  });
  await flushReads();
  rerender({ ...source, variantId: 'b', checkpointId: undefined });
  await flushReads();
  const latest = { after: storySnapshot().selected?.projection };
  await act(async () => requests[1](latest));
  await act(async () => requests[0]({}));
  expect(result.current.data).toBe(latest);
  rerender({ ...source, variantId: 'b', checkpointId: 'turn' });
  expect(result.current.data).toBeUndefined();
  await flushReads();
  rerender({ ...source, variantId: 'b', checkpointId: 'other-turn' });
  await flushReads();
  rerender({
    ...source,
    revision: 4,
    variantId: 'b',
    checkpointId: 'other-turn',
  });
  await act(async () => {
    requests[2](latest);
    requests[3](latest);
    await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY - 1);
  });
  expect(result.current.data).toBeUndefined();
  expect(compare).toHaveBeenCalledTimes(4);
  await act(async () => vi.advanceTimersByTimeAsync(1));
  const current = { before: latest.after };
  await act(async () => requests[4](current));
  expect(result.current.data).toBe(current);
  expect(compare).toHaveBeenCalledTimes(5);
});

it.each(['close', 'disconnect', 'revision'] as const)(
  'negative control: a retained comparison cannot outlive workspace %s',
  async (transition) => {
    vi.useFakeTimers();
    const { promise, resolve } = deferredStoryRead<Comparison>();
    const previous = { before: storySnapshot().selected?.projection };
    const current = { after: storySnapshot().selected?.projection };
    const compare = vi
      .fn<EvidenceStoryApi['compare']>()
      .mockResolvedValueOnce(previous)
      .mockReturnValueOnce(promise)
      .mockResolvedValueOnce(current);
    const source = {
      handle: 'comparison-test' as string | undefined,
      rootPath: '/workspace',
      revision: 7,
      flowId: 'flow',
      variantId: 'other',
      compare,
    };
    const client = new QueryClient();
    const wrapper = storyQueryTestProvider(client);
    const scope = storyQueryScope(
      source.handle,
      source.rootPath,
      source.revision,
    );
    const key = [
      ...scope,
      'compare',
      source.flowId,
      source.variantId,
      undefined,
    ];
    const workspace = renderHook(
      ({ handle, revision, returning }) => {
        useStoryQueryScope(handle, source.rootPath, revision);
        useStoryComparisonRetention(
          handle,
          source.rootPath,
          revision,
          returning ? source.flowId : undefined,
          source.variantId,
        );
      },
      {
        wrapper,
        initialProps: {
          handle: source.handle,
          revision: source.revision,
          returning: false,
        },
      },
    );
    const view = renderHook(useStoryComparisonState, {
      wrapper,
      initialProps: source,
    });
    await flushReads();
    expect(view.result.current.data).toBe(previous);
    workspace.rerender({
      handle: source.handle,
      revision: source.revision,
      returning: true,
    });
    view.unmount();

    await act(async () =>
      vi.advanceTimersByTimeAsync(storyQueryPolicy.gcTime + 1),
    );
    expect(client.getQueryData(key)).toBe(previous);
    expect(compare).toHaveBeenCalledOnce();

    const returned = renderHook(useStoryComparisonState, {
      wrapper,
      initialProps: source,
    });
    expect(returned.result.current.data).toBe(previous);
    expect(compare).toHaveBeenCalledOnce();
    await act(async () => returned.result.current.retry());
    expect(compare).toHaveBeenCalledTimes(2);
    returned.unmount();

    const next = {
      ...source,
      revision: source.revision + Number(transition === 'revision'),
      handle: transition === 'revision' ? source.handle : 'comparison-reopen',
    };
    if (transition === 'close') workspace.unmount();
    else
      workspace.rerender({
        handle: transition === 'disconnect' ? undefined : next.handle,
        revision: next.revision,
        returning: false,
      });
    await flushReads();
    expect(client.getQueriesData({ queryKey: scope })).toEqual([]);

    const reopened = renderHook(useStoryComparisonState, {
      wrapper,
      initialProps: next,
    });
    await flushReads();
    expect(reopened.result.current.data).toBe(current);
    await act(async () => resolve(previous));
    expect(reopened.result.current.data).toBe(current);
    expect(client.getQueriesData({ queryKey: scope })).toEqual([]);
    expect(compare).toHaveBeenCalledTimes(3);
  },
);

it('exposes failure and retries the same selected comparison', async () => {
  const data = { before: storySnapshot().selected?.projection };
  const compare = vi
    .fn<EvidenceStoryApi['compare']>()
    .mockRejectedValueOnce(new Error('当前版本已变化'))
    .mockResolvedValueOnce(data);
  const { result } = renderHook(
    () =>
      useStoryComparisonState({
        handle: 'comparison-test',
        rootPath: '/workspace',
        revision: 3,
        flowId: 'flow',
        variantId: 'other',
        compare,
      }),
    { wrapper: storyQueryTestProvider() },
  );
  expect(result.current.loading).toBe(true);
  await act(async () => undefined);
  expect(result.current).toMatchObject({
    loading: false,
    error: '当前版本已变化',
  });
  expect(compare).toHaveBeenCalledOnce();
  await act(async () => {
    result.current.retry();
    result.current.retry();
  });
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
