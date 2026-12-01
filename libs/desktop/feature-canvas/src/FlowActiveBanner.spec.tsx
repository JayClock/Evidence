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
import { STORY_KIND_LABELS } from '@evidence-poc/evidence-schema';
import { FlowActiveBanner } from './FlowActiveBanner';

const document = createDesktopStoryFixture();
const story = document.stories[0]!;
const graph = createDomainGraph(document);
const flow = computeFlowHighlight({
  graph,
  layout: computeFulfillmentLayout(graph),
  story,
  resolvedSteps: resolveStorySteps(document, story.id),
});

describe('FlowActiveBanner', () => {
  it.each([
    ['primary', '#2563eb'],
    ['breach_branch', '#c2410c'],
    ['negative', '#dc2626'],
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
    expect(screen.getByTitle(STORY_KIND_LABELS[kind])).toHaveStyle({
      backgroundColor: color,
    });
    expect(screen.getByRole('group', { name: '当前业务流' })).toHaveTextContent(
      story.title,
    );
    expect(screen.getByText('3 步')).toBeVisible();
    expect(screen.getByRole('button', { name: '上一步' })).toBeDisabled();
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
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onSelectStep.mock.calls).toEqual([[3], [1]]);
    rerender(<FlowActiveBanner {...props} activeStep={3} previewStep={null} />);
    expect(screen.getByRole('button', { name: '下一步' })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: '退出业务流高亮' }));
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
      rules: [{ id: 'late', label: '交付逾期' }],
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
  fireEvent.click(screen.getByRole('switch', { name: '仅模型事实' }));
  fireEvent.click(screen.getByRole('button', { name: '重新跟随' }));
  expect(playback.onTogglePlaying).toHaveBeenCalledTimes(2);
  expect(playback.onSelectFork).toHaveBeenCalledWith(parent);
  expect(playback.onSpeedChange).toHaveBeenCalledWith(5);
  expect(playback.onSkipAiChange).toHaveBeenCalledWith(true);
  expect(playback.onCameraModeChange).toHaveBeenCalledWith('auto');
  expect(screen.getByLabelText('当前旅程分支')).toHaveTextContent('本地预演');
  expect(screen.getByRole('status')).toHaveTextContent('交付逾期');
  expect(screen.getByText('当前步字幕')).toBeVisible();
});
