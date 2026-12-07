import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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
  it('shows branches at their resolved parent sequences and dispatches flow, preview and step selections', () => {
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
      selectedStoryId: null,
      activeStep: null,
      onSelectFlow,
      onSelectStep,
      onPreviewStep,
    };
    const { rerender } = render(<FlowDrawer {...props} />);
    const root = screen.getByRole('complementary', { name: '业务流' });
    const tree = within(root).getByRole('tree');
    const items = within(tree).getAllByRole('treeitem');
    expect(items[0]).toHaveTextContent(main.title);
    expect(items.map((item) => item.getAttribute('aria-level'))).toEqual([
      '1',
      '2',
    ]);
    expect(
      within(root).getByRole('heading', { name: '业务流 (2)' }),
    ).toBeVisible();
    expect(root.querySelector('details, summary')).toBeNull();
    for (const [name, role] of [
      [main.title, 'primary'],
      [branch.title, 'breach'],
    ] as const) {
      const button = within(tree).getByRole('treeitem', {
        name: new RegExp(name),
      });
      const dot = button.querySelector(
        '[aria-hidden="true"] [aria-hidden="true"]',
      );
      expect(dot).toHaveClass('size-1.5');
      expect(dot).toHaveStyle({ backgroundColor: FLOW_HIGHLIGHT_STYLES[role] });
    }
    const branchButton = within(tree).getByRole('treeitem', {
      name: /逾期交货.*自第 2 步转入/,
    });
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenCalledWith('late');
    rerender(
      <FlowDrawer
        {...props}
        flow={flow}
        selectedStoryId={branch.id}
        activeStep={3}
      />,
    );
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

  it('keeps deep and cross-contract branches at one level, and searches steps within the active filter', async () => {
    const [main] = createDesktopStoryFixture().stories;
    const branch = (
      id: string,
      parent: DomainStoryAST,
      rule?: string,
    ): DomainStoryAST => ({
      ...main!,
      id,
      title: id,
      kind: 'breach_branch',
      forkedFrom: {
        storyId: parent.id,
        stepId: parent.steps[0]!.id,
        triggerRuleRef: rule,
      },
      steps: [{ ...main!.steps[0]!, activity: `办理${id}`, workObjectRef: id }],
    });
    const late = branch('逾期', main!);
    const refund = branch('退款', late, 'rule.refund');
    const retry = branch('重试', late, 'rule.retry');
    const escalation = {
      ...branch('仲裁', refund),
      primaryContextRef: 'other-contract',
    };
    const last = branch('归档', escalation);
    const orphan = branch('待修草稿', { ...main!, id: 'missing' });
    const onSelectFlow = vi.fn();
    render(
      <FlowDrawer
        stories={[last, retry, main!, late, refund, escalation, orphan]}
        terminalWorkObjectRefs={new Set(['仲裁'])}
        flow={null}
        selectedStoryId={orphan.id}
        activeStep={null}
        onSelectFlow={onSelectFlow}
        onSelectStep={vi.fn()}
        onPreviewStep={vi.fn()}
      />,
    );
    const tree = screen.getByRole('tree');
    expect(
      within(tree)
        .getAllByRole('treeitem')
        .map((row) => row.getAttribute('aria-level')),
    ).toEqual(['1', '2', '2', '2', '2', '2', '1']);
    expect(
      within(tree).getByRole('treeitem', { name: /仲裁.*终局.*L3.*跨合同/ }),
    ).toBeVisible();
    expect(
      within(tree).getByRole('treeitem', { name: /归档.*L4.*接续《仲裁》/ }),
    ).toBeVisible();
    expect(
      within(tree).getByRole('treeitem', { name: /退款.*rule.refund/ }),
    ).toBeVisible();
    expect(
      within(tree).getByRole('treeitem', { name: /重试.*rule.retry/ }),
    ).toBeVisible();
    const draftRow = within(tree).getByRole('treeitem', {
      name: /待修草稿.*dangling_parent/,
    });
    expect(draftRow).toBeVisible();
    expect(draftRow).toHaveAttribute('aria-selected', 'true');
    expect(draftRow).not.toHaveAttribute('aria-controls');

    const root = within(tree).getAllByRole('treeitem')[0]!;
    const press = (element: HTMLElement, key: string) => {
      fireEvent.keyDown(element, { key });
      fireEvent.keyUp(element, { key });
    };
    act(() => root.focus());
    press(root, 'ArrowLeft');
    expect(root).toHaveAttribute('aria-expanded', 'false');
    expect(within(tree).queryByRole('treeitem', { name: /退款/ })).toBeNull();
    press(root, 'ArrowRight');
    expect(root).toHaveAttribute('aria-expanded', 'true');
    press(root, 'ArrowDown');
    const firstBranch = within(tree).getByRole('treeitem', { name: /^逾期/ });
    await waitFor(() => expect(firstBranch).toHaveFocus());
    fireEvent.click(firstBranch);
    expect(onSelectFlow).toHaveBeenLastCalledWith(late.id);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '办理重试' },
    });
    expect(screen.getAllByRole('treeitem')).toHaveLength(2);
    expect(screen.getByRole('treeitem', { name: /重试/ })).toBeVisible();
    fireEvent.click(screen.getByText('主流程', { selector: 'button' }));
    expect(screen.getByRole('status')).toHaveTextContent('没有匹配的业务流');
    fireEvent.click(screen.getByText('违约处置', { selector: 'button' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(2);
    expect(
      screen.getByRole('treeitem', { name: /重试.*rule.retry/ }),
    ).toBeVisible();
  });

  it('has an empty state without business stories', () => {
    render(
      <FlowDrawer
        stories={[]}
        flow={null}
        selectedStoryId={null}
        activeStep={null}
        onSelectFlow={vi.fn()}
        onSelectStep={vi.fn()}
        onPreviewStep={vi.fn()}
      />,
    );
    expect(screen.getByText('暂无业务流')).toBeVisible();
  });
});
