import {
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import {
  useStoryPlayback,
  type StoryPlaybackController,
} from '../../state/useStoryPlayback';
import { DomainStoryStage } from './DomainStoryStage';

function setup(overrides: Partial<StoryPlaybackController> = {}) {
  const document = createDesktopStoryFixture();
  const api = installDesktopApi();
  const graph = createDomainGraph(document);
  const { result } = renderHook(() =>
    useStoryPlayback({
      document,
      api: api.story,
      enabled: false,
      rootPath: '/test',
    }),
  );
  const flow = storyFlow();
  const { selected } = storySnapshot([flow]);
  if (!selected) throw new Error('Expected procurement story');
  const scenes = selected.projection.scenes;
  const playback = {
    ...result.current,
    ready: true,
    scenes,
    flows: [flow],
    activeFlowId: flow.flowId,
    currentStepSequence: 1,
    jumpToStep: vi.fn(),
    selectFlow: vi.fn(),
    retry: vi.fn(),
    ...overrides,
  };
  const onRevealEntity = vi.fn();
  const stage = (changes: Partial<StoryPlaybackController>) => (
    <DomainStoryStage
      playback={{ ...playback, ...changes }}
      graph={graph}
      onRevealEntity={onRevealEntity}
    />
  );
  const { rerender } = render(stage({}));
  return {
    playback,
    onRevealEntity,
    update: (changes: Partial<StoryPlaybackController>) =>
      rerender(stage(changes)),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DomainStoryStage', () => {
  it('shows contract roles and numbered actions, and reveals a document independently of selecting a step', () => {
    const { playback, onRevealEntity } = setup();
    const actors = within(
      screen.getByRole('group', { name: '商品采购（Procurement）' }),
    );
    expect(actors.getByText('采购方')).toBeVisible();
    expect(actors.getByText('供货方')).toBeVisible();
    expect(actors.getByText('采购方企业（Buyer Org）')).toBeVisible();
    const steps = within(screen.getByRole('list', { name: '领域故事步骤' }));
    expect(steps.getAllByRole('listitem')).toHaveLength(3);
    expect(steps.getByRole('button', { current: 'step' })).toHaveAccessibleName(
      /^第 1 步/,
    );
    const request = steps.getByRole('button', { name: /^第 2 步/ });
    fireEvent.click(request);
    expect(playback.jumpToStep).toHaveBeenCalledWith(2);
    fireEvent.click(
      steps.getByRole('button', { name: '定位结构画布 · 交付请求' }),
    );
    fireEvent.doubleClick(within(request).getByText('交付请求'));
    expect(onRevealEntity.mock.calls).toEqual([
      ['evidence.request'],
      ['evidence.request'],
    ]);
    expect(playback.jumpToStep).toHaveBeenCalledTimes(1);
  });

  it('distinguishes rejection, sandbox breach and blocked steps and follows a fork at its authored step', () => {
    const child = storyFlow('退款业务');
    const fork = { flow: child, step: child.steps[1] };
    const { playback, update } = setup({
      currentStepSequence: 2,
      breachedStep: 2,
      forksByStep: new Map([[2, [fork]]]),
    });
    const blocked = playback.scenes[2];
    update({
      blockedScenes: new Map([[3, blocked]]),
      scenes: playback.scenes.map((s) =>
        s === blocked
          ? { ...s, activity: { ...s.activity, rejectedExample: true } }
          : s,
      ),
    });
    expect(screen.getByText('触发违约')).toBeVisible();
    expect(screen.getByText('已冻结')).toBeVisible();
    expect(screen.getByText('预期拒绝')).toBeVisible();
    const step = screen.getByRole('button', { name: /^第 3 步/ });
    expect(step).toBeDisabled();
    fireEvent.click(step);
    fireEvent.click(screen.getByRole('button', { name: '分支 · 退款业务' }));
    expect(playback.jumpToStep).not.toHaveBeenCalled();
    expect(playback.selectFlow).toHaveBeenCalledWith(child.flowId, fork.step);
  });

  it('shows the new branch under the current step and links inherited stories back to their parent', () => {
    const model = createDesktopStoryFixture();
    const { playback, update } = setup({
      currentStepSequence: 2,
      promotedBranch: {
        entity: model.entities.find((e) => e.id === 'evidence.request')!,
      },
    });
    const rows = within(
      screen.getByRole('list', { name: '领域故事步骤' }),
    ).getAllByRole('listitem');
    expect(within(rows[1]).getByText(/新增分支 · 交付请求/)).toBeVisible();
    update({
      forkedFrom: {
        storyId: 'procurement',
        stepId: 'step-2',
        reason: '交付逾期',
      },
      scenes: playback.scenes.map((s) => ({
        ...s,
        inherited: s.stepIndex < 3,
      })),
      promotedBranch: undefined,
    });
    expect(screen.getAllByText('继承步')).toHaveLength(2);
    expect(screen.getByText('交付逾期')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '返回《采购履约流》' }));
    expect(playback.selectFlow).toHaveBeenCalledWith('procurement');
  });

  it('centres the active card and honours reduced motion as playback advances', () => {
    const media = vi.fn().mockReturnValue({ matches: false });
    vi.stubGlobal('matchMedia', media);
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    const { update } = setup();
    expect(scroll).toHaveBeenLastCalledWith({
      block: 'center',
      inline: 'center',
      behavior: 'smooth',
    });
    media.mockReturnValue({ matches: true });
    update({ currentStepSequence: 2 });
    expect(scroll.mock.contexts.at(-1)).toHaveAttribute(
      'data-work-object',
      'evidence.request',
    );
    expect(scroll).toHaveBeenLastCalledWith(
      expect.objectContaining({ block: 'center', behavior: 'auto' }),
    );
    expect(
      screen.getByRole('button', { current: 'step' }),
    ).toHaveAccessibleName(/^第 2 步/);
    expect(screen.getByText('当前接收方')).toBeInTheDocument();
  });

  it('replaces stale scenes while loading or failed and offers retry and empty guidance', () => {
    const { playback, update } = setup({ loading: true });
    expect(screen.getByRole('status')).toHaveTextContent('正在读取故事步骤');
    expect(screen.queryByRole('list', { name: '领域故事步骤' })).toBeNull();
    update({ loading: false, error: '无法读取故事快照' });
    expect(screen.getByRole('alert')).toHaveTextContent('无法读取故事快照');
    fireEvent.click(screen.getByRole('button', { name: '重试放映' }));
    expect(playback.retry).toHaveBeenCalledOnce();
    update({ loading: false, scenes: [] });
    expect(screen.getByText(/在场景工作台为故事添加业务步骤/)).toBeVisible();
  });
});
