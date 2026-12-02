import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import {
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import { FLOW_KIND_SHORT_LABELS } from '@evidence-poc/desktop-ui-kit';
import { FlowActiveBanner } from './FlowActiveBanner';

const document = createDesktopStoryFixture();
const story = document.stories[0]!;
const graph = createDomainGraph(document);
const flow = computeFlowHighlight({
  graph,
  layout: computeFulfillmentLayout(graph),
  story,
  resolvedSteps: resolveStorySteps(document, story.id),
})!;

describe('FlowActiveBanner', () => {
  it.each([
    ['primary', '#2563eb'],
    ['breach_branch', '#c2410c'],
  ] as const)('names and colors a %s flow', (kind, color) => {
    render(
      <FlowActiveBanner
        flow={{ ...flow, storyKind: kind }}
        activeStep={null}
        previewStep={null}
        onSelectStep={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByTitle(FLOW_KIND_SHORT_LABELS[kind])).toHaveStyle({
      backgroundColor: color,
    });
    expect(screen.getByRole('group', { name: '当前业务流' })).toHaveTextContent(
      story.title,
    );
    expect(screen.getByText('3 步')).toBeVisible();
    const previous = screen.getByRole('button', { name: '上一步' });
    expect(previous).toBeDisabled();
    expect(previous).toHaveTextContent('◀ 上一步');
  });

  it('previews an action while moving from the pinned step with buttons or unmodified arrow keys', () => {
    const onSelectStep = vi.fn(),
      onClear = vi.fn();
    const props = {
      flow,
      activeStep: 2,
      previewStep: 1,
      onSelectStep,
      onClear,
    };
    const { rerender } = render(
      <>
        <FlowActiveBanner {...props} />
        <input aria-label="备注" />
      </>,
    );
    expect(screen.getByText('1/3')).toBeVisible();
    expect(screen.getByText(/· 签署/)).toBeVisible();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowRight', metaKey: true });
    expect(onSelectStep).not.toHaveBeenCalled();
    const next = screen.getByRole('button', { name: '下一步' });
    expect(next).toHaveTextContent('下一步 ▶');
    fireEvent.click(next);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onSelectStep.mock.calls).toEqual([[3], [1]]);
    rerender(<FlowActiveBanner {...props} activeStep={3} previewStep={null} />);
    expect(screen.getByRole('button', { name: '下一步' })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'Escape' });
    const exit = screen.getByRole('button', { name: '退出业务流高亮' });
    expect(exit).toHaveTextContent(/^退出$/);
    expect(exit).toHaveAttribute('aria-keyshortcuts', 'Escape');
    fireEvent.click(exit);
    expect(onClear).toHaveBeenCalledTimes(2);
  });
});

it('coordinates simulation controls, local CEL results, parent return and docked subtitles', () => {
  const parent = { flowId: 'main', title: '主流程', step: 2 };
  const playback = {
    isPlaying: false,
    canPlay: true,
    skipAi: false,
    cameraMode: 'manual' as const,
    speed: 1,
    parent,
    journeyPreview: {
      flowKind: 'breach_compensation' as const,
      triggeredRuleIds: ['late'],
      rules: [
        { id: 'late', label: '交付逾期' },
        { id: 'quantity', label: '交付数量', error: 'missing input' },
      ],
    },
    onTogglePlaying: vi.fn(),
    onSpeedChange: vi.fn(),
    onSkipAiChange: vi.fn(),
    onSelectFork: vi.fn(),
    onCameraModeChange: vi.fn(),
    onPacingBonus: vi.fn(),
    onExploreStep: vi.fn(),
  };
  const props = {
    flow,
    activeStep: 2,
    previewStep: null,
    onSelectStep: vi.fn(),
    onClear: vi.fn(),
    playback,
    dockedCallout: <p>当前步字幕</p>,
  };
  const { rerender } = render(<FlowActiveBanner {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
  rerender(
    <FlowActiveBanner {...props} playback={{ ...playback, isPlaying: true }} />,
  );
  fireEvent.click(screen.getByRole('button', { name: '暂停播放' }));
  fireEvent.click(screen.getByRole('button', { name: '返回《主流程》' }));
  chooseOption(screen.getByLabelText('播放速度'), '5×');
  fireEvent.click(screen.getByRole('switch', { name: '关闭 AI 旁白' }));
  fireEvent.click(screen.getByRole('button', { name: '重新跟随' }));
  expect(playback.onTogglePlaying).toHaveBeenCalledTimes(2);
  expect(playback.onSelectFork).toHaveBeenCalledWith(parent);
  expect(playback.onSpeedChange).toHaveBeenCalledWith(5);
  expect(playback.onSkipAiChange).toHaveBeenCalledWith(true);
  expect(playback.onCameraModeChange).toHaveBeenCalledWith('auto');
  expect(
    screen.getByTitle('根据本步样例事实自动推演业务规则'),
  ).toHaveTextContent('规则推演');
  expect(screen.getByText(/⚠ 交付逾期/)).toHaveAttribute('role', 'status');
  expect(screen.getByText('规则暂无法判定：交付数量')).toHaveAttribute(
    'role',
    'status',
  );
  expect(screen.getByText('当前步字幕')).toBeVisible();
});
