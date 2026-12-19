import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { projectModelStories } from '@evidence/model-core';
import { EditorScreen } from './EditorScreen';
import {
  closeWorkbenchDialog,
  readyCanvas,
  readyProject,
} from '../../../tests/editorScreenFixture';

describe('EditorScreen stage navigation', () => {
  // The ledger is virtualised; jsdom reports a zero-height viewport and would
  // render none of its rows.
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      value: 640,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 1200,
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  });

  it('N4 prioritizes assumptions and opens the remaining dispute in its own flow', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'second-procurement',
      title: '另一条采购履约流',
    };
    model.stories.push(alternate);
    model.assumptions = [
      {
        type: 'assumption',
        id: 'assumption.signing',
        category: 'pre_contract_boundary',
        status: 'ai_assumed',
        impact: 'high',
        summary: '签署即生效',
        currentChoice: '双方签署时生效',
        rationale: '材料未明示生效条件。',
        alternatives: [
          {
            id: 'deposit',
            label: '付定金后生效',
            businessEffect: '签署与生效分开。',
          },
        ],
        targetRefs: [{ storyId: primary.id, stepId: primary.steps[0]!.id }],
      },
    ];
    model.disputes = [
      {
        type: 'dispute_playback',
        id: 'dispute.second-procurement',
        title: '核对另一条采购流的签署时点',
        challengerRole: '财务',
        claim: '采购协议的签署时点待复核。',
        evidenceChain: [
          {
            stepRef: { storyId: alternate.id, stepId: alternate.steps[0]!.id },
            evidenceLabel: '采购协议',
            proofField: 'asOf',
            explanation: '核对签署时点。',
          },
        ],
        verdict: '以原始采购协议为准。',
        status: 'gap_reported',
      },
    ];
    const api = readyProject(model);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) => ({
      ...projectModelStories(document ?? model, { preferredFlowId }),
      snapshotId: crypto.randomUUID(),
    }));
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const top = within(screen.getByRole('banner', { name: '工作台顶栏' }));
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    const inbox = within(rail.getByRole('region', { name: '待确认收件箱' }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    await review.findByRole('button', { name: /本故事待确认 1 项/ });
    fireEvent.click(top.getByRole('button', { name: '待确认 1' }));
    const assumption = (
      await review.findByRole('heading', { name: '签署即生效' })
    ).closest('article');
    await waitFor(() => expect(assumption).toHaveFocus());
    expect(review.queryByRole('navigation', { name: '争议待核对' })).toBeNull();
    fireEvent.click(review.getByRole('button', { name: '沿用当前口径' }));
    await review.findByRole('button', { name: /已审阅 1\/1/ });
    expect(top.queryByRole('button', { name: /^待确认/ })).toBeNull();
    expect(inbox.queryByRole('button', { name: /签署即生效/ })).toBeNull();

    fireEvent.click(top.getByRole('radio', { name: '工程视角' }));
    fireEvent.click(inbox.getByRole('button', { name: /核对另一条采购流/ }));
    expect(
      top.getByRole('radio', { name: '业务视角', checked: true }),
    ).toBeVisible();
    expect(
      await review.findByRole('heading', { name: alternate.title }),
    ).toBeVisible();
    const card = await review.findByRole('article', {
      name: model.disputes[0]!.title,
    });
    const step = card.closest('[data-story-step]')!;
    const toggle = within(step as HTMLElement).getByRole('button', {
      expanded: true,
    });
    await waitFor(() => expect(card).toHaveFocus());
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(inbox.getByRole('button', { name: /核对另一条采购流/ }));
    const reopened = await review.findByRole('article', {
      name: model.disputes[0]!.title,
    });
    await waitFor(() => expect(reopened).toHaveFocus());
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(within(reopened).getByRole('button', { name: '确认举证' }));
    await waitFor(() => {
      expect(
        rail.getByRole('region', { name: '待确认收件箱' }),
      ).toHaveTextContent('暂无待确认项');
      expect(review.getByRole('button', { name: /已审阅 1\/1/ })).toBeVisible();
      expect(
        review.queryByRole('navigation', { name: '争议待核对' }),
      ).toBeNull();
    });
    fireEvent.click(review.getByRole('button', { name: /已审阅 1\/1/ }));
    const records = within(
      screen.getByRole('dialog', { name: '本故事审阅清单' }),
    );
    fireEvent.click(records.getByRole('button', { name: '定位' }));
    await waitFor(() => expect(reopened).toHaveFocus());
    expect(reopened).toHaveAttribute('data-pending', 'false');
  });

  it('N1 keeps inbox scroll and focuses only the last requested item after a late projection', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'zz-review',
      title: '另一条待确认流程',
    };
    model.stories.push(alternate);
    model.assumptions = [
      { owner: primary, title: '付款口径' },
      { owner: primary, title: '同一步另一项口径' },
      { owner: alternate, title: '交付口径' },
    ].map(({ owner, title }, index) => ({
      type: 'assumption',
      id: 'assumption.review-' + index,
      category: 'pre_contract_boundary',
      status: 'ai_assumed',
      impact: 'high',
      summary: title,
      currentChoice: '当前约定',
      rationale: '待确认的合同条件。',
      alternatives: [],
      targetRefs: [{ storyId: owner.id, stepId: owner.steps[0]!.id }],
    }));
    const api = readyProject(model);
    let release: (() => void) | undefined;
    let waitForAlternate = false;
    api.story.load = vi.fn(async ({ document, preferredFlowId }) => {
      if (waitForAlternate && preferredFlowId === alternate.id)
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      return {
        ...projectModelStories(document ?? model, { preferredFlowId }),
        snapshotId: crypto.randomUUID(),
      };
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const rail = screen.getByRole('complementary', { name: '业务流' });
    const inboxElement = within(rail).getByRole('region', {
      name: '待确认收件箱',
    });
    const inbox = within(inboxElement);
    fireEvent.click(inbox.getByRole('button', { name: /付款口径/ }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    const payment = () =>
      review.getByRole('heading', { name: '付款口径' }).closest('article');
    await waitFor(() => expect(payment()).toHaveFocus());
    const scroller = inboxElement.parentElement!;
    scroller.scrollTop = 120;
    waitForAlternate = true;
    fireEvent.click(inbox.getByRole('button', { name: /交付口径/ }));
    await waitFor(() => expect(release).toBeTypeOf('function'));
    fireEvent.click(inbox.getByRole('button', { name: /同一步另一项口径/ }));
    await waitFor(() =>
      expect(
        review
          .getByRole('heading', { name: '同一步另一项口径' })
          .closest('article'),
      ).toHaveFocus(),
    );
    fireEvent.click(inbox.getByRole('button', { name: /付款口径/ }));
    await waitFor(() => expect(payment()).toHaveFocus());
    await act(async () => release?.());
    expect(payment()).toHaveFocus();
    expect(scroller.scrollTop).toBe(120);
    expect(inbox.getByRole('button', { name: /付款口径/ })).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(
      inbox.getByRole('button', { name: /同一步另一项口径/ }),
    ).not.toHaveAttribute('aria-current');
    expect(review.queryByRole('heading', { name: '交付口径' })).toBeNull();
  });

  it('shares field search with quick commands and restores a favorite’s remembered step', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'zz-alternate',
      title: '另一个采购故事',
    };
    alternate.steps[1]!.values = {};
    model.stories.push(alternate);
    const api = readyProject(model);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) => ({
      ...projectModelStories(document ?? model, { preferredFlowId }),
      snapshotId: crypto.randomUUID(),
    }));
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    if (!review.queryByRole('heading', { name: primary.title }))
      fireEvent.click(
        rail.getByRole('treeitem', { name: new RegExp(primary.title) }),
      );
    await review.findByRole('heading', { name: primary.title });
    fireEvent.click(review.getByRole('button', { name: '收藏流程' }));
    const search = rail.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'expired_at' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    const field = () =>
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-field="expired_at"][aria-current="true"]');
    await waitFor(() => expect(field()).toHaveFocus());
    expect(field()?.closest('[data-story-step]')).toHaveAttribute(
      'data-story-step',
      '2',
    );

    fireEvent.keyDown(search, { key: 'Escape' });
    fireEvent.click(rail.getByRole('treeitem', { name: /另一个采购故事/ }));
    await review.findByRole('heading', { name: alternate.title });
    fireEvent.click(
      within(rail.getByRole('region', { name: '收藏' })).getByRole('button', {
        name: primary.title,
      }),
    );
    await waitFor(() =>
      expect(
        review
          .getByLabelText('故事阅读区')
          .querySelector('[data-story-step][aria-current="step"]'),
      ).toHaveAttribute('data-story-step', '2'),
    );
    expect(field()).toBeNull();
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: 'expired_at' },
    });
    const results = within(screen.getByRole('group', { name: '流程与步骤' }));
    fireEvent.click(results.getByRole('option', { name: /expired_at/ }));
    await waitFor(() => expect(field()).toHaveFocus());
    fireEvent.click(review.getByRole('button', { name: '取消收藏流程' }));
    expect(rail.queryByRole('region', { name: '收藏' })).toBeNull();
    expect(field()).toBeInTheDocument();
  });

  it('opens the global ledger from business view above the same canvas', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    fireEvent.click(screen.getByRole('button', { name: '台账' }));
    expect(await screen.findByLabelText('业务总台账')).toBeVisible();
    expect(
      screen.getByRole('tab', { name: '全部对象 (8)', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeEnabled();
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    closeWorkbenchDialog('实体总台账');
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(await readyCanvas()).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('resets the zoom with Cmd+0 and fits the model with Shift+1 without business RPC', async () => {
    const api = readyProject();
    const load = vi.spyOn(api.story, 'load');
    const preview = vi.spyOn(api.projects, 'deliveryLivePreview');
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    // Initial projection is debounced independently of the first paint.
    await waitFor(() => {
      expect(load).toHaveBeenCalled();
      expect(preview).toHaveBeenCalled();
    });
    load.mockClear();
    preview.mockClear();
    const requests = [vi.spyOn(api.projects, 'request'), preview, load];
    // React Flow keeps the pan/zoom transform on its viewport element.
    const world = () =>
      container.querySelector('.react-flow__viewport') as HTMLElement;

    for (let x = 0; x < 20; x++)
      fireEvent.pointerMove(world(), { clientX: x, clientY: 50 });
    fireEvent.keyDown(world(), { key: '0', metaKey: true });
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));

    const reset = world().style.transform;
    fireEvent.keyDown(world(), { code: 'Digit1', shiftKey: true });
    await waitFor(() => expect(world().style.transform).not.toBe(reset));
    for (const request of requests) expect(request).not.toHaveBeenCalled();
  });

  it('removes the outline and split controls and their old shortcuts', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();

    expect(screen.queryByRole('button', { name: '业务结构' })).toBeNull();
    expect(screen.queryByRole('button', { name: /分屏/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    fireEvent.keyDown(window, { key: 'f', metaKey: true });
    fireEvent.keyDown(window, { key: 'v' });
    for (const code of ['Digit3', 'Digit4', 'Digit5']) {
      fireEvent.keyDown(window, { code, altKey: true });
    }

    expect(screen.queryByLabelText('搜索业务对象')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(screen.queryByLabelText('副视口')).toBeNull();
    expect(
      container.querySelectorAll('[data-region="canvas-viewport"]'),
    ).toHaveLength(1);
  });

  it('opens global diagnostics and toggles flow navigation with Mod+B', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
  });

  it('exports just the filtered ledger rows through the engineering toolbar', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const exportButton = screen.getByRole('button', { name: '导出 CSV' });
    const search = screen.getByRole('searchbox', {
      name: '筛选业务对象',
    });
    fireEvent.change(search, { target: { value: 'non-existing-entity' } });
    expect(exportButton).toBeDisabled();
    fireEvent.change(search, {
      target: { value: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
    });

    const blobs: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:ledger-test';
    });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL,
        revokeObjectURL: vi.fn(),
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      fireEvent.click(exportButton);
      expect(click).toHaveBeenCalledOnce();
      const [blob] = blobs;
      if (blob === undefined) throw new Error('Missing CSV Blob');
      const csv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });
      expect(csv).toContain('"9f790b4d-f91f-59f1-afa0-5408679f49dd"');
      expect(csv).not.toContain('"35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"');
      expect(csv.trim().split('\r\n')).toHaveLength(2);
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('walks from a ledger row back to the same object on the canvas', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    await screen.findByLabelText('业务总台账');

    fireEvent.click(screen.getByLabelText('在画布定位 采购协议'));

    await waitFor(() =>
      expect(
        container.querySelector('[data-region="canvas-viewport"]'),
      ).not.toBeNull(),
    );
    expect(screen.queryByRole('dialog', { name: '实体总台账' })).toBeNull();
    expect(screen.getByRole('button', { name: /^采购协议（/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
