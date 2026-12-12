import { chooseOption } from '@evidence/desktop-testing/select';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { createDomainGraph, resolveStorySteps } from '@evidence/model-core';
import {
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence/canvas-interaction';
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
    ['primary', '主线', '#2563eb'],
    ['breach_branch', '违约', '#c2410c'],
  ] as const)('names and colors a %s flow', (kind, label, color) => {
    render(
      <FlowActiveBanner
        flow={{ ...flow, storyKind: kind }}
        activeStep={null}
        previewStep={null}
        onSelectStep={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByTitle(label)).toHaveStyle({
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

  it('keeps the pinned step while hovering, and navigates with buttons or unmodified arrow keys', () => {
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
        <div role="tree" aria-label="短故事列表" />
        <div role="separator" aria-label="调整业务流面板宽度" />
      </>,
    );
    expect(screen.getByText('2/3')).toBeVisible();
    expect(screen.queryByText(flow.orderedSteps[0]!.summary)).toBeNull();
    expect(screen.queryByText(flow.orderedSteps[1]!.summary)).toBeNull();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('tree'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowLeft' });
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
    const exit = screen.getByRole('button', { name: '返回单据' });
    expect(exit).toHaveTextContent(/^返回单据$/);
    expect(exit).toHaveAttribute('aria-keyshortcuts', 'Escape');
    fireEvent.click(exit);
    expect(onClear).toHaveBeenCalledTimes(2);
  });
});

it('offers history shortcuts, breadcrumbs and a searchable journey switcher', () => {
  const back = vi.fn();
  const forward = vi.fn();
  const crumb = vi.fn();
  const selectFlow = vi.fn();
  render(
    <FlowActiveBanner
      flow={{ ...flow, storyId: 'checkout' }}
      activeStep={2}
      previewStep={null}
      onSelectStep={vi.fn()}
      onClear={vi.fn()}
      playback={{
        canPlay: false,
        isPlaying: false,
        speed: 1,
        cameraMode: 'auto',
        activeActLabel: '幕 2 · sub2',
        onTogglePlaying: vi.fn(),
        onSpeedChange: vi.fn(),
        onSelectFork: vi.fn(),
        onCameraModeChange: vi.fn(),
        onPacingBonus: vi.fn(),
        navigation: {
          back,
          forward,
          selectFlow,
          breadcrumbs: [{ title: '询价', onSelect: crumb }],
          flows: [
            { flowId: 'payment', title: '付款', badge: 'fragment' },
            {
              flowId: 'checkout',
              title: '采购验收',
              journey: true,
              actCount: 2,
            },
          ],
        },
      }}
    />,
  );
  fireEvent.keyDown(window, { code: 'BracketLeft', altKey: true });
  fireEvent.keyDown(window, { code: 'BracketRight', altKey: true });
  fireEvent.click(screen.getByRole('button', { name: '询价' }));
  expect(back).toHaveBeenCalledOnce();
  expect(forward).toHaveBeenCalledOnce();
  expect(crumb).toHaveBeenCalledOnce();
  expect(screen.getByText('幕 2 · sub2').nextElementSibling).toHaveTextContent(
    '2/3',
  );
  fireEvent.click(screen.getByRole('button', { name: /^切换业务流/ }));
  const switcher = within(screen.getByRole('dialog', { name: '切换业务流' }));
  expect(
    switcher
      .getAllByRole('region')
      .map((group) => group.getAttribute('aria-label')),
  ).toEqual(['端到端旅程', '原子短故事']);
  expect(
    switcher.getByRole('button', { name: /采购验收.*2 幕/ }),
  ).toHaveAttribute('aria-current', 'true');
  expect(switcher.getByRole('button', { name: /付款.*片段/ })).toBeVisible();
  fireEvent.change(switcher.getByRole('searchbox'), {
    target: { value: 'missing' },
  });
  expect(switcher.getByRole('status')).toHaveTextContent('未找到匹配的业务流');
  fireEvent.change(screen.getByRole('searchbox', { name: '搜索业务流' }), {
    target: { value: 'checkout' },
  });
  expect(screen.queryByRole('button', { name: '付款' })).toBeNull();
  expect(switcher.queryByRole('region', { name: '原子短故事' })).toBeNull();
  fireEvent.click(switcher.getByRole('button', { name: /采购验收.*2 幕/ }));
  expect(selectFlow).toHaveBeenCalledWith('checkout');
});

it('coordinates simulation controls, local CEL results and parent return', () => {
  const parent = { flowId: 'main', title: '主流程', step: 2 };
  const playback = {
    isPlaying: false,
    canPlay: true,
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
    onSelectFork: vi.fn(),
    onCameraModeChange: vi.fn(),
    onPacingBonus: vi.fn(),
  };
  const props = {
    flow,
    activeStep: 2,
    previewStep: null,
    onSelectStep: vi.fn(),
    onClear: vi.fn(),
    playback,
  };
  const { rerender } = render(<FlowActiveBanner {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
  rerender(
    <FlowActiveBanner {...props} playback={{ ...playback, isPlaying: true }} />,
  );
  fireEvent.click(screen.getByRole('button', { name: '暂停播放' }));
  fireEvent.click(screen.getByRole('button', { name: '返回《主流程》' }));
  chooseOption(screen.getByLabelText('播放速度'), '5×');
  fireEvent.click(screen.getByRole('button', { name: '重新跟随' }));
  expect(playback.onTogglePlaying).toHaveBeenCalledTimes(2);
  expect(playback.onSelectFork).toHaveBeenCalledWith(parent);
  expect(playback.onSpeedChange).toHaveBeenCalledWith(5);
  expect(playback.onCameraModeChange).toHaveBeenCalledWith('auto');
  expect(screen.getByRole('group', { name: '当前规则推演' })).toHaveTextContent(
    '规则推演',
  );
  expect(screen.getByText(/⚠ 交付逾期/)).toHaveAttribute('role', 'status');
  expect(screen.getByText('规则暂无法判定：交付数量')).toHaveAttribute(
    'role',
    'status',
  );
});
