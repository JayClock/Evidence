import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import type {
  StoryEnrichStepInput,
  StoryEnrichStepResult,
  StoryInvalidatedEvent,
  StoryLoadInput,
  StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import {
  STORY_REFRESH_DELAY,
  STORY_STEP_DURATION,
  useStoryPlayback,
  type StoryPlaybackController,
} from './useStoryPlayback';

type Pending = {
  input: StoryEnrichStepInput;
  resolve: (result: StoryEnrichStepResult | null) => void;
  reject: (error: Error) => void;
};
const setup = (enabled = true) => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const flow = storyFlow();
  const load = vi.fn<(input: StoryLoadInput) => Promise<StorySnapshot>>(
    async () => storySnapshot([flow]),
  );
  const pending: Pending[] = [];
  const enrichStep = vi.fn(
    (input: StoryEnrichStepInput) =>
      new Promise<StoryEnrichStepResult | null>((resolve, reject) =>
        pending.push({ input, resolve, reject }),
      ),
  );
  const cancelStep = vi.fn(async () => undefined);
  const listeners = new Set<(event: StoryInvalidatedEvent) => void>();
  Object.assign(api.story, {
    load,
    enrichStep,
    cancelStep,
    onInvalidated: (listener: (event: StoryInvalidatedEvent) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
  const onInvalidated = vi.fn(async () => undefined);
  const invalidate = (rootPath = '/models/test', kind?: 'narration') =>
    act(() =>
      listeners.forEach((listener) =>
        listener({ rootPath, ...(kind ? { kind } : {}) }),
      ),
    );
  const hook = renderHook<
    StoryPlaybackController,
    {
      document: DomainModelDocument;
      enabled: boolean;
      aiConfigured?: boolean;
      flowId?: string;
      stepSequence?: number | null;
      onPositionChange?: (flowId: string, sequence: number) => void;
      refreshSavedSources?: boolean;
    }
  >(
    (props) =>
      useStoryPlayback({
        api: api.story,
        rootPath: '/models/test',
        onInvalidated,
        ...props,
      }),
    { initialProps: { document: createDesktopFixture(), enabled } },
  );
  const tick = async (ms = STORY_REFRESH_DELAY) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  const finish = async (index: number, prose: string) =>
    act(async () => {
      const item = pending[index]!;
      item.resolve({
        stepIndex: item.input.stepIndex,
        stepHash: item.input.stepHash,
        narrative: { headline: '智能回放', prose },
        cached: false,
      });
      await Promise.resolve();
    });
  return {
    api,
    flow,
    load,
    pending,
    enrichStep,
    cancelStep,
    listeners,
    hook,
    tick,
    finish,
    onInvalidated,
    invalidate,
  };
};
afterEach(() => vi.useRealTimers());

describe('story playback', () => {
  it('starts at the first branch-owned evidence and rewinds there with inherited fixtures', async () => {
    const { hook, load, tick } = setup();
    const document = createDesktopStoryFixture({ withFixture: true });
    const parent = document.stories[0]!;
    document.stories.push({
      type: 'story',
      id: 'alternative',
      title: '另一种交付',
      kind: 'breach_branch',
      forkedFrom: { storyId: parent.id, stepId: parent.steps[0]!.id },
      steps: parent.steps.slice(1).map((step) => ({ ...step, basedOn: [] })),
    });
    load.mockImplementation(async () =>
      storySnapshot(resolveStoryTraces(document), 'alternative'),
    );
    hook.rerender({ document, enabled: true });
    await tick();
    expect(hook.result.current.stepCount).toBe(3);
    expect(hook.result.current.step).toMatchObject({
      storyId: 'alternative',
      stepId: 'step-2',
      sequence: 2,
    });
    act(() => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(3);
    act(() => hook.result.current.togglePlaying());
    expect(hook.result.current.currentStepSequence).toBe(2);
  });
  it('renders deterministic facts immediately and requests only the current step in offline mode', async () => {
    const { hook, pending, enrichStep, tick } = setup();
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      aiConfigured: false,
    });
    await tick();
    expect(hook.result.current.ready).toBe(true);
    expect(
      pending.map(({ input }) => [input.stepIndex, input.cacheOnly]),
    ).toEqual([[1, true]]);
    await act(async () => pending[0]!.resolve(null));
    expect(hook.result.current.scene?.narrative.status).toBe('baseline');
    expect(enrichStep).toHaveBeenCalledOnce();
  });

  it('skips narration for authored requests and their authored successors', async () => {
    const { hook, load, flow, pending, tick } = setup();
    load.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          steps: flow.steps.map((step) => ({
            ...step,
            description: '人工确认的业务说明。',
          })),
        },
      ]),
    );
    await tick();
    expect(hook.result.current.scene?.narrative).toMatchObject({
      prose: '人工确认的业务说明。',
      status: 'authored',
    });
    expect(pending).toHaveLength(0);
    act(() => hook.result.current.next());
    expect(hook.result.current.scene?.narrative).toMatchObject({
      status: 'authored',
      prose: '人工确认的业务说明。',
    });
    expect(hook.result.current.whatIfCapability?.status).toBe('story_only');
    act(() => hook.result.current.next());
    expect(hook.result.current.scene?.narrative.status).toBe('authored');
    expect(hook.result.current.whatIfCapability?.status).toBe('not_applicable');
    expect(pending).toHaveLength(0);
  });

  it('loads only facts in the controlled overview and advances the external cursor after the camera settles', async () => {
    const { hook, api, load, tick, flow } = setup(false);
    const props = {
      document: createDesktopFixture(),
      enabled: true,
      flowId: flow.flowId,
      onPositionChange: vi.fn(),
    };
    hook.rerender({ ...props, stepSequence: null });
    await tick();
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({ preferredFlowId: flow.flowId }),
    );
    expect(hook.result.current.step).toBeUndefined();
    expect(api.story.enrichStep).not.toHaveBeenCalled();
    act(() => hook.result.current.jumpToStep(2));
    expect(props.onPositionChange).toHaveBeenCalledWith(flow.flowId, 2);
    hook.rerender({ ...props, stepSequence: 2 });
    expect(hook.result.current.step?.sequence).toBe(2);
    expect(load).toHaveBeenCalledOnce();
    expect(api.story.enrichStep).toHaveBeenCalledOnce();
    act(() => {
      hook.result.current.setSpeed(2);
      hook.result.current.setPacingBonusMs(400);
      hook.result.current.togglePlaying();
    });
    await tick(STORY_STEP_DURATION / 2);
    expect(props.onPositionChange).toHaveBeenCalledTimes(1);
    await tick(400);
    expect(props.onPositionChange).toHaveBeenLastCalledWith(flow.flowId, 3);
    hook.rerender({ ...props, stepSequence: 3 });
    expect(hook.result.current.isPlaying).toBe(false);
    hook.rerender({ ...props, stepSequence: null });
    expect(hook.result.current.journeyPreview).toBeNull();
  });

  it('prefetches exactly one next step with the confirmed current story as history', async () => {
    const { hook, pending, finish, tick, cancelStep } = setup();
    await tick();
    expect(pending.map(({ input }) => input.stepIndex)).toEqual([1]);
    expect(hook.result.current.scene?.narrative.status).toBe('enriching');
    await finish(0, '第一段业务故事');
    expect(pending.map(({ input }) => input.stepIndex)).toEqual([1, 2]);
    expect(pending[1]?.input.storyHistory).toEqual([
      { stepIndex: 1, headline: '智能回放', summary: '第一段业务故事' },
    ]);
    await finish(1, '第二段预取故事');
    act(() => hook.result.current.next());
    expect(hook.result.current.scene?.narrative).toMatchObject({
      prose: '第二段预取故事',
      status: 'ready',
    });
    expect(pending.map(({ input }) => input.stepIndex)).toEqual([1, 2, 3]);
    expect(cancelStep).not.toHaveBeenCalled();
  });

  it('reuses an in-flight prefetch rather than starting it again', async () => {
    const { hook, pending, finish, tick, cancelStep } = setup();
    await tick();
    await finish(0, '第一步');
    act(() => hook.result.current.next());
    expect(hook.result.current.scene?.narrative.status).toBe('enriching');
    expect(pending).toHaveLength(2);
    expect(cancelStep).not.toHaveBeenCalled();
    await finish(1, '预取中的第二步');
    expect(hook.result.current.scene?.narrative.prose).toBe('预取中的第二步');
  });

  it('clears narration on AI configuration changes without reloading the facts', async () => {
    const { hook, pending, tick, load, invalidate, cancelStep } = setup();
    await tick();
    invalidate('/models/test', 'narration');
    expect(load).toHaveBeenCalledOnce();
    expect(pending.map(({ input }) => input.stepIndex)).toEqual([1, 1]);
    expect(cancelStep).toHaveBeenCalledOnce();
    expect(hook.result.current.ready).toBe(true);
  });

  it('cancels narration for the previous step when playback advances', async () => {
    const { hook, pending, cancelStep, tick } = setup();
    await tick();
    act(() => hook.result.current.togglePlaying());
    await tick(STORY_STEP_DURATION);
    expect(hook.result.current.step?.sequence).toBe(2);
    expect(cancelStep).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: pending[0]!.input.requestId }),
    );
    expect(hook.result.current.scene?.narrative.status).toBe('enriching');
  });

  it('keeps facts on a failed step and retries only that step', async () => {
    const { hook, pending, cancelStep, tick } = setup();
    await tick();
    await act(async () => pending[0]!.reject(new Error('步骤超时')));
    expect(hook.result.current.narration.incomplete).toBe(true);
    act(() => hook.result.current.narration.retry());
    expect(pending).toHaveLength(2);
    expect(pending[1]!.input.stepIndex).toBe(1);
    expect(pending[1]!.input.requestId).not.toBe(pending[0]!.input.requestId);
    hook.unmount();
    expect(cancelStep).toHaveBeenCalled();
  });

  it('invalidates a prefetched draft when the previous explanation changes', async () => {
    const { hook, pending, finish, tick, load, flow, cancelStep } = setup();
    await tick();
    await finish(0, '旧解释');
    expect(pending[1]!.input.stepIndex).toBe(2);
    const revised = {
      ...flow,
      steps: [
        { ...flow.steps[0]!, description: '新的人工解释。' },
        ...flow.steps.slice(1),
      ],
    };
    load.mockResolvedValue(storySnapshot([revised]));
    act(() =>
      hook.rerender({ document: createDesktopFixture(), enabled: true }),
    );
    await tick();
    expect(cancelStep).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: pending[1]!.input.requestId }),
    );
    expect(pending[2]?.input).toMatchObject({
      stepIndex: 2,
      stepHash: pending[1]!.input.stepHash,
      storyHistory: [{ stepIndex: 1, summary: '新的人工解释。' }],
    });
    await finish(1, '过期预取');
    act(() => hook.result.current.next());
    expect(pending).toHaveLength(3);
    expect(hook.result.current.scene?.narrative.status).toBe('enriching');
    await finish(2, '使用新的人工解释。');
    expect(hook.result.current.scene?.narrative.prose).toBe(
      '使用新的人工解释。',
    );
  });

  it('uses the injected transport without a desktop global', async () => {
    const { load, hook, tick } = setup();
    Reflect.deleteProperty(window, 'evidenceAPI');
    await tick();
    expect(load).toHaveBeenCalledOnce();
    expect(hook.result.current.ready).toBe(true);
    hook.unmount();
  });

  it('does no work outside walkthrough mode, debounces snapshots and guards step boundaries', async () => {
    const { hook, load, tick } = setup(false);
    await tick();
    expect(load).not.toHaveBeenCalled();
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    await tick();
    expect(load).toHaveBeenCalledOnce();
    expect(hook.result.current.currentStepSequence).toBe(1);
    expect(hook.result.current.canPrevious).toBe(false);
    act(() => hook.result.current.previous());
    act(() => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(2);
    act(() => hook.result.current.next());
    act(() => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(3);
    expect(hook.result.current.canNext).toBe(false);
  });

  it('keeps playback unavailable for a request without a flow example', async () => {
    const { hook, load, tick } = setup();
    load.mockResolvedValue(storySnapshot([]));
    await tick();
    expect(
      hook.result.current.openAtEntityExample(
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      ),
    ).toBe(false);
    expect(hook.result.current).toMatchObject({
      ready: false,
      canPlay: false,
      scenes: [],
      activeWhatIfFocus: null,
    });
  });

  it('keeps repeated work objects distinct and opens a fork at its first local scene', async () => {
    const { hook, flow, load, tick } = setup();
    const repeated = {
      ...flow.steps[1],
      stepId: 'second-request',
      sequence: 4,
    };
    const parent = { ...flow, steps: [...flow.steps, repeated] };
    const forkedFrom = { storyId: parent.flowId, stepId: repeated.stepId };
    const local = { ...storyFlow('remedy').steps[0], sequence: 5 };
    const child = {
      ...storyFlow('remedy'),
      forkedFrom,
      steps: [...parent.steps.map((s) => ({ ...s, inherited: true })), local],
    };
    load.mockImplementation(async ({ preferredFlowId }) =>
      storySnapshot([parent, child], preferredFlowId),
    );
    await tick();
    act(() => hook.result.current.jumpToStep(4));
    expect(hook.result.current.scene).toMatchObject({
      stepIndex: 4,
      stepId: repeated.stepId,
      activity: { workObject: { entityId: repeated.entityId } },
    });
    expect(hook.result.current.forksByStep?.has(2)).toBe(false);
    expect(hook.result.current.forksByStep?.get(4)).toEqual([
      { flow: child, step: local },
    ]);
    act(() => hook.result.current.selectFlow(child.flowId, local));
    await tick();
    expect(hook.result.current.forkedFrom).toEqual(forkedFrom);
    expect(
      hook.result.current.scenes.filter((scene) => scene.inherited),
    ).toHaveLength(4);
    expect(hook.result.current.scene).toMatchObject({
      stepIndex: 5,
      stepId: local.stepId,
      inherited: false,
    });
  });

  it('automatically advances, stops at the end and cleans up timers on exit', async () => {
    const { hook, tick } = setup();
    await tick();
    act(() => hook.result.current.togglePlaying());
    await tick(STORY_STEP_DURATION);
    expect(hook.result.current.currentStepSequence).toBe(2);
    await tick(STORY_STEP_DURATION);
    expect(hook.result.current.currentStepSequence).toBe(3);
    expect(hook.result.current.isPlaying).toBe(false);
    act(() => hook.result.current.togglePlaying());
    expect(hook.result.current.currentStepSequence).toBe(1);
    hook.rerender({ document: createDesktopFixture(), enabled: false });
    await tick(STORY_STEP_DURATION * 3);
    expect(hook.result.current.currentStepSequence).toBe(1);
    expect(hook.result.current.isPlaying).toBe(false);
  });

  it('refreshes a notice received before entering playback and retries failed source reads', async () => {
    const { hook, onInvalidated, load, tick } = setup(false);
    onInvalidated.mockRejectedValueOnce(new Error('磁盘模型暂不可读'));
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      refreshSavedSources: true,
    });
    await tick();
    expect(hook.result.current.error).toBe('磁盘模型暂不可读');
    expect(hook.result.current.loading).toBe(false);
    expect(load).not.toHaveBeenCalled();
    act(() => hook.result.current.retry());
    await tick();
    await tick();
    expect(onInvalidated).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledOnce();
    expect(hook.result.current.ready).toBe(true);
  });

  it('coalesces scoped invalidations, preserves the current example and unsubscribes', async () => {
    const { hook, load, flow, invalidate, onInvalidated, listeners, tick } =
      setup();
    await tick();
    act(() => hook.result.current.next());
    invalidate('/other');
    await tick();
    expect(load).toHaveBeenCalledOnce();
    invalidate();
    invalidate();
    invalidate();
    expect(hook.result.current.ready).toBe(false);
    await tick();
    expect(onInvalidated).toHaveBeenCalledOnce();
    // Insert a preceding step: sequence is presentation, example identity persists.
    load.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          steps: [flow.steps[0]!, ...flow.steps].map((step, index) => ({
            ...step,
            sequence: index + 1,
          })),
        },
      ]),
    );
    await tick();
    expect(load).toHaveBeenCalledTimes(2);
    expect(hook.result.current.step?.entityId).toBe(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    );
    expect(hook.result.current.currentStepSequence).toBe(3);
    hook.unmount();
    expect(listeners.size).toBe(0);
  });

  it('ignores an obsolete projection even during the next debounce interval', async () => {
    const { hook, load, tick } = setup();
    const resolve: ((value: StorySnapshot) => void)[] = [];
    load.mockImplementation(() => new Promise((done) => resolve.push(done)));
    await tick();
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    await act(async () => resolve[0]!(storySnapshot([storyFlow('旧版本')])));
    expect(hook.result.current.projection).toBeUndefined();
    await tick();
    await act(async () => resolve[1]!(storySnapshot([storyFlow('新版本')])));
    expect(hook.result.current.projection?.storyTitle).toBe('新版本');
  });

  it('keeps model read errors separate from narration and can retry to an empty model', async () => {
    const { hook, load, enrichStep, tick } = setup();
    load.mockRejectedValueOnce(new Error('模型暂不可读'));
    await tick();
    expect(hook.result.current.error).toBe('模型暂不可读');
    load.mockResolvedValueOnce(storySnapshot([]));
    act(() => hook.result.current.retry());
    await tick();
    expect(hook.result.current.loading).toBe(false);
    expect(hook.result.current.step).toBeUndefined();
    expect(enrichStep).not.toHaveBeenCalled();
  });

  it('scopes story-only discussion to the current request and resets a disappeared flow', async () => {
    const { hook, flow, load, tick } = setup();
    hook.rerender({
      document: { ...createDesktopFixture(), rules: [] },
      enabled: true,
    });
    await tick();
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    act(() => hook.result.current.jumpToStep(2));
    expect(hook.result.current.activeWhatIfFocus).toEqual({
      kind: 'what_if',
      flowId: flow.flowId,
      storyId: flow.steps[1]!.storyId,
      stepId: flow.steps[1]!.stepId,
      entityId: flow.steps[1]!.entityId,
    });
    act(() => hook.result.current.next());
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    const fallback = { ...flow, flowId: 'new-flow', flowTitle: '新业务流' };
    load.mockResolvedValue(storySnapshot([fallback]));
    act(() => hook.result.current.retry());
    await tick();
    expect(hook.result.current.activeFlowId).toBe('new-flow');
    expect(hook.result.current.currentStepSequence).toBe(1);
  });

  it('freezes dependent scenes and updates the focused native breach as triggers change', async () => {
    const { hook, load, flow, tick } = setup();
    hook.rerender({
      document: { ...createDesktopFixture(), rules: [] },
      enabled: true,
    });
    load.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          steps: flow.steps.map((step) =>
            step.sequence === 2
              ? { ...step, values: { expired_at: step.asOf } }
              : step,
          ),
        },
      ]),
    );
    await tick();
    act(() => hook.result.current.next());
    act(() => hook.result.current.togglePlaying());
    expect(hook.result.current.isPlaying).toBe(true);
    const capability = hook.result.current.whatIfCapability;
    if (capability?.status !== 'eligible')
      throw new Error('Expected eligible request');
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    for (const trigger of capability.triggers) {
      act(() => hook.result.current.selectWhatIfTrigger(trigger));
      expect(hook.result.current).toMatchObject({
        currentStepSequence: 2,
        hasSandboxBreach: true,
        breachedStep: 2,
        isPlaying: false,
        canNext: false,
        activeWhatIfFocus: {
          kind: 'what_if',
          flowId: flow.flowId,
          storyId: flow.steps[1]!.storyId,
          stepId: flow.steps[1]!.stepId,
          entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          triggerKind: trigger.category,
          triggerSummary: trigger.triggerSummary,
        },
      });
    }
    act(() => hook.result.current.jumpToStep(3));
    expect(hook.result.current.currentStepSequence).toBe(2);
    act(() => hook.result.current.resetSceneTrial());
    expect(hook.result.current.canNext).toBe(true);
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
  });

  it('clears the focus while refreshing a revised snapshot and keeps story-only focus available offline', async () => {
    const { hook, tick } = setup();
    const document = createDesktopFixture();
    document.rules = [];
    hook.rerender({ document, enabled: true });
    await tick();
    act(() => hook.result.current.jumpToStep(2));
    const focus = hook.result.current.activeWhatIfFocus;
    expect(focus?.kind).toBe('what_if');
    hook.rerender({
      document: structuredClone(document),
      enabled: true,
      aiConfigured: false,
    });
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    await tick();
    expect(hook.result.current.activeWhatIfFocus).toEqual(focus);
    expect(hook.result.current.activeWhatIfFocus).not.toBe(focus);
  });
});
