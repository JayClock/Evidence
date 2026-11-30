import { act, renderHook, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createDomainGraph,
  resolveStoryTraces,
  parseModelSourceFiles,
} from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { storySnapshot } from '@evidence-poc/desktop-testing/story';
import { StoryPlayerBar } from '../components/story/StoryPlayerBar';
import { DomainStoryStage } from '../components/story/DomainStoryStage';
import { STORY_REFRESH_DELAY, useStoryPlayback } from './useStoryPlayback';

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
  const api = installDesktopApi();
  api.story.load = vi.fn(async ({ preferredFlowId }) =>
    storySnapshot(flows, preferredFlowId),
  );
  const hook = renderHook(() =>
    useStoryPlayback({
      api: api.story,
      document,
      enabled: true,
      rootPath: '/test',
      aiConfigured: false,
    }),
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
  act(() => hook.result.current.selectFlow('late-delivery'));
  expect(hook.result.current.loading).toBe(true);
  await load();
  await advanceTo('conf-equipment-delivery');
  const bar = render(<StoryPlayerBar playback={hook.result.current} />);
  expect(screen.getByLabelText('当前旅程分支')).toHaveTextContent('违约补偿');
  const overdueRule = document.rules.find(
    (rule) => rule.id === 'rule-breach-detection-overdue',
  )!;
  expect(
    screen.getByText(overdueRule.label, { exact: false }),
  ).toBeInTheDocument();
  act(() => hook.result.current.selectFlow('defect-escalation'));
  expect(hook.result.current.journeyPreview).toBeNull();
  await load();
  await advanceTo('req-escrow-freeze');
  const graph = createDomainGraph(document);
  const voucher = graph.getEntity('role-collateral-voucher')!;
  render(
    <DomainStoryStage
      playback={hook.result.current}
      graph={graph}
      onRevealEntity={vi.fn()}
    />,
  );
  expect(
    screen.getByRole('img', { name: new RegExp(voucher.label) }),
  ).toBeVisible();
  expect(screen.getByRole('button', { current: 'step' })).toHaveTextContent(
    hook.result.current.step!.entityLabel,
  );
  expect(hook.result.current.journeyPreview?.flowKind).toBe('escalation');
  act(() => hook.result.current.selectFlow('happy-path'));
  await load();
  await advanceTo('conf-escrow-release');
  bar.rerender(<StoryPlayerBar playback={hook.result.current} />);
  expect(screen.getByLabelText('当前旅程分支')).toHaveTextContent('正常履约');
  expect(hook.result.current.journeyPreview?.triggeredRuleIds).toEqual([]);
  expect(JSON.stringify(document)).toBe(before);
  expect(api.calls.persistence).toEqual([]);
});
