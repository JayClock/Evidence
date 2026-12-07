import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import { FLOW_HIGHLIGHT_STYLES } from '@evidence-poc/desktop-ui-kit';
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
    doc.stories = [branch, main];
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
    expect(buttons).toHaveLength(2);
    expect(
      within(root).getByRole('heading', { name: '业务流 (2)' }),
    ).toBeVisible();
    const group = root.querySelector('details')!;
    expect(group).toHaveAttribute('open');
    expect(group.querySelector('summary')).toBeVisible();
    for (const [name, role] of [
      [main.title, 'primary'],
      [branch.title, 'breach'],
    ] as const) {
      const button = within(root).getByRole('button', {
        name: new RegExp(name),
      });
      const dot = button.querySelector('[aria-hidden="true"]');
      expect(dot).toHaveClass('size-1.5');
      expect(dot).toHaveStyle({ backgroundColor: FLOW_HIGHLIGHT_STYLES[role] });
    }
    const branchButton = within(
      screen.getByRole('list', { name: `${main.title}的分支` }),
    ).getByRole('button', { name: /逾期交货.*从第 2 步转入/ });
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenCalledWith('late');
    rerender(<FlowDrawer {...props} flow={flow} activeStep={3} />);
    const rows = within(
      screen.getByRole('list', { name: '逾期交货的步骤' }),
    ).getAllByRole('button');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveAttribute('aria-current', 'step');
    const number = within(rows[0]!).getByText('1');
    expect(number).toHaveStyle({ color: FLOW_HIGHLIGHT_STYLES.breach });
    fireEvent.mouseEnter(rows[0]!);
    fireEvent.mouseLeave(rows[0]!);
    expect(onPreviewStep.mock.calls).toEqual([[3], [null]]);
    fireEvent.click(rows[0]!);
    expect(onSelectStep).toHaveBeenCalledWith(3);
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenLastCalledWith(null);
  });

  it('has an empty state without business stories', () => {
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
