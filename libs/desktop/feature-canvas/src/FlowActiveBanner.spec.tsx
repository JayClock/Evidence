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
    ['primary', '#059669'],
    ['breach_branch', '#dc2626'],
    ['negative', '#b91c1c'],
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
