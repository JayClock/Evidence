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
import { useStoryComparison } from './useStoryComparison';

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
