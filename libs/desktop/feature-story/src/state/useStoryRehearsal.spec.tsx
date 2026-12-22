import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storyFlow } from '@evidence/desktop-testing/story';
import {
  STORY_REHEARSAL_INTERVAL,
  useStoryRehearsal,
} from './useStoryRehearsal';

interface Frame {
  cursorVersion?: number;
  stepNumber?: number;
  stepRef?: string;
  playbackScope?: string;
  detailReady?: boolean;
  choice?: 'fork' | 'rule' | 'sandbox';
  engineering?: boolean;
  unavailable?: boolean;
  suspended?: boolean;
  interruption?: number;
  interactionInterruption?: number;
}

const flow = storyFlow();
const interval = STORY_REHEARSAL_INTERVAL;
const elapse = (duration = interval) => {
  act(() => vi.advanceTimersByTime(duration));
};

const setup = (initialProps: Frame = {}, strict = false) => {
  vi.useFakeTimers();
  const next = vi.fn();
  const first = vi.fn();
  const onStart = vi.fn();
  const reveal = vi.fn();
  const hook = renderHook(
    ({
      cursorVersion = 0,
      stepNumber = 1,
      stepRef,
      playbackScope = 'session-a',
      detailReady = true,
      choice,
      engineering = false,
      suspended = false,
      unavailable = false,
      interruption,
      interactionInterruption,
    }: Frame) => {
      const current = flow.steps[stepNumber - 1];
      const step = current && stepRef ? { ...current, ref: stepRef } : current;
      return useStoryRehearsal({
        playback: {
          flows: [flow],
          activeFlowId: flow.flowId,
          playbackScope,
          canNext: stepNumber < flow.steps.length,
          step,
          currentStepSequence: step?.sequence ?? 0,
          error: undefined,
          forksByStep:
            choice === 'fork' && step
              ? new Map([[step.sequence, [{ flow, step }]]])
              : undefined,
          hasSandboxBreach: choice === 'sandbox',
          journeyPreview:
            choice === 'rule'
              ? { flowKind: 'primary', triggeredRuleIds: ['rule'], rules: [] }
              : null,
          loading: false,
          next,
          first,
          stale: false,
          stepCount: flow.steps.length,
          stepDetailReady: detailReady,
          stepNumber,
        },
        engineering,
        unavailable,
        suspended,
        interruption,
        interactionInterruption,
        cursorVersion,
        onStart,
        reveal,
      });
    },
    { initialProps, wrapper: strict ? StrictMode : undefined },
  );
  return { hook, first, next, onStart, reveal };
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useStoryRehearsal', () => {
  it('waits for committed cursor changes and real detail before starting each dwell', () => {
    const { hook, next, onStart, reveal } = setup({ detailReady: false });

    act(() => hook.result.current.start());
    expect(hook.result.current.playing).toBe(true);
    elapse(interval * 2);
    expect(next).not.toHaveBeenCalled();

    hook.rerender({});
    elapse(interval - 1);
    act(() => hook.result.current.start());
    hook.rerender({});
    elapse(1);
    expect(next).toHaveBeenCalledOnce();
    expect(onStart).toHaveBeenCalledOnce();
    expect(reveal).toHaveBeenCalledOnce();

    hook.rerender({});
    elapse(interval * 2);
    expect(next).toHaveBeenCalledOnce();

    hook.rerender({ cursorVersion: 1, stepNumber: 2, detailReady: false });
    expect(hook.result.current.playing).toBe(true);
    elapse(interval * 2);
    expect(next).toHaveBeenCalledOnce();

    hook.rerender({ cursorVersion: 1, stepNumber: 2 });
    elapse(interval - 1);
    expect(next).toHaveBeenCalledOnce();
    elapse(1);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('requires a full new dwell when the current step loses its detail', () => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    elapse(interval - 1);
    hook.rerender({ detailReady: false });
    expect(vi.getTimerCount()).toBe(0);
    elapse(interval * 2);
    expect(next).not.toHaveBeenCalled();

    hook.rerender({});
    elapse(interval - 1);
    expect(next).not.toHaveBeenCalled();
    elapse(1);
    expect(next).toHaveBeenCalledOnce();
  });

  it.each<Frame>([
    { cursorVersion: 1, stepNumber: 2 },
    { cursorVersion: 1 },
    { stepRef: 'another-call-instance' },
    { playbackScope: 'session-b' },
    { engineering: true },
    { unavailable: true },
    { suspended: true },
    { interruption: 1 },
    { interactionInterruption: 1 },
  ])('cancels the dwell when the committed view changes to %j', (newFrame) => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    elapse(interval - 1);
    hook.rerender(newFrame);
    expect(hook.result.current.playing).toBe(false);

    hook.rerender({});
    elapse(interval * 2);
    expect(next).not.toHaveBeenCalled();
  });

  it.each<Frame>([
    { stepRef: 'another-call-instance' },
    { playbackScope: 'session-b' },
    { cursorVersion: 2 },
  ])('rejects a stale navigation acknowledgement with %j', (replacement) => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    elapse();
    expect(next).toHaveBeenCalledOnce();

    hook.rerender({ stepNumber: 2, cursorVersion: 1, ...replacement });
    expect(hook.result.current.playing).toBe(false);
    hook.rerender({ stepNumber: 2, cursorVersion: 1 });
    elapse(interval * 2);
    expect(next).toHaveBeenCalledOnce();
  });

  it.each(['fork', 'rule', 'sandbox'] as const)(
    'pauses at a %s choice without scheduling the following step',
    (choice) => {
      const { hook, next } = setup();

      act(() => hook.result.current.start());
      elapse();
      hook.rerender({ stepNumber: 2, cursorVersion: 1, detailReady: false });
      hook.rerender({ stepNumber: 2, cursorVersion: 1, choice });
      expect(hook.result.current.playing).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      hook.rerender({ stepNumber: 2, cursorVersion: 1 });
      elapse(interval * 2);
      expect(next).toHaveBeenCalledOnce();
    },
  );

  it('pauses at the end and issues one first-step navigation on explicit restart', () => {
    const { hook, first, next } = setup({ stepNumber: 2 });

    act(() => hook.result.current.start());
    elapse();
    hook.rerender({ stepNumber: 3, cursorVersion: 1 });
    expect(hook.result.current.playing).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      hook.result.current.start();
      hook.result.current.start();
    });
    expect(first).toHaveBeenCalledOnce();
    elapse(interval * 2);
    expect(next).toHaveBeenCalledOnce();

    hook.rerender({ stepNumber: 1, cursorVersion: 2 });
    elapse();
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('waits for a suspended panel to dismiss before requesting a restart', () => {
    const { hook, first, onStart } = setup({ stepNumber: 3, suspended: true });

    act(() => hook.result.current.start());
    expect(first).not.toHaveBeenCalled();
    expect(hook.result.current.playing).toBe(false);

    onStart.mockImplementation(() => hook.rerender({ stepNumber: 3 }));
    act(() => hook.result.current.start());
    expect(first).toHaveBeenCalledOnce();
    expect(hook.result.current.playing).toBe(true);
  });

  it('cancels a pending cursor arrival when paused and waits for fresh play', () => {
    const { hook, next } = setup();

    act(() => hook.result.current.start());
    elapse();
    act(() => {
      hook.result.current.stop();
      hook.result.current.stop();
    });
    hook.rerender({ stepNumber: 2, cursorVersion: 1 });
    expect(hook.result.current.playing).toBe(false);
    elapse(interval * 2);
    expect(next).toHaveBeenCalledOnce();

    act(() => hook.result.current.start());
    elapse();
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('releases its clock and listeners on blur and unmount in StrictMode', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const addDocument = vi.spyOn(document, 'addEventListener');
    const removeDocument = vi.spyOn(document, 'removeEventListener');
    const { hook, next } = setup({}, true);

    act(() => hook.result.current.start());
    expect(vi.getTimerCount()).toBe(1);
    const firstBlur = add.mock.calls.find(([event]) => event === 'blur')?.[1];
    act(() => window.dispatchEvent(new Event('blur')));
    expect(hook.result.current.playing).toBe(false);
    expect(remove).toHaveBeenCalledWith('blur', firstBlur);
    expect(vi.getTimerCount()).toBe(0);

    act(() => hook.result.current.start());
    expect(vi.getTimerCount()).toBe(1);
    hook.unmount();
    expect(vi.getTimerCount()).toBe(0);
    const blur = add.mock.calls.filter(([event]) => event === 'blur');
    expect(blur).toHaveLength(2);
    expect(remove).toHaveBeenCalledWith('blur', blur[1]![1]);
    for (const event of ['visibilitychange', 'focusin', 'click']) {
      const listeners = addDocument.mock.calls.filter(
        ([type]) => type === event,
      );
      expect(listeners).toHaveLength(2);
      for (const args of listeners)
        expect(removeDocument).toHaveBeenCalledWith(...args);
    }
    elapse(interval * 2);
    expect(next).not.toHaveBeenCalled();
  });
});
