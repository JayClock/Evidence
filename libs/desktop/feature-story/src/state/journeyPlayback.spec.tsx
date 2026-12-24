import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  resolveStoryTraces,
  parseModelSourceFiles,
} from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { storyFlow, storySnapshot } from '@evidence/desktop-testing/story';
import { useStoryPlayback } from './useStoryPlayback';
import { STORY_REFRESH_DELAY } from './storyQueries';
import { storyQueryTestProvider } from '../../test-support/storyQueryProvider';

afterEach(() => vi.useRealTimers());

it('follows local rule verdicts and cross-contract evidence through the projected stories without saving', async () => {
  vi.useFakeTimers();
  const files = import.meta.glob<string>(
    '../../../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model/**/*.json',
    { eager: true, query: '?raw', import: 'default' },
  );
  const document = parseModelSourceFiles(
    Object.entries(files).map(([path, content]) => ({
      path: path.split('/.evidence/model/')[1]!,
      content,
    })),
  ).document;
  const before = JSON.stringify(document);
  const flows = resolveStoryTraces(document);
  const api = installDesktopApi({ storySource: () => ({ document, flows }) });
  api.story.read = vi.fn(async ({ flowId }) => storySnapshot(flows, flowId));
  const hook = renderHook(
    () =>
      useStoryPlayback({
        api: api.story,
        handle: 'journey-test',
        document,
        flows,
        enabled: true,
        rootPath: '/test',
        revision: 0,
      }),
    { wrapper: storyQueryTestProvider() },
  );
  const load = async () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
    });
  await load();
  const advanceTo = async (id: string) => {
    for (let i = 0; i < 30 && hook.result.current.step?.entityId !== id; i++)
      await act(async () => hook.result.current.next());
    expect(hook.result.current.step?.entityId).toBe(id);
  };
  act(() =>
    hook.result.current.selectFlow('late-delivery-ctx-main-procurement'),
  );
  expect(hook.result.current.loading).toBe(true);
  await load();
  await advanceTo('51f1ebfe-e665-56b2-8099-f86eaa23bf53');
  expect(hook.result.current.journeyPreview).toMatchObject({
    flowKind: 'escalation',
    triggeredRuleIds: ['rule-breach-detection-overdue'],
  });
  act(() =>
    hook.result.current.selectFlow('defect-escalation-ctx-main-procurement'),
  );
  expect(hook.result.current.journeyPreview).toBeNull();
  await load();
  await advanceTo('58e3b3d7-1505-556a-b5f1-fd1b86e5d899');
  expect(hook.result.current.journeyPreview).toMatchObject({
    flowKind: 'breach_compensation',
    triggeredRuleIds: ['rule-defect-escalation'],
  });
  act(() => hook.result.current.selectFlow('defect-escalation'));
  await load();
  await advanceTo('32b3582c-a7d1-550b-9161-da2a03f4647a');
  expect(hook.result.current.scene?.activity.workObject.entityId).toBe(
    '32b3582c-a7d1-550b-9161-da2a03f4647a',
  );
  expect(hook.result.current.journeyPreview?.flowKind).toBe('primary');
  act(() => hook.result.current.selectFlow('escrow-release'));
  await load();
  await advanceTo('771bdaaa-13ed-5bf4-bad4-5e4f05a713db');
  expect(hook.result.current.journeyPreview?.flowKind).toBe('primary');
  expect(hook.result.current.journeyPreview?.triggeredRuleIds).toEqual([]);
  expect(JSON.stringify(document)).toBe(before);
  expect(api.calls.persistence).toEqual([]);
});

it('keeps the second signing call across journey edits and clears its branch selection on reopen', async () => {
  vi.useFakeTimers();
  const document = createDesktopFixture();
  const story = storyFlow();
  const signing = story.steps[0]!;
  const first = {
    ...signing,
    origin: 'delegated' as const,
    ref: `journey/@first/${signing.ref}`,
  };
  const second = {
    ...first,
    ref: `journey/@second/${signing.ref}`,
    sequence: 2,
  };
  let journey = {
    ...storyFlow('journey'),
    journey: true as const,
    steps: [first, second],
  };
  const api = installDesktopApi({
    storySource: () => ({ document, flows: [story, journey] }),
  });
  api.story.read = async ({ flowId }) =>
    storySnapshot([story, journey], flowId);
  const hook = renderHook(
    ({ handle, revision }) =>
      useStoryPlayback({
        api: api.story,
        handle,
        document,
        flows: [story, journey],
        enabled: true,
        rootPath: '/test',
        revision,
      }),
    {
      initialProps: { handle: 'first-open', revision: 0 },
      wrapper: storyQueryTestProvider(),
    },
  );
  const load = async () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
    });
  await load();
  act(() => hook.result.current.selectFlow(journey.flowId, second));
  await load();
  expect(hook.result.current.step?.ref).toBe(second.ref);
  const beforeEdit = hook.result.current;

  const primary = { ...first, ref: `journey/@primary/${signing.ref}` };
  journey = {
    ...journey,
    steps: [primary, first, second].map((step, index) => ({
      ...step,
      sequence: index + 1,
    })),
  };
  hook.rerender({ handle: 'first-open', revision: 1 });
  await load();
  act(() => beforeEdit.previous());
  expect(hook.result.current.step).toMatchObject({
    ref: second.ref,
    sequence: 3,
  });

  const beforeReopen = hook.result.current;
  hook.rerender({ handle: 'reopened', revision: 1 });
  await load();
  act(() => beforeReopen.selectFlow(journey.flowId, second));
  expect(hook.result.current.activeFlowId).toBe(story.flowId);
  expect(hook.result.current.step?.ref).toBe(signing.ref);
  act(() => hook.result.current.selectFlow(journey.flowId, second));
  await load();
  expect(hook.result.current.step).toMatchObject({
    ref: second.ref,
    sequence: 3,
  });
  expect(api.calls.persistence).toEqual([]);
});
