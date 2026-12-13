import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { flowReviewPreview } from '@evidence/desktop-testing/liveDelivery';
import { FLOW_HIGHLIGHT_STYLES } from '@evidence/desktop-ui-kit';
import {
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence/canvas-interaction';
import { createDomainGraph, resolveStorySteps } from '@evidence/model-core';
import type { DomainStoryAST } from '@evidence/schema';
import { FlowNavigatorRail } from './FlowNavigatorRail';

describe('FlowNavigatorRail', () => {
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
    const { rerender } = render(<FlowNavigatorRail {...props} />);
    const root = screen.getByRole('complementary', { name: '业务流' });
    const tree = within(root).getByRole('tree');
    const items = within(tree).getAllByRole('treeitem');
    expect(items[0]).toHaveTextContent(main.title);
    expect(items.map((item) => item.getAttribute('aria-level'))).toEqual([
      '1',
      '2',
    ]);
    expect(
      within(root).getByRole('heading', { name: '流程导航' }),
    ).toBeVisible();
    expect(root.querySelector('details, summary')).toBeNull();
    for (const name of [main.title, branch.title]) {
      const button = within(tree).getByRole('treeitem', {
        name: new RegExp(name),
      });
      const dot = button.querySelector('span[aria-hidden="true"]');
      expect(dot).toHaveClass('size-1.5');
      expect(dot).toHaveClass('bg-neutral-dot');
      expect(button.children.length).toBeLessThanOrEqual(3);
    }
    const branchButton = within(tree).getByRole('treeitem', {
      name: /违约 · 逾期交货/,
    });
    expect(branchButton).toHaveAttribute(
      'title',
      expect.stringContaining('自第 2 步转入'),
    );
    expect(branchButton).not.toHaveTextContent('自第 2 步转入');
    fireEvent.click(branchButton);
    expect(onSelectFlow).toHaveBeenCalledWith('late');
    rerender(
      <FlowNavigatorRail
        {...props}
        flow={flow}
        selectedStoryId={branch.id}
        activeStep={3}
      />,
    );
    fireEvent.click(screen.getByText('流程步骤'));
    expect(screen.getByText(/自第 2 步转入 · L1/)).toBeVisible();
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
    expect(onSelectFlow).toHaveBeenLastCalledWith('late');
  });

  it('keeps keyboard navigation and groups cross-contract branches under their own context', async () => {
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
      <FlowNavigatorRail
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
    ).toEqual(['1', '2', '2', '2', '2', '1']);
    expect(screen.queryByRole('treeitem', { name: /仲裁/ })).toBeNull();
    const other = screen.getByRole('button', { name: /other-contract/ });
    fireEvent.click(other);
    const terminal = screen.getByRole('treeitem', { name: /终局 · 仲裁/ });
    expect(terminal).toHaveAttribute('aria-level', '1');
    expect(terminal).toHaveAttribute(
      'title',
      expect.stringContaining('L3 · 跨合同'),
    );
    expect(
      within(tree).getByRole('treeitem', { name: /归档/ }),
    ).toHaveAttribute('title', expect.stringContaining('接续《仲裁》'));
    const draftRow = within(tree).getByRole('treeitem', { name: /待修草稿/ });
    expect(draftRow).toHaveAttribute(
      'title',
      expect.stringContaining('dangling_parent'),
    );
    fireEvent.click(screen.getByRole('button', { name: '筛选流程' }));
    fireEvent.click(screen.getByRole('button', { name: '折叠全部' }));
    fireEvent.click(screen.getByRole('button', { name: '筛选流程' }));
    expect(other).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('treeitem', { name: /待修草稿/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    const currentTree = screen.getByRole('tree');
    const root = within(currentTree).getByRole('treeitem', {
      name: /采购履约流/,
    });
    const press = (element: HTMLElement, key: string) => {
      fireEvent.keyDown(element, { key });
      fireEvent.keyUp(element, { key });
    };
    act(() => root.focus());
    press(root, 'ArrowRight');
    press(root, 'ArrowLeft');
    expect(root).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(currentTree).queryByRole('treeitem', { name: /退款/ }),
    ).toBeNull();
    press(root, 'ArrowRight');
    expect(root).toHaveAttribute('aria-expanded', 'true');
    press(root, 'ArrowDown');
    const firstBranch = within(currentTree).getByRole('treeitem', {
      name: /违约 · 逾期/,
    });
    await waitFor(() => expect(firstBranch).toHaveFocus());
    fireEvent.click(firstBranch);
    expect(onSelectFlow).toHaveBeenLastCalledWith(late.id);

    fireEvent.click(screen.getByRole('button', { name: '筛选流程' }));
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '办理重试' },
    });
    expect(screen.getAllByRole('treeitem')).toHaveLength(1);
    expect(screen.getByRole('treeitem', { name: /重试/ })).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '旅程' }));
    expect(screen.getByRole('status')).toHaveTextContent('没有匹配的业务流');
    fireEvent.click(screen.getByRole('radio', { name: '违约' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(1);
    expect(
      screen.getByRole('treeitem', { name: /违约 · 重试/ }),
    ).toHaveAttribute('title', expect.stringContaining('rule.retry'));
  });

  it('filters unready short stories by route coverage or frontier without leaking a ready parent', () => {
    const main = createDesktopStoryFixture().stories[0]!;
    const preContract = {
      ...main,
      id: 'pre',
      title: '前期故事',
      primaryContextRef: 'pre-context',
    };
    const fragment = {
      ...main,
      id: 'fragment',
      title: '支撑故事',
      inputs: [{ id: 'input', entityRef: main.steps[0]!.workObjectRef }],
    };
    const branch: DomainStoryAST = {
      ...main,
      id: 'late',
      title: '违约故事',
      kind: 'breach_branch',
      forkedFrom: { storyId: main.id, stepId: main.steps[1]!.id },
    };
    const bound = flowReviewPreview().storyFlows[0]!;
    const coverage = [main, preContract, fragment, branch].map((story) => ({
      ...bound,
      storyId: story.id,
      steps: [
        {
          ...bound.steps[0]!,
          origin: 'local' as const,
          routeId: story === branch ? null : 'bound-route',
        },
      ],
    }));
    render(
      <FlowNavigatorRail
        stories={[main, preContract, fragment, branch]}
        coverage={coverage}
        frontierFlowIds={new Set([fragment.id])}
        contextKinds={new Map([['pre-context', 'pre_contract']])}
        flow={null}
        selectedStoryId={null}
        activeStep={null}
        onSelectFlow={vi.fn()}
        onSelectStep={vi.fn()}
        onPreviewStep={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /pre-context/ }));
    expect(
      screen.getByRole('treeitem', { name: /签约前 · 前期故事/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('treeitem', { name: /主线 · 采购履约流/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('treeitem', { name: /片段 · 支撑故事/ }),
    ).toBeVisible();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '筛选流程' }));
    const unready = screen.getByRole('button', { name: '仅未齐备' });
    fireEvent.click(unready);
    expect(unready).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('treeitem')).toHaveLength(2);
    expect(
      screen.getByRole('treeitem', { name: /支撑故事 · 验收覆盖 1\/1/ }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '违约' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(1);
    expect(
      screen.getByRole('treeitem', { name: /违约故事 · 验收覆盖 0\/1/ }),
    ).toBeVisible();
  });

  it('has an empty state without business stories', () => {
    render(
      <FlowNavigatorRail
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
