import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import {
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import type { DomainStoryAST } from '@evidence-poc/evidence-schema';
import { FlowDrawer } from './FlowDrawer';

describe('FlowDrawer', () => {
  it('nests branches at their resolved parent sequences and dispatches flow, preview and step selections', () => {
    const doc = createDesktopStoryFixture();
    const main = doc.stories[0]!;
    const branch: DomainStoryAST = {
      ...main,
      id: 'late',
      title: '逾期交货',
      kind: 'breach_branch',
      forkedFrom: { storyId: main.id, stepId: 'step-2' },
      steps: [{ ...main.steps[2]!, activity: '赔付' }],
    };
    const negative: DomainStoryAST = {
      ...branch,
      id: 'denied',
      title: '拒绝赔付',
      kind: 'negative',
      forkedFrom: { storyId: 'late', stepId: 'step-3' },
    };
    const separate: DomainStoryAST = {
      ...main,
      kind: 'negative',
      id: 'standalone',
      title: '独立拒绝',
    };
    doc.stories = [separate, negative, branch, main];
    const graph = createDomainGraph(doc);
    const flow = computeFlowHighlight({
      graph,
      layout: computeFulfillmentLayout(graph),
      story: branch,
      resolvedSteps: resolveStorySteps(doc, branch.id),
    });
    const onSelectFlow = vi.fn(),
      onSelectStep = vi.fn(),
      onPreviewStep = vi.fn();
    const props = {
      stories: doc.stories,
      flow: null,
      activeStep: null,
      onSelectFlow,
      onSelectStep,
      onPreviewStep,
    };
    const { rerender } = render(<FlowDrawer {...props} />);
    const root = screen.getByRole('complementary', { name: '业务流' });
    const buttons = within(root).getAllByRole('button');
    expect(buttons[0]).toHaveTextContent(main.title);
    expect(buttons.at(-1)).toHaveTextContent('独立拒绝');
    const branchButton = within(
      screen.getByRole('list', { name: `${main.title}的分支` }),
    ).getByRole('button', { name: /逾期交货.*自 #2 分叉/ });
    expect(
      within(screen.getByRole('list', { name: '逾期交货的分支' })).getByRole(
        'button',
        { name: /拒绝赔付.*自 #3 分叉/ },
      ),
    ).toBeVisible();
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenCalledWith('late');
    rerender(<FlowDrawer {...props} flow={flow} activeStep={3} />);
    const rows = within(
      screen.getByRole('list', { name: '逾期交货的步骤' }),
    ).getAllByRole('button');
    expect(rows).toHaveLength(3);
    expect(rows[2]).toHaveAttribute('aria-current', 'step');
    fireEvent.mouseEnter(rows[1]!);
    fireEvent.mouseLeave(rows[1]!);
    expect(onPreviewStep.mock.calls).toEqual([[2], [null]]);
    fireEvent.click(rows[2]!);
    expect(onSelectStep).toHaveBeenCalledWith(3);
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenLastCalledWith(null);
  });

  it('has an empty state for a project without stories', () => {
    render(
      <FlowDrawer
        stories={[]}
        flow={null}
        activeStep={null}
        onSelectFlow={vi.fn()}
        onSelectStep={vi.fn()}
        onPreviewStep={vi.fn()}
      />,
    );
    expect(screen.getByText('暂无业务流')).toBeVisible();
  });
});
