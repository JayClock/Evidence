import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import type {
  EvidenceStoryApi,
  StoryReadInput,
  StoryProjectResult,
} from '@evidence/desktop-contracts/story';
import type { DomainModelDocument } from '@evidence/schema';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence/desktop-testing/story';
import { executeOperator } from '@evidence/model-session';
import {
  resolveStoryTraces,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import {
  useStoryPlayback,
  type StoryPlaybackController,
} from './useStoryPlayback';
import {
  QueryClient,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import { StrictMode, type PropsWithChildren } from 'react';
import {
  STORY_REFRESH_DELAY,
  storyQueryScope,
  useStoryQueryScope,
} from './storyQueries';
import {
  deferredStoryRead,
  storyQueryTestProvider,
} from '../../test-support/storyQueryProvider';

const setup = (enabled = true, initialFlows?: readonly FlowScenarioTrace[]) => {
  vi.useFakeTimers();
  const flow = initialFlows?.[0] ?? storyFlow();
  let document = createDesktopFixture();
  let flows = initialFlows ?? [flow];
  const bodies = new Map<string, FlowScenarioTrace>();
  const api = installDesktopApi({
    storySource: () => ({ document, flows: [...bodies.values()] }),
  });
  const read = vi.fn<(input: StoryReadInput) => Promise<StoryProjectResult>>(
    async ({ flowId }) => storySnapshot(flows, flowId),
  );
  api.story.read = async (input) => {
    const result = await read(input);
    bodies.set(input.flowId, result.flow);
    return result;
  };
  const hook = renderHook<
    StoryPlaybackController,
    {
      document: DomainModelDocument;
      enabled: boolean;
      handle?: string;
      revision?: number;
      flows?: readonly FlowScenarioTrace[];
      flowId?: string;
      stepSequence?: number | null;
      onPositionChange?: (flowId: string, stepRef: string | null) => void;
    }
  >(
    (props) => {
      document = props.document;
      flows = props.flows ?? flows;
      return useStoryPlayback({
        api: api.story,
        handle: 'workspace-test',
        rootPath: '/models/test',
        ...props,
        flows,
        revision: props.revision ?? 0,
      });
    },
    { initialProps: { document, enabled }, wrapper: storyQueryTestProvider() },
  );
  const tick = async (ms = STORY_REFRESH_DELAY) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  return { api, flow, read, hook, tick };
};
afterEach(() => vi.useRealTimers());

describe('story playback', () => {
  it('negative control: navigation is immediate while rapid model edits stay debounced', async () => {
    const { hook, read, tick } = setup(true, [
      storyFlow(),
      storyFlow('alternative'),
    ]);
    await tick(0);
    expect(read).toHaveBeenCalledOnce();
    act(() => hook.result.current.selectFlow('alternative'));
    await tick(0);
    expect(read).toHaveBeenLastCalledWith(
      expect.objectContaining({ flowId: 'alternative' }),
    );
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      revision: 1,
    });
    await tick(STORY_REFRESH_DELAY - 1);
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      revision: 2,
    });
    await tick(STORY_REFRESH_DELAY - 1);
    expect(read).toHaveBeenCalledTimes(2);
    await tick(1);
    expect(read).toHaveBeenCalledTimes(3);
    expect(read).toHaveBeenLastCalledWith({
      rootPath: '/models/test',
      revision: 2,
      flowId: 'alternative',
    });
  });

  it('ends the edit delay when a controlled step changes during a revision edit', async () => {
    const { api, hook, read, flow, tick } = setup(false);
    const [first, second] = flow.steps;
    assert(first && second);
    const step = vi.spyOn(api.story, 'step');
    const props = {
      document: createDesktopFixture(),
      enabled: true,
      revision: 7,
      flowId: flow.flowId,
      stepSequence: 1,
    };
    hook.rerender(props);
    await tick();
    expect(read).toHaveBeenCalledOnce();
    expect(step).toHaveBeenCalledWith(
      expect.objectContaining({
        revision: 7,
        flowId: flow.flowId,
        stepRef: first.ref,
      }),
    );

    hook.rerender({ ...props, revision: 8 });
    await tick(50);
    expect(read).toHaveBeenCalledOnce();
    expect(step).toHaveBeenCalledOnce();

    hook.rerender({ ...props, revision: 8, stepSequence: 2 });
    await tick(0);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenLastCalledWith({
      rootPath: '/models/test',
      revision: 8,
      flowId: flow.flowId,
    });
    expect(step).toHaveBeenLastCalledWith(
      expect.objectContaining({
        revision: 8,
        flowId: flow.flowId,
        stepRef: second.ref,
      }),
    );
    await tick(STORY_REFRESH_DELAY);
    expect(read).toHaveBeenCalledTimes(2);
    expect(step).toHaveBeenCalledTimes(2);
  });

  it('starts at the first branch-owned evidence and rewinds there with inherited fixtures', async () => {
    const { hook, tick } = setup();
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
    hook.rerender({
      document,
      enabled: true,
      flows: resolveStoryTraces(document),
    });
    await tick();
    act(() => hook.result.current.selectFlow('alternative'));
    await tick();
    expect(hook.result.current.stepCount).toBe(2);
    expect(hook.result.current.step).toMatchObject({
      storyId: 'alternative',
      stepId: 'step-2',
      sequence: 2,
    });
    await act(async () => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(3);
    act(() => hook.result.current.previous());
    expect(hook.result.current.currentStepSequence).toBe(2);
  });
  it('shows the recorded and baseline narration from the loaded snapshot', async () => {
    const { hook, read, flow, tick } = setup();
    const narration = '买卖双方签订采购协议，并以此作为后续付款依据。';
    read.mockResolvedValue(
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
    await act(async () => hook.result.current.next());
    expect(hook.result.current.scene?.narrative).toMatchObject({
      prose: expect.any(String),
      status: 'baseline',
    });
    expect(hook.result.current.whatIfCapability?.status).toBe('eligible');
    expect(read).toHaveBeenCalledOnce();
  });

  it('loads only facts in the controlled overview and advances the external cursor after the camera settles', async () => {
    const { hook, read, tick, flow } = setup(false);
    const props = {
      document: createDesktopFixture(),
      enabled: true,
      flowId: flow.flowId,
      onPositionChange: vi.fn(),
    };
    hook.rerender({ ...props, stepSequence: null });
    await tick();
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({ flowId: flow.flowId }),
    );
    expect(hook.result.current.step).toBeUndefined();
    await act(async () => hook.result.current.jumpToStep(2));
    expect(props.onPositionChange).toHaveBeenCalledWith(
      flow.flowId,
      flow.steps[1]!.ref,
    );
    hook.rerender({ ...props, stepSequence: 2 });
    expect(hook.result.current.step?.sequence).toBe(2);
    expect(read).toHaveBeenCalledOnce();
    await act(async () => hook.result.current.next());
    expect(props.onPositionChange).toHaveBeenLastCalledWith(
      flow.flowId,
      flow.steps[2]!.ref,
    );
    hook.rerender({ ...props, stepSequence: 3 });
    expect(hook.result.current.canNext).toBe(false);
    hook.rerender({ ...props, stepSequence: null });
    expect(hook.result.current.journeyPreview).toBeNull();
  });

  it('drops old navigation when the editor revisits a step or reopens the same workspace path', async () => {
    const { hook, read, tick, flow } = setup(false);
    const onPositionChange = vi.fn();
    const props = {
      document: createDesktopFixture(),
      enabled: true,
      flowId: flow.flowId,
      stepSequence: 1,
      onPositionChange,
    };
    hook.rerender(props);
    await tick(0);
    const first = hook.result.current;
    act(() => first.next());
    expect(onPositionChange).toHaveBeenCalledExactlyOnceWith(
      flow.flowId,
      flow.steps[1]!.ref,
    );
    expect(hook.result.current.step?.ref).toBe(flow.steps[0]!.ref);
    onPositionChange.mockClear();

    hook.rerender({ ...props, stepSequence: 2 });
    act(() => first.next());
    hook.rerender(props);
    act(() => first.selectFlow(flow.flowId, flow.steps[2]));
    expect(onPositionChange).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledOnce();

    const beforeClose = hook.result.current;
    hook.rerender({ ...props, enabled: false });
    act(() => beforeClose.next());
    hook.rerender({ ...props, handle: 'reopened' });
    await tick(0);
    act(() => beforeClose.jumpToStep(3));
    expect(onPositionChange).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result.current.playbackScope).toBe(
      JSON.stringify(['reopened', '/models/test', 0]),
    );
    expect(hook.result.current.step?.ref).toBe(flow.steps[0]!.ref);

    const reopened = hook.result.current;
    act(() => reopened.next());
    expect(onPositionChange).toHaveBeenCalledExactlyOnceWith(
      flow.flowId,
      flow.steps[1]!.ref,
    );
    hook.unmount();
    act(() => reopened.next());
    expect(onPositionChange).toHaveBeenCalledTimes(1);
  });

  it('uses the injected transport without a desktop global', async () => {
    const { read, hook, tick } = setup();
    Reflect.deleteProperty(window, 'evidenceAPI');
    await tick();
    expect(read).toHaveBeenCalledOnce();
    expect(hook.result.current.ready).toBe(true);
    hook.unmount();
  });

  it('does no work outside walkthrough mode, debounces snapshots and guards step boundaries', async () => {
    const { hook, read, tick } = setup(false);
    await tick();
    expect(read).not.toHaveBeenCalled();
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    hook.rerender({ document: createDesktopFixture(), enabled: true });
    await tick();
    expect(read).toHaveBeenCalledOnce();
    expect(hook.result.current.currentStepSequence).toBe(1);
    expect(hook.result.current.canPrevious).toBe(false);
    act(() => hook.result.current.previous());
    await act(async () => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(2);
    await act(async () => hook.result.current.next());
    await act(async () => hook.result.current.next());
    expect(hook.result.current.currentStepSequence).toBe(3);
    expect(hook.result.current.canNext).toBe(false);
  });

  it('keeps playback unavailable for a request without a flow example', async () => {
    const { hook, read, tick } = setup(true, []);
    await tick();
    expect(read).not.toHaveBeenCalled();
    expect(
      hook.result.current.openAtEntityExample(
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      ),
    ).toBe(false);
    expect(hook.result.current).toMatchObject({
      ready: false,
      scenes: [],
      activeWhatIfFocus: null,
    });
  });

  it('keeps repeated work objects distinct and opens a fork at its first local scene', async () => {
    const flow = storyFlow();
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
    const { hook, tick } = setup(true, [parent, child]);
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

  it('reloads model edits and preserves the current example by its identity', async () => {
    const { hook, read, flow, tick } = setup();
    await tick();
    await act(async () => hook.result.current.next());
    const narration = '采购方按合同发出更新后的付款申请。';
    const request = { ...flow.steps[1]!, narration };
    read.mockResolvedValue(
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
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      revision: 1,
    });
    await tick();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result.current.step?.stepId).toBe(request.stepId);
    expect(hook.result.current.currentStepSequence).toBe(3);
    expect(hook.result.current.scene?.narrative.prose).toBe(narration);
  });

  it('ignores an obsolete projection even during the next debounce interval', async () => {
    const { hook, read, flow, tick } = setup();
    const resolve: ((value: StoryProjectResult) => void)[] = [];
    read.mockImplementation(() => new Promise((done) => resolve.push(done)));
    await tick();
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      revision: 1,
    });
    await act(async () =>
      resolve[0]!(storySnapshot([{ ...flow, flowTitle: '旧版本' }])),
    );
    expect(hook.result.current.projection).toBeUndefined();
    await tick();
    await act(async () =>
      resolve[1]!(storySnapshot([{ ...flow, flowTitle: '新版本' }])),
    );
    expect(hook.result.current.projection?.storyTitle).toBe('新版本');
  });

  it('ignores an obsolete step receipt and retries only the failed detail read', async () => {
    const { api, flow, hook, read, tick } = setup(false);
    const first = deferredStoryRead<never>();
    const describeStep = api.story.step;
    api.story.step = vi
      .fn(describeStep)
      .mockReturnValueOnce(first.promise)
      .mockRejectedValueOnce(new Error('步骤暂不可读'));
    const props = {
      document: createDesktopFixture(),
      enabled: true,
      flowId: flow.flowId,
    };
    hook.rerender({ ...props, stepSequence: 1 });
    await tick(0);
    hook.rerender({ ...props, stepSequence: 2 });
    await tick(0);
    expect(api.story.step).toHaveBeenCalledTimes(2);
    expect(api.story.step).toHaveBeenLastCalledWith({
      rootPath: '/models/test',
      revision: 0,
      flowId: flow.flowId,
      stepRef: flow.steps[1]!.ref,
    });
    await act(async () => first.reject(new Error('旧步骤')));
    expect(hook.result.current.stepError).toBe('步骤暂不可读');
    await tick();
    expect(api.story.step).toHaveBeenCalledTimes(2);
    await act(async () => hook.result.current.retry());
    expect(hook.result.current.stepDetailReady).toBe(true);
    expect(api.story.step).toHaveBeenCalledTimes(3);
    expect(read).toHaveBeenCalledOnce();
  });

  it('reports a body read error and retries only the selected story', async () => {
    const { hook, read, flow, tick } = setup();
    read.mockRejectedValueOnce(new Error('故事暂不可读'));
    await tick();
    expect(hook.result.current.error).toBe('故事暂不可读');
    act(() => hook.result.current.retry());
    await tick();
    expect(read).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenLastCalledWith(
      expect.objectContaining({ flowId: flow.flowId }),
    );
    expect(hook.result.current.scene?.stepId).toBe(flow.steps[0]?.stepId);
  });

  it('scopes story-only discussion to the current request without substituting a missing story', async () => {
    const { hook, flow, tick } = setup();
    hook.rerender({
      document: { ...createDesktopFixture(), rules: [] },
      enabled: true,
    });
    await tick();
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    await act(async () => hook.result.current.jumpToStep(2));
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    act(() => {
      hook.result.current.beginWhatIfDiscussion();
    });
    expect(hook.result.current.activeWhatIfFocus).toEqual({
      kind: 'what_if',
      flowId: flow.flowId,
      storyId: flow.steps[1]!.storyId,
      stepId: flow.steps[1]!.stepId,
      stepRef: flow.steps[1]!.ref,
      entityId: flow.steps[1]!.entityId,
    });
    await act(async () => hook.result.current.next());
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    hook.rerender({
      document: createDesktopFixture(),
      enabled: true,
      flowId: 'missing',
    });
    await tick();
    expect(hook.result.current.activeFlowId).toBe('missing');
    expect(hook.result.current.error).toBe('STORY_NOT_FOUND');
    expect(hook.result.current.projection).toBeUndefined();
  });

  it('offers agreed remedies on the request before selecting a trial', async () => {
    const { hook, tick } = setup();
    const { document } = executeOperator(createDesktopStoryFixture(), {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
            condition: '验收失败',
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: { name: 'Arbitration Referral', label: '仲裁移交单' },
            },
          },
        ],
      },
    });
    hook.rerender({ document, enabled: true });
    await tick();
    expect(hook.result.current.modeledOutcomes).toEqual([]);
    await act(async () => hook.result.current.jumpToStep(2));
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(hook.result.current.modeledOutcomes).toMatchObject([
      { condition: '验收失败', entity: { label: '仲裁移交单' } },
    ]);
  });

  it('freezes dependent scenes and updates the focused native breach as triggers change', async () => {
    const { hook, read, flow, tick } = setup();
    hook.rerender({
      document: { ...createDesktopFixture(), rules: [] },
      enabled: true,
    });
    read.mockResolvedValue(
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
    await act(async () => hook.result.current.next());
    const capability = hook.result.current.whatIfCapability;
    if (capability?.status !== 'eligible')
      throw new Error('Expected eligible request');
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    for (const trigger of capability.triggers) {
      await act(async () => hook.result.current.selectWhatIfTrigger(trigger));
      expect(hook.result.current).toMatchObject({
        currentStepSequence: 2,
        hasSandboxBreach: true,
        breachedStep: 2,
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
    await act(async () =>
      hook.result.current.selectWhatIfTrigger(capability.triggers.at(-1)!),
    );
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(hook.result.current.canNext).toBe(true);
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
  });

  it('interrupts only the selected prerequisite replay after a late confirmation', async () => {
    const { hook, read, flow, tick } = setup();
    const [agreement, request, receipt] = flow.steps;
    assert(agreement && request && receipt);
    read.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          source: 'authored',
          journey: true,
          steps: [
            agreement,
            ...['first', 'second'].flatMap((alias, index) => {
              const requestRef = `${alias}#${request.stepId}`;
              return [
                {
                  ...request,
                  ref: requestRef,
                  sequence: 2 + index * 2,
                  values: { expired_at: request.asOf },
                },
                {
                  ...receipt,
                  ref: `${alias}#${receipt.stepId}`,
                  sequence: 3 + index * 2,
                  basedOn: [requestRef],
                },
              ];
            }),
            {
              ...receipt,
              ref: 'production#finish',
              sequence: 6,
              basedOn: [`first#${receipt.stepId}`],
            },
          ],
        },
      ]),
    );
    await tick(0);
    await act(async () => hook.result.current.jumpToStep(2));
    const capability = hook.result.current.whatIfCapability;
    assert(capability?.status === 'eligible');
    const late = capability.triggers.find(
      ({ category }) => category === 'late_confirmation',
    );
    assert(late);
    await act(async () => hook.result.current.selectWhatIfTrigger(late));
    expect([...hook.result.current.blockedScenes.keys()]).toEqual([3, 6]);
    expect(hook.result.current.activeWhatIfFocus?.stepRef).toBe(
      `first#${request.stepId}`,
    );
    act(() => hook.result.current.jumpToStep(6));
    expect(hook.result.current.currentStepSequence).toBe(2);
    await act(async () => hook.result.current.jumpToStep(5));
    expect(hook.result.current.currentStepSequence).toBe(5);
  });

  it('uses the receipt relation and cancels an unfinished trial when toggled off', async () => {
    const { api, hook, flow, tick } = setup();
    await tick(0);
    await act(async () => hook.result.current.jumpToStep(3));
    expect(hook.result.current.whatIfRequests.map(({ ref }) => ref)).toEqual([
      flow.steps[1]!.ref,
    ]);
    await act(async () => hook.result.current.jumpToStep(2));
    const capability = hook.result.current.whatIfCapability;
    if (capability?.status !== 'eligible')
      throw Error('Missing request hypotheses');
    const trigger = capability.triggers[0]!;
    const simulate = api.story.simulate;
    let release!: () => void;
    api.story.simulate = vi.fn(async (input) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return simulate(input);
    });
    await act(async () => hook.result.current.selectWhatIfTrigger(trigger));
    expect(api.story.simulate).toHaveBeenCalledOnce();
    expect(hook.result.current.pendingWhatIfTrigger).toBe(trigger.id);
    await act(async () => hook.result.current.selectWhatIfTrigger(trigger));
    await act(async () => release());
    expect(hook.result.current.pendingWhatIfTrigger).toBeUndefined();
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(hook.result.current.blockedScenes.size).toBe(0);
  });

  it('shares in-flight reads between observers and drops close and disconnect results before a same-revision reopen', async () => {
    const flow = storyFlow();
    const document = createDesktopFixture();
    const pendingProjection = deferredStoryRead<StoryProjectResult>();
    const pendingStep = deferredStoryRead<never>();
    const rootPath = '/models/shared';
    const { story: api } = installDesktopApi({
      storySource: () => ({ document, flows: [flow] }),
    });
    api.read = vi
      .fn<EvidenceStoryApi['read']>()
      .mockReturnValueOnce(pendingProjection.promise)
      .mockResolvedValueOnce(storySnapshot([flow]))
      .mockResolvedValueOnce(
        storySnapshot([{ ...flow, flowTitle: '重开后的故事' }]),
      );
    const originalStep = api.step;
    api.step = vi.fn(originalStep).mockReturnValueOnce(pendingStep.promise);
    const client = new QueryClient();
    const Provider = storyQueryTestProvider(client);
    const revision = 7;
    const scope = (handle: string) =>
      storyQueryScope(handle, rootPath, revision);
    const Consumer = ({ handle, name }: { handle?: string; name: string }) => {
      const story = useStoryPlayback({
        api,
        handle,
        rootPath,
        revision,
        document,
        flows: [flow],
        enabled: true,
        flowId: flow.flowId,
        stepSequence: 1,
      });
      return (
        <output aria-label={name}>
          {story.error ?? story.projection?.storyTitle ?? '无结果'}
        </output>
      );
    };
    const Workspace = ({
      children,
      handle,
    }: PropsWithChildren<{ handle?: string }>) => {
      useStoryQueryScope(handle, rootPath, revision);
      return children;
    };
    const tree = (handle?: string, showSecond = false) => (
      <StrictMode>
        <Provider>
          <Workspace handle={handle}>
            <Consumer handle={handle} name="第一视图" />
            {showSecond && <Consumer handle={handle} name="第二视图" />}
          </Workspace>
        </Provider>
      </StrictMode>
    );
    const view = render(tree('first', true));
    await act(async () => undefined);
    expect(api.read).toHaveBeenCalledOnce();
    view.rerender(tree('first'));
    await act(async () => pendingProjection.resolve(storySnapshot([flow])));
    expect(screen.getByLabelText('第一视图')).toHaveTextContent(flow.flowTitle);
    expect(api.read).toHaveBeenCalledOnce();
    expect(api.step).toHaveBeenCalledOnce();

    view.rerender(tree());
    await act(async () => pendingStep.reject(new Error('断开后才返回')));
    expect(screen.getByLabelText('第一视图')).toHaveTextContent('无结果');
    expect(client.getQueriesData({ queryKey: scope('first') })).toEqual([]);
    view.rerender(tree('second', true));
    await act(async () => undefined);
    expect(screen.getByLabelText('第二视图')).toHaveTextContent(flow.flowTitle);
    expect(api.read).toHaveBeenCalledTimes(2);
    expect(api.step).toHaveBeenCalledTimes(2);
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      focusManager.setFocused(undefined);
    });
    expect(api.read).toHaveBeenCalledTimes(2);
    expect(api.step).toHaveBeenCalledTimes(2);

    view.rerender(
      <StrictMode>
        <Provider />
      </StrictMode>,
    );
    await act(async () => undefined);
    expect(client.getQueriesData({ queryKey: scope('second') })).toEqual([]);
    view.rerender(tree('third'));
    await act(async () => undefined);
    expect(screen.getByLabelText('第一视图')).toHaveTextContent('重开后的故事');
    expect(api.read).toHaveBeenCalledTimes(3);
    expect(api.step).toHaveBeenCalledTimes(3);
  });

  it('uses the new application instance after switching during a pending trial', async () => {
    const { api, hook, flow, read, tick } = setup();
    const first = {
      ...flow.steps[1]!,
      origin: 'delegated' as const,
      ref: `journey/@first/${flow.steps[1]!.ref}`,
    };
    const second = {
      ...first,
      ref: `journey/@second/${flow.steps[1]!.ref}`,
      sequence: 4,
    };
    read.mockResolvedValue(
      storySnapshot([
        {
          ...flow,
          journey: true,
          steps: [flow.steps[0]!, first, flow.steps[2]!, second],
        },
      ]),
    );
    await tick(0);
    await act(async () => hook.result.current.jumpToStep(first.sequence));
    const firstCapability = hook.result.current.whatIfCapability;
    if (firstCapability?.status !== 'eligible')
      throw Error('Missing hypotheses');
    const trigger = firstCapability.triggers[0]!;
    const firstPlayback = hook.result.current;
    let release!: () => void;
    const simulate = vi.fn<typeof api.story.simulate>(async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return { evaluation: { trigger, breached: true, ruleOutcomes: [] } };
    });
    api.story.simulate = simulate;
    await act(async () => hook.result.current.selectWhatIfTrigger(trigger));
    expect(hook.result.current.whatIfRequests.map(({ ref }) => ref)).toEqual([
      first.ref,
      second.ref,
    ]);

    const describeStep = api.story.step;
    let releaseDetail!: () => void;
    api.story.step = vi.fn(async (input) => {
      await new Promise<void>((resolve) => {
        releaseDetail = resolve;
      });
      return describeStep(input);
    });
    act(() => {
      hook.result.current.resetSceneTrial();
      hook.result.current.jumpToStep(second.sequence);
    });
    expect(hook.result.current.step?.ref).toBe(second.ref);
    expect(hook.result.current.whatIfCapability).toBeUndefined();
    await act(async () => hook.result.current.selectWhatIfTrigger(trigger));
    await act(async () => release());
    expect(hook.result.current.activeEvaluation).toBeUndefined();
    expect(simulate).toHaveBeenCalledOnce();
    await act(async () => releaseDetail());
    const secondCapability = hook.result.current.whatIfCapability;
    assert(secondCapability?.status === 'eligible');
    act(() => {
      expect(firstPlayback.beginWhatIfDiscussion()).toBeNull();
      firstPlayback.selectWhatIfTrigger(trigger);
      firstPlayback.jumpToStep(first.sequence);
    });
    expect(hook.result.current.step?.ref).toBe(second.ref);
    expect(simulate).toHaveBeenCalledOnce();
    const secondTrigger = secondCapability.triggers[0]!;
    await act(async () =>
      hook.result.current.selectWhatIfTrigger(secondTrigger),
    );
    act(() => firstPlayback.resetSceneTrial());
    expect(hook.result.current.pendingWhatIfTrigger).toBe(secondTrigger.id);
    expect(simulate).toHaveBeenLastCalledWith(
      expect.objectContaining({ stepRef: second.ref }),
    );
    await act(async () => release());
    expect(hook.result.current.activeEvaluation?.breached).toBe(true);
  });

  it('clears an open-ended interview when its snapshot is revised', async () => {
    const { hook, tick } = setup();
    const document = createDesktopFixture();
    document.rules = [];
    hook.rerender({ document, enabled: true });
    await tick();
    await act(async () => hook.result.current.jumpToStep(2));
    act(() => {
      hook.result.current.beginWhatIfDiscussion();
    });
    const focus = hook.result.current.activeWhatIfFocus;
    expect(focus?.kind).toBe('what_if');
    hook.rerender({
      document: structuredClone(document),
      enabled: true,
      revision: 1,
    });
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
    await tick();
    expect(hook.result.current.activeWhatIfFocus).toBeNull();
  });
});
