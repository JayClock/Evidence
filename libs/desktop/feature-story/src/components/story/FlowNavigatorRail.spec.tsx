import { chooseOption } from '@evidence/desktop-testing/select';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import {
  createDomainGraph,
  createWorkspaceSearchRecords,
} from '@evidence/model-core';
import { buildStorySearchIndex } from '../../model/storySearch';
import { flowReviewPreview } from '@evidence/desktop-testing/liveDelivery';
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
    const onSelectFlow = vi.fn(),
      onPreviewStep = vi.fn();
    const props = {
      stories: doc.stories,
      selectedStoryId: null,
      onSelectFlow,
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
      expect(button.querySelector('svg')).toBeInTheDocument();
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
    rerender(<FlowNavigatorRail {...props} selectedStoryId={branch.id} />);
    expect(screen.queryByText('流程步骤')).toBeNull();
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
    const onOpenSearchResult = vi.fn();
    const retryTrace = storyFlow(retry.id);
    const searchIndex = buildStorySearchIndex({
      records: createWorkspaceSearchRecords(
        createDomainGraph(createDesktopStoryFixture()),
        [
          {
            ...retryTrace,
            kind: 'breach_branch',
            flowTitle: retry.title,
            steps: [
              { ...retryTrace.steps[0]!, activity: retry.steps[0]!.activity },
            ],
          },
        ],
      ),
      progress: new Map(),
      diagnostics: new Map(),
      inbox: [],
      contexts: new Map(),
    });
    render(
      <FlowNavigatorRail
        searchIndex={searchIndex}
        onOpenSearchResult={onOpenSearchResult}
        stories={[last, retry, main!, late, refund, escalation, orphan]}
        terminalWorkObjectRefs={new Set(['仲裁'])}
        selectedStoryId={orphan.id}
        onSelectFlow={onSelectFlow}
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
    fireEvent.click(screen.getByRole('button', { name: '折叠全部' }));
    expect(other).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('treeitem', { name: /待修草稿/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开全部' }));
    expect(other).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(other);
    const currentTree = screen.getByRole('tree');
    const root = within(currentTree).getByRole('treeitem', {
      name: /采购履约流/,
    });
    const press = (element: HTMLElement, key: string) => {
      fireEvent.keyDown(element, { key });
      fireEvent.keyUp(element, { key });
    };
    act(() => root.focus());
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

    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: '办理重试' } });
    expect(screen.queryByRole('treeitem')).toBeNull();
    expect(screen.getByRole('button', { name: /办理重试/ })).toBeVisible();
    expect(screen.getByRole('button', { name: '折叠全部' })).toBeDisabled();
    chooseOption(screen.getByRole('combobox', { name: '流程类型' }), '旅程');
    expect(screen.getByRole('status')).toHaveTextContent('没有匹配的业务流');
    chooseOption(screen.getByRole('combobox', { name: '流程类型' }), '违约');
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onOpenSearchResult).toHaveBeenCalledWith(
      expect.objectContaining({
        destination: {
          kind: 'flow',
          location: { flowId: retry.id, stepKey: retryTrace.steps[0]!.ref },
        },
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: '清除筛选' }));
    expect(search).toHaveValue('');
    expect(other).toHaveAttribute('aria-expanded', 'false');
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
    const progress = new Map([
      [
        fragment.id,
        { compiledCount: 0, totalCount: 1, frontierStepSequence: 1 },
      ],
    ]);
    const coverage = [main, preContract, fragment, branch].map((story) => ({
      ...bound,
      storyId: story.id,
      steps: [
        {
          ...bound.steps[0]!,
          ref: storyFlow(story.id).steps[0]!.ref,
          origin: 'local' as const,
          routeId: story === branch ? null : 'bound-route',
        },
      ],
    }));
    const searchIndex = buildStorySearchIndex({
      records: createWorkspaceSearchRecords(
        createDomainGraph(createDesktopStoryFixture()),
        [main, preContract, fragment, branch].map((story) => {
          const trace = storyFlow(story.id);
          return {
            ...trace,
            kind: story.kind,
            flowTitle: story.title,
            steps: trace.steps.slice(0, 1),
          };
        }),
      ),
      progress,
      analysis: { ...flowReviewPreview(), storyFlows: coverage },
      diagnostics: new Map(),
      inbox: [],
      contexts: new Map(),
    });
    render(
      <FlowNavigatorRail
        stories={[main, preContract, fragment, branch]}
        searchIndex={searchIndex}
        coverage={coverage}
        flowProgress={progress}
        contextKinds={new Map([['pre-context', 'pre_contract']])}
        selectedStoryId={null}
        onSelectFlow={vi.fn()}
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
    expect(screen.getByRole('searchbox')).toBeVisible();
    const unready = screen.getByRole('button', { name: '仅未就绪' });
    fireEvent.click(unready);
    expect(unready).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('treeitem')).toBeNull();
    expect(
      within(screen.getByRole('region', { name: '支撑故事' })).getByRole(
        'button',
        { name: /验收前沿缺口/ },
      ),
    ).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: '违约故事' })).getByRole(
        'button',
        { name: /缺少验收路由/ },
      ),
    ).toBeVisible();
    chooseOption(screen.getByRole('combobox', { name: '流程类型' }), '违约');
    expect(screen.queryByRole('region', { name: '支撑故事' })).toBeNull();
    expect(screen.getByRole('region', { name: '违约故事' })).toBeVisible();
  });

  it('places the active steps directly after their story and locates by step key', () => {
    const doc = createDesktopStoryFixture();
    const main = doc.stories[0]!;
    const sibling = { ...main, id: 'another', title: '后续业务故事' };
    const trace = storyFlow(main.id);
    const onLocate = vi.fn();
    render(
      <FlowNavigatorRail
        stories={[main, sibling]}
        searchIndex={buildStorySearchIndex({
          records: createWorkspaceSearchRecords(createDomainGraph(doc), [
            trace,
          ]),
          progress: new Map(),
          diagnostics: new Map(),
          inbox: [],
          contexts: new Map(),
        })}
        selectedStoryId={main.id}
        activeStep={trace.steps[0]!.sequence}
        onSelectFlow={vi.fn()}
        onLocate={onLocate}
        onPreviewStep={vi.fn()}
      />,
    );
    const selected = screen.getByRole('treeitem', { selected: true });
    const steps = screen.getByRole('region', { name: '当前流程步骤' });
    expect(selected.nextElementSibling).toBe(steps);
    const [first, second] = within(steps).getAllByRole('button');
    expect(first).toHaveAttribute('aria-current', 'step');
    expect(first).toHaveTextContent(trace.steps[0]!.entityLabel);
    fireEvent.click(second!);
    expect(onLocate).toHaveBeenCalledWith({
      flowId: main.id,
      stepKey: trace.steps[1]!.ref,
      source: 'tree',
    });
  });

  it('keeps repeated story instances in their own act while focusing a journey', () => {
    const story = storyFlow();
    const flow = {
      ...story,
      flowId: 'repeated-journey',
      flowTitle: '两期结算',
      journey: true as const,
      steps: ['august', 'september'].map((month, index) => ({
        ...story.steps[0]!,
        sequence: index + 1,
        prerequisiteAlias: month,
        ref: `journey/${month}#sign`,
      })),
    };
    const onLocate = vi.fn();
    render(
      <FlowNavigatorRail
        focusedReading
        stories={[]}
        journeys={[flow]}
        searchIndex={buildStorySearchIndex({
          records: createWorkspaceSearchRecords(
            createDomainGraph(createDesktopStoryFixture()),
            [flow],
          ),
          progress: new Map(),
          diagnostics: new Map(),
          inbox: [],
          contexts: new Map(),
        })}
        selectedStoryId={flow.flowId}
        activeStep={2}
        onSelectFlow={vi.fn()}
        onLocate={onLocate}
        onPreviewStep={vi.fn()}
      />,
    );
    const steps = within(screen.getByRole('region', { name: '当前流程步骤' }));
    fireEvent.click(steps.getByRole('button', { current: 'step' }));
    expect(onLocate).toHaveBeenLastCalledWith({
      flowId: flow.flowId,
      stepKey: 'journey/september#sign',
      source: 'tree',
    });
    fireEvent.click(screen.getByRole('button', { name: /august/ }));
    expect(onLocate).toHaveBeenLastCalledWith({
      flowId: flow.flowId,
      stepKey: 'journey/august#sign',
      source: 'act',
    });
  });

  it('opens the thirtieth match by its qualified journey step key', () => {
    const story = storyFlow();
    const flow = {
      ...story,
      flowId: 'repeated-journey',
      flowTitle: '多幕旅程',
      journey: true as const,
      steps: Array.from({ length: 32 }, (_, index) => ({
        ...story.steps[0]!,
        sequence: index + 1,
        ref: 'journey/act-' + (index + 1) + '#sign',
        entityLabel: '同名凭证',
      })),
    };
    const onOpenSearchResult = vi.fn();
    render(
      <FlowNavigatorRail
        stories={[]}
        journeys={[flow]}
        searchIndex={buildStorySearchIndex({
          records: createWorkspaceSearchRecords(
            createDomainGraph(createDesktopStoryFixture()),
            [flow],
          ),
          progress: new Map(),
          diagnostics: new Map(),
          inbox: [],
          contexts: new Map(),
        })}
        selectedStoryId={null}
        onSelectFlow={vi.fn()}
        onOpenSearchResult={onOpenSearchResult}
        onPreviewStep={vi.fn()}
      />,
    );
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: '同名凭证' } });
    for (let index = 0; index < 29; index++)
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onOpenSearchResult).toHaveBeenCalledWith(
      expect.objectContaining({
        destination: {
          kind: 'flow',
          location: { flowId: flow.flowId, stepKey: 'journey/act-30#sign' },
        },
      }),
    );
  });

  it('has an empty state without business stories', () => {
    render(
      <FlowNavigatorRail
        stories={[]}
        selectedStoryId={null}
        onSelectFlow={vi.fn()}
        onPreviewStep={vi.fn()}
      />,
    );
    expect(screen.getByText('暂无业务流')).toBeVisible();
  });
});
