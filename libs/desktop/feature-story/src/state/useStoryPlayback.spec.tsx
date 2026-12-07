import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import type {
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
import {
  executeOperator,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import {
  STORY_REFRESH_DELAY,
  STORY_STEP_DURATION,
  useStoryPlayback,
  type StoryPlaybackController,
} from './useStoryPlayback';

const setup = (enabled = true) => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const flow = storyFlow();
  const load = vi.fn<(input: StoryLoadInput) => Promise<StorySnapshot>>(
    async () => storySnapshot([flow]),
  );
  api.story.load = load;
  const hook = renderHook<
    StoryPlaybackController,
    {
      document: DomainModelDocument;
      enabled: boolean;
      flowId?: string;
      stepSequence?: number | null;
      onPositionChange?: (flowId: string, sequence: number) => void;
    }
  >(
    (props) =>
      useStoryPlayback({
        api: api.story,
        rootPath: '/models/test',
        ...props,
      }),
    { initialProps: { document: createDesktopFixture(), enabled } },
  );
  const tick = async (ms = STORY_REFRESH_DELAY) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  return { api, flow, load, hook, tick };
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
      primaryContextRef: parent.primaryContextRef,
      kind: 'breach_branch',
      forkedFrom: { storyId: parent.id, stepId: parent.steps[0]!.id },
      steps: parent.steps.slice(1).map((step) => ({ ...step, basedOn: [] })),
    });
    load.mockImplementation(async () =>
      storySnapshot(resolveStoryTraces(document), 'alternative'),
    );
    hook.rerender({ document, enabled: true });
    await tick();
    expect(hook.result.current.stepCount).toBe(2);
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
  it('shows the recorded and baseline narration from the loaded snapshot', async () => {
    const { hook, load, flow, tick } = setup();
    const narration = '买卖双方签订采购协议，并以此作为后续付款依据。';
    load.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          steps: [{ ...flow.steps[0]!, narration }, ...flow.steps.slice(1)],
        },
      ]),
    );
    await tick();
    expect(hook.result.current.scene?.narrative).toMatchObject({
      prose: narration,
      status: 'recorded',
    });
    act(() => hook.result.current.next());
    expect(hook.result.current.scene?.narrative).toMatchObject({
      prose: expect.any(String),
      status: 'baseline',
    });
    expect(hook.result.current.whatIfCapability?.status).toBe('eligible');
    expect(load).toHaveBeenCalledOnce();
  });

  it('loads only facts in the controlled overview and advances the external cursor after the camera settles', async () => {
    const { hook, load, tick, flow } = setup(false);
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
    act(() => hook.result.current.jumpToStep(2));
    expect(props.onPositionChange).toHaveBeenCalledWith(flow.flowId, 2);
    hook.rerender({ ...props, stepSequence: 2 });
    expect(hook.result.current.step?.sequence).toBe(2);
    expect(load).toHaveBeenCalledOnce();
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
      ref: `${flow.flowId}#second-request`,
      sequence: 4,
    };
    const parent = { ...flow, steps: [...flow.steps, repeated] };
    const forkedFrom = { storyId: parent.flowId, stepId: repeated.stepId };
    const local = { ...storyFlow('remedy').steps[0], sequence: 5 };
    const child = {
      ...storyFlow('remedy'),
      forkedFrom,
      steps: [
        ...parent.steps.map((s) => ({ ...s, origin: 'fork_prefix' as const })),
        local,
      ],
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
    expect(hook.result.current.stepCount).toBe(1);
    expect(hook.result.current.stepNumber).toBe(1);
    expect(hook.result.current.scene).toMatchObject({
      stepIndex: 5,
      stepId: local.stepId,
      origin: 'local',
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

  it('reloads model edits and preserves the current example by its identity', async () => {
    const { hook, load, flow, tick } = setup();
    await tick();
    act(() => hook.result.current.next());
    const narration = '采购方按合同发出更新后的付款申请。';
    const request = { ...flow.steps[1]!, narration };
    load.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          steps: [
            flow.steps[0]!,
            { ...flow.steps[0]!, stepId: 'inserted-step' },
            request,
            ...flow.steps.slice(2),
          ].map((step, index) => ({ ...step, sequence: index + 1 })),
        },
      ]),
    );
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    await tick();
    expect(load).toHaveBeenCalledTimes(2);
    expect(hook.result.current.step?.stepId).toBe(request.stepId);
    expect(hook.result.current.currentStepSequence).toBe(3);
    expect(hook.result.current.scene?.narrative.prose).toBe(narration);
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

  it('reports a model read error and can retry to an empty model', async () => {
    const { hook, load, tick } = setup();
    load.mockRejectedValueOnce(new Error('模型暂不可读'));
    await tick();
    expect(hook.result.current.error).toBe('模型暂不可读');
    load.mockResolvedValueOnce(storySnapshot([]));
    act(() => hook.result.current.retry());
    await tick();
    expect(hook.result.current.loading).toBe(false);
    expect(hook.result.current.step).toBeUndefined();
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
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    act(() => {
      hook.result.current.beginWhatIfDiscussion();
    });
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

  it('offers agreed remedies on the request before selecting a trial', async () => {
    const { hook, tick } = setup();
    const { document } = executeOperator(
      createDesktopStoryFixture(),
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          condition: '验收失败',
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: { name: 'Arbitration Referral', label: '仲裁移交单' },
          },
        },
      },
      { source: 'ui' },
    );
    hook.rerender({ document, enabled: true });
    await tick();
    expect(hook.result.current.modeledOutcomes).toEqual([]);
    act(() => hook.result.current.jumpToStep(2));
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(hook.result.current.modeledOutcomes).toMatchObject([
      { condition: '验收失败', entity: { label: '仲裁移交单' } },
    ]);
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
    act(() =>
      hook.result.current.selectWhatIfTrigger(capability.triggers.at(-1)!),
    );
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(hook.result.current.canNext).toBe(true);
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
  });

  it('clears an open-ended interview when its snapshot is revised', async () => {
    const { hook, tick } = setup();
    const document = createDesktopFixture();
    document.rules = [];
    hook.rerender({ document, enabled: true });
    await tick();
    act(() => hook.result.current.jumpToStep(2));
    act(() => {
      hook.result.current.beginWhatIfDiscussion();
    });
    const focus = hook.result.current.activeWhatIfFocus;
    expect(focus?.kind).toBe('what_if');
    hook.rerender({
      document: structuredClone(document),
      enabled: true,
    });
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    await tick();
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
  });
});
