import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StoryPlaybackController } from './useStoryPlayback';
import {
  STORY_REHEARSAL_INTERVAL,
  useStoryRehearsal,
} from './useStoryRehearsal';

const setup = () => {
  vi.useFakeTimers();
  const next = vi.fn();
  const first = vi.fn();
  const hook = renderHook(
    ({
      cursorVersion,
      stepNumber,
    }: {
      cursorVersion: number;
      stepNumber: number;
    }) =>
      useStoryRehearsal({
        playback: {
          activeFlowId: 'story',
          canNext: true,
          currentStepSequence: stepNumber,
          error: undefined,
          forksByStep: undefined,
          hasSandboxBreach: false,
          journeyPreview: null,
          loading: false,
          next,
          first,
          stale: false,
          stepCount: 3,
          stepDetailReady: true,
          stepNumber,
        } as unknown as StoryPlaybackController,
        engineering: false,
        unavailable: false,
        suspended: false,
        cursorVersion,
        reveal: vi.fn(),
      }),
    { initialProps: { cursorVersion: 0, stepNumber: 1 } },
  );
  return { first, hook, next };
};

afterEach(() => vi.useRealTimers());

describe('useStoryRehearsal', () => {
  it('keeps autoplay running after its own cursor change', async () => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL);
    });
    expect(next).toHaveBeenCalledOnce();

    hook.rerender({ cursorVersion: 1, stepNumber: 2 });
    expect(hook.result.current.playing).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL);
    });
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('stops before an external step or same-step cursor change can restart the timer', async () => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    hook.rerender({ cursorVersion: 1, stepNumber: 2 });
    expect(hook.result.current.playing).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL);
    });
    expect(next).not.toHaveBeenCalled();

    act(() => hook.result.current.start());
    hook.rerender({ cursorVersion: 2, stepNumber: 2 });
    expect(hook.result.current.playing).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL);
    });
    expect(next).not.toHaveBeenCalled();
  });
});
