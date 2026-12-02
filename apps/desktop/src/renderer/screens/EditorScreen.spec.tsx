import { chooseOption } from '@evidence-poc/desktop-testing/select';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import { reviewRoute } from '@evidence-poc/desktop-testing/liveDelivery';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import {
  createProcurementModel,
  createPaymentStory,
} from '@evidence-poc/evidence-model-core/testing';
import { livePreviewOf } from '../../main/deliveryProjection';
import { EditorScreen } from './EditorScreen';
import {
  healthyReport,
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import {
  readyCanvas,
  readyProject,
  selectCanvasFlow,
} from '../../../tests/editorScreenFixture';

describe('EditorScreen', () => {
  const modelWithContextRole = () => {
    const doc = createDesktopFixture();
    doc.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: 'role.wallet',
        name: 'Escrow',
        label: '资金托管',
        contextRef: 'context.procurement',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: 'role.slip',
        name: 'Escrow Voucher',
        label: '托管凭单',
        contextRef: 'context.procurement',
      },
    );
    doc.relationships.push({
      type: 'relationship',
      id: 'wallet.slip',
      kind: 'plays_role',
      sourceRef: 'role.wallet',
      targetRef: 'role.slip',
      label: '提供托管凭单',
    });
    return doc;
  };

  const preferReducedMotion = () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      addListener: () => undefined,
      removeListener: () => undefined,
    }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
  };

  it('reads primary and breach flows on the canvas and retains focus when the drawer closes', async () => {
    preferReducedMotion();
    const doc = createDesktopStoryFixture();
    const main = doc.stories[0]!;
    doc.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'request-contract',
      label: '依据采购协议',
      sourceRef: 'evidence.request',
      targetRef: 'evidence.contract',
    });
    const branch = {
      ...main,
      id: 'late',
      title: '逾期交付',
      kind: 'breach_branch' as const,
      forkedFrom: { storyId: main.id, stepId: 'step-2' },
      steps: [{ ...main.steps[2]!, activity: '记录逾期' }],
    };
    doc.stories.push(branch, {
      ...branch,
      id: 'denied',
      title: '拒绝交付',
      kind: 'negative',
      steps: [{ ...branch.steps[0]!, expectedStatus: 409 }],
    });
    const api = readyProject(doc);
    const { container } = render(<EditorScreen rootPath="/models/flow" />);
    await readyCanvas();
    const scope = screen.getByLabelText('业务边界');
    chooseOption(scope, /商品目录/);
    const rail = screen.getByRole('button', { name: '业务流' });
    expect(rail).toHaveTextContent('2');
    fireEvent.click(rail);
    expect(
      screen.queryByRole('complementary', { name: '业务要素目录' }),
    ).toBeNull();
    const drawer = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    fireEvent.click(drawer.getByRole('button', { name: /采购履约流/ }));
    await waitFor(() => expect(scope).toHaveTextContent('全部'));
    const canvas = container.querySelector<HTMLElement>(
      '[data-region="canvas-viewport"]',
    )!;
    const line = canvas.querySelector(
      '[data-edge-id="relation.confirmation-references-request"]',
    )!;
    expect(canvas).toHaveAttribute('data-flow-id', main.id);
    expect(line).toHaveAttribute('data-flow-role', 'primary');
    expect(
      within(canvas).getByRole('button', { name: '步骤 3' }),
    ).toBeVisible();
    chooseOption(scope, /商品采购/);
    fireEvent.click(drawer.getByRole('button', { name: /逾期交付/ }));
    expect(scope).toHaveTextContent(/商品采购/);
    expect(line).toHaveAttribute('data-flow-role', 'breach');
    expect(
      canvas.querySelector('[data-edge-id="request-contract"]'),
    ).toHaveAttribute('data-flow-role', 'shared');
    expect(
      canvas.querySelector('[data-node-id="evidence.request"]'),
    ).toHaveTextContent('从第 2 步转入');
    const row = drawer.getByRole('button', { name: /3.*记录逾期/ });
    fireEvent.focus(row);
    expect(
      within(canvas).getByRole('group', { name: '当前业务流' }),
    ).toHaveTextContent('3/3');
    fireEvent.click(row);
    fireEvent.click(rail);
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    const banner = within(canvas).getByRole('group', { name: '当前业务流' });
    expect(banner).toHaveTextContent('逾期交付3/3');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(banner).toHaveTextContent('2/3');
    fireEvent.keyDown(window, { key: '3', ctrlKey: true });
    const reopened = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    expect(reopened.queryByRole('button', { name: /拒绝交付/ })).toBeNull();
    const node = canvas.querySelector(
      '[data-node-id="evidence.confirmation"]',
    )!;
    expect(node).not.toHaveTextContent('409');
    fireEvent.click(node);
    expect(banner).toHaveTextContent('3/3');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      within(canvas).queryByRole('group', { name: '当前业务流' }),
    ).toBeNull();
    expect(node).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('exits a deleted flow and keeps it cleared after undo', async () => {
    const doc = createDesktopStoryFixture();
    const api = readyProject(doc);
    const { container } = render(<EditorScreen rootPath="/models/flow-edit" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '3', metaKey: true });
    const drawer = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    fireEvent.click(drawer.getByRole('button', { name: /采购履约流/ }));
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    await act(async () => {
      api.mcpMock.requestWrite({
        operator: 'delete_story',
        rationale: '删除示例业务流',
        patches: [
          { op: 'test', path: '', value: doc },
          { op: 'remove', path: '/stories/0' },
        ],
      });
    });
    expect(await drawer.findByText('暂无业务流')).toBeVisible();
    expect(screen.queryByRole('group', { name: '当前业务流' })).toBeNull();
    const review = screen.getByLabelText('MCP 修改复核');
    expect(review).toHaveTextContent('删除故事');
    fireEvent.click(within(review).getByRole('button', { name: '保留修改' }));
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(
      await drawer.findByRole('button', { name: /采购履约流/ }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(container.querySelector('[data-flow-role]')).toBeNull();
  });

  it('returns from the ledger to the fitted flow after an earlier directory reveal', async () => {
    preferReducedMotion();
    const width = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(900);
    const height = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(600);
    onTestFinished(() => {
      width.mockRestore();
      height.mockRestore();
    });
    readyProject(createDesktopStoryFixture());
    const { container } = render(
      <EditorScreen rootPath="/models/flow-return" />,
    );
    await readyCanvas();
    fireEvent.click(
      within(
        screen.getByRole('complementary', { name: '业务要素目录' }),
      ).getByRole('button', { name: /库存/ }),
    );
    const rail = screen.getByRole('button', { name: '业务流' });
    fireEvent.click(rail);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: '业务流' })).getByRole(
        'button',
        { name: /采购履约流/ },
      ),
    );
    const camera = () =>
      container.querySelector<HTMLElement>('.react-flow__viewport')?.style
        .transform;
    const fitted = camera();
    expect(fitted).toMatch(/scale\(/);
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    await screen.findByLabelText('业务总台账');
    fireEvent.click(rail);
    expect(
      await screen.findByRole('group', { name: '当前业务流' }),
    ).toHaveTextContent('采购履约流');
    await waitFor(() => expect(camera()).toBe(fitted));
  });

  it('folds contracts on the canvas and reveals them through scope or search without writing', async () => {
    const doc = modelWithContextRole();
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: 'bank',
        name: 'Escrow Agreement',
        label: '托管合同',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'bank.receipt',
        name: 'Final Payment Receipt',
        label: '尾款到账回执',
        contextRef: 'bank',
      },
    );
    doc.relationships.push(
      {
        type: 'relationship',
        id: 'bank.plays',
        kind: 'plays_role',
        sourceRef: 'bank',
        targetRef: 'role.wallet',
        label: '资金托管',
      },
      {
        type: 'relationship',
        id: 'receipt.plays',
        kind: 'plays_role',
        sourceRef: 'bank.receipt',
        targetRef: 'role.slip',
        label: '凭单',
      },
    );
    const api = readyProject(doc);
    const { container } = render(<EditorScreen rootPath="/models/fold" />);
    await readyCanvas();
    expect(
      screen.queryByRole('button', { name: /收起为合约角色：商品采购/ }),
    ).toBeNull();
    const fold = () =>
      screen.getByRole('button', { name: '收起为合约角色：托管合同' });
    expect(fold()).toHaveTextContent('收起为合约角色');
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    expect(
      screen.getByRole('button', { name: '合约上下文角色化：托管合同' }),
    ).toHaveTextContent('合约上下文角色化');
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    const receipt = () =>
      container.querySelector('[data-node-id="bank.receipt"]');
    fireEvent.click(fold());
    const expand = await screen.findByRole('button', {
      name: '展开上下文：托管合同，0 项履约',
    });
    expect(receipt()).toBeNull();
    await waitFor(() => expect(expand).toHaveFocus());
    const summaryEdge = container.querySelector(
      '[data-edge-id^="__collapsed_edge"]',
    )!;
    fireEvent.focus(summaryEdge);
    expect(
      await screen.findByRole('list', { name: '已收起的关联对象' }),
    ).toHaveTextContent('尾款到账回执');
    fireEvent.click(expand);
    await waitFor(() => expect(receipt()).toBeInTheDocument());
    expect(
      container.querySelector('[data-edge-id="receipt.plays"]'),
    ).toBeInTheDocument();

    fireEvent.click(fold());
    expect(receipt()).toBeNull();
    const scope = screen.getByLabelText('业务边界');
    chooseOption(scope, '托管合同');
    await waitFor(() => expect(receipt()).toBeInTheDocument());
    expect(scope).toHaveTextContent('托管合同');
    expect(
      screen.queryByRole('button', { name: '收起为合约角色：托管合同' }),
    ).toBeNull();
    chooseOption(scope, '全部');
    fireEvent.click(fold());
    expect(receipt()).toBeNull();
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '尾款到账回执' },
    });
    fireEvent.click(screen.getByRole('option', { name: /尾款到账回执/ }));
    await waitFor(() =>
      expect(receipt()).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('creates a contract from a placeholder in one edit and restores its unbound role on undo', async () => {
    const doc = modelWithContextRole();
    const api = readyProject(doc);
    render(<EditorScreen rootPath="/models/expand" />);
    const role = await screen.findByRole('button', { name: /^资金托管（/ });
    fireEvent.click(role);
    const create = screen.getByRole('button', { name: '创建合约上下文' });
    fireEvent.click(create);
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    const saved = api.calls.persistence[0]!.document;
    const binding = saved.relationships.find(
      (r) => r.targetRef === 'role.wallet',
    )!;
    expect(screen.getByLabelText('业务边界')).toHaveTextContent(
      saved.entities.find(({ id }) => id === binding.sourceRef)!.label,
    );
    expect(saved.relationships).toContainEqual(doc.relationships.at(-1));
    expect(
      saved.entities.filter(
        (e) => e.category === 'role' && e.contextRef === binding.sourceRef,
      ),
    ).toHaveLength(2);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    fireEvent.click(await screen.findByRole('button', { name: /^资金托管（/ }));
    expect(
      await screen.findByRole('button', { name: '创建合约上下文' }),
    ).toBeInTheDocument();
    expect(api.calls.persistence.at(-1)?.document).toEqual(doc);
  });

  it('keeps the selected object on the fulfillment canvas below 35% zoom', async () => {
    preferReducedMotion();
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector('[data-node-id="evidence.request"]')!;
    fireEvent.click(node);
    const zoom = screen.getByRole('button', { name: /当前缩放/ });
    fireEvent.click(zoom);
    expect(zoom).toHaveTextContent('100%');
    const zoomOut = screen.getByRole('button', { name: '缩小' });
    await act(async () => {
      for (let step = 0; step < 6; step++) fireEvent.click(zoomOut);
    });
    expect(Number.parseInt(zoom.textContent!, 10)).toBeLessThan(35);
    expect(node).toBeInTheDocument();
    expect(node).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('业务边界')).toHaveTextContent('全部');
  });

  it('keeps the reading mode when zooming within a focused domain', async () => {
    preferReducedMotion();
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const scope = screen.getByLabelText('业务边界');
    const toggle = screen.getByRole('button', { name: 'Dev Mode' });
    chooseOption(scope, /商品目录/);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const reset = screen.getByRole('button', { name: /当前缩放/ });
    const zoomOut = screen.getByRole('button', { name: '缩小' });
    fireEvent.click(reset);
    fireEvent.click(screen.getByRole('button', { name: '放大' }));
    await waitFor(() =>
      expect(toggle).toHaveAttribute('aria-pressed', 'false'),
    );

    fireEvent.click(reset);
    await act(async () => {
      fireEvent.click(zoomOut);
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(zoomOut);
    await waitFor(() =>
      expect(toggle).toHaveAttribute('aria-pressed', 'false'),
    );
    expect(scope).toHaveTextContent(/商品目录/);
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('keeps journey geometry, selection and camera when toggling the ledger', async () => {
    preferReducedMotion();
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const confirmationPosition = () =>
      container.querySelector<HTMLElement>(
        '.react-flow__node[data-id="evidence.confirmation"]',
      )!.style.transform;
    const initialPosition = confirmationPosition();
    expect(initialPosition).toContain('translate(');
    const world = () =>
      container.querySelector('.react-flow__viewport') as HTMLElement;
    fireEvent.keyDown(window, { key: '0', metaKey: true });
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));
    fireEvent.click(
      container.querySelector('[data-node-id="evidence.request"]')!,
    );
    expect(screen.queryByRole('button', { name: /拓扑图/ })).toBeNull();
    await waitFor(() =>
      expect(
        container.querySelector('[data-node-id="evidence.request"]'),
      ).toHaveClass('ring-2'),
    );
    expect(world().style.transform).toContain('scale(1)');
    const ledger = screen.getByRole('radio', { name: '总台账' });
    fireEvent.click(ledger);
    await screen.findByLabelText('业务总台账');
    fireEvent.click(screen.getByRole('radio', { name: '画布' }));
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));
    expect(confirmationPosition()).toBe(initialPosition);
    expect(
      container.querySelector('[data-node-id="evidence.request"]'),
    ).toHaveClass('ring-2');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('syncs scenario edits without a save button and can play the same scenario', async () => {
    const document = createDesktopFixture();
    document.stories.push({
      type: 'story',
      id: 'signing',
      title: '正常签约案例',
      kind: 'primary',
      steps: [
        {
          id: 'sign',
          sequence: 1,
          workObjectRef: 'evidence.contract',
          activity: '签约',
          asOf: '2026-01-01T00:00:00Z',
          actorRef: 'role.buyer',
          basedOn: [],
          values: { signed_at: '2025-12-31T00:00:00Z' },
        },
      ],
    });
    const api = readyProject(document);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    expect(
      screen.getByRole('radio', { name: '画布', checked: true }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        container.querySelector('[data-node-id="evidence.request"]'),
      ).not.toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: '打开交付中心' }));
    fireEvent.click(screen.getByRole('button', { name: '编辑验收场景' }));
    fireEvent.change(screen.getByLabelText('签署时间'), {
      target: { value: '2026-01-01T00:00:00Z' },
    });
    const submitted = api.calls.persistence.length;
    expect(
      api.calls.persistence.at(-1)?.document.stories[0]?.steps[0],
    ).toMatchObject({
      values: { signed_at: '2026-01-01T00:00:00Z' },
    });
    fireEvent.click(screen.getByRole('button', { name: '放映当前场景' }));
    await waitFor(() =>
      expect(api.story.load).toHaveBeenCalledWith(
        expect.objectContaining({ preferredFlowId: 'signing' }),
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      container.querySelector('[data-region="canvas-viewport"]'),
    ).toHaveAttribute('data-flow-id', 'signing');
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('采购协议');
    expect(
      screen.getByRole('button', { current: 'step' }),
    ).toHaveAccessibleName(/采购协议/);
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(
      await within(details).findByRole('heading', { name: '正常签约案例' }),
    ).toBeVisible();
    expect(api.calls.persistence).toHaveLength(submitted);
  });
  it('shows the selected object’s source excerpt in the inspector', async () => {
    const document = createDesktopFixture();
    document.entities.find(
      (entity) => entity.id === 'evidence.request',
    )!.sourceSnippet = {
      text: '交货条款',
      source: 'contract',
      locator: '第 1 条',
    };
    installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: '桌面端夹具（Desktop Fixture）' }),
        document,
        issues: [],
      },
    });
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.click(
      container.querySelector('[data-node-id="evidence.request"]')!,
    );
    const excerpt = await screen.findByLabelText('依据条款原文');
    expect(excerpt).toHaveTextContent('交货条款');
    expect(excerpt).toHaveTextContent('第 1 条');
  });

  it('persists the display preference and retires nested engineering surfaces without losing the selection', async () => {
    const api = readyProject(createDesktopStoryFixture());
    const editor = <EditorScreen rootPath="/models/dev-mode" />;
    const { unmount } = render(editor);
    await readyCanvas();
    const mode = () => screen.getByRole('button', { name: 'Dev Mode' });
    const selected = () =>
      screen.getByRole('button', { name: '交付请求（履约请求）' });
    fireEvent.click(selected());
    expect(mode()).toHaveAttribute('aria-pressed', 'false');
    const layout = screen.getByRole('contentinfo');
    expect(layout).not.toHaveTextContent(/基础检查|接口草稿|验收场景/);
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    const palette = await screen.findByRole('dialog', { name: '快速命令' });
    expect(palette).not.toHaveTextContent(/打开交付中心|重新检查模型|合规检查/);
    fireEvent.keyDown(palette, { key: 'Escape' });
    fireEvent.click(mode());
    expect(localStorage.getItem('evidence.workspace.devMode')).toBe('true');
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    expect(screen.getByLabelText('模型检查结果')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '打开交付中心' }));
    fireEvent.click(screen.getByRole('button', { name: '编辑验收场景' }));
    const scenario = screen.getByRole('dialog', { name: '编辑验收场景' });
    fireEvent.keyDown(scenario, { key: 'D', shiftKey: true });
    expect(
      within(scenario).getByRole('button', { name: 'Dev Mode' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      document.querySelectorAll('button[aria-label="Dev Mode"]'),
    ).toHaveLength(1);
    fireEvent.click(mode());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
    expect(selected()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(mode());
    fireEvent.keyDown(window, { key: 'l', code: 'KeyL', altKey: true });
    const sheet = screen.getByRole('dialog', { name: /核心要素台账/ });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Dev Mode' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(mode());
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    render(editor);
    await readyCanvas();
    expect(mode()).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('explains a missing project path instead of rendering an empty canvas', async () => {
    installDesktopApi();

    render(<EditorScreen rootPath="" />);

    expect(await screen.findByText(/缺少项目路径/)).toBeInTheDocument();
  });

  it('loads the source tree and draws the interactive canvas', async () => {
    readyProject();

    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );

    expect(await readyCanvas()).toBeInTheDocument();
    expect(
      container.querySelector('[data-node-id="evidence.contract"]'),
    ).not.toBeNull();
    expect(screen.getByText('业务对象 8')).toBeInTheDocument();
    expect(screen.getByText('业务全景')).toBeInTheDocument();
    const intent = within(screen.getByRole('region', { name: '画布意图栏' }));
    expect(intent.getByRole('textbox', { name: '业务场景' })).toBeVisible();
    expect(intent.getByText('全局画布')).toBeVisible();
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
    expect(
      within(screen.getByRole('navigation', { name: '活动导轨' })).getAllByRole(
        'button',
      ),
    ).toHaveLength(2);
    expect(screen.getByText('权责履约 1')).toBeInTheDocument();
    expect(screen.getByText('上下文 2')).toBeInTheDocument();
  });

  it('slides the problems panel over the canvas with Alt+X', async () => {
    readyProject();

    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));

    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });
    const stage = screen
      .getByLabelText('业务边界')
      .closest('[data-region="workspace-stage"]');
    expect(stage).toContainElement(
      await screen.findByLabelText('模型检查结果'),
    );
    expect(
      screen.getByRole('region', { name: '工程总览' }),
    ).not.toContainElement(screen.getByLabelText('模型检查结果'));
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });
    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
  });

  it('collapses and reopens the inspector without a tab switch', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    const pane = screen.getByRole('region', { name: '业务全景' });
    expect(pane).toHaveAttribute('data-region', 'right-inspector');
    expect(
      within(pane).getByRole('heading', { name: '业务全景' }),
    ).toBeVisible();

    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(pane).toHaveAttribute('inert');
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(pane).not.toHaveAttribute('inert');
    expect(pane).toHaveTextContent('业务全景');
  });

  it('opens the read-only ledger through Alt+L without dirtying the model or losing selection', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector<HTMLElement>(
      '[data-node-id="evidence.contract"]',
    )!;
    fireEvent.click(node);
    act(() => node.focus());
    const inspector = screen.getByRole('region', { name: '对象详情' });
    expect(
      within(inspector).getByRole('textbox', { name: '业务名称' }),
    ).toHaveValue('采购协议');

    fireEvent.keyDown(node, { code: 'KeyL', key: 'l', altKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    fireEvent.keyDown(node, { key: 'l', code: 'KeyL', altKey: true });
    const ledger = screen.getByRole('dialog', {
      name: /核心要素台账 · 采购协议/,
    });
    const attribute = within(ledger).getByRole('button', { name: 'signed_at' });
    fireEvent.click(attribute);
    expect(attribute).toHaveAttribute('aria-pressed', 'true');
    expect(
      ledger.querySelector('input, textarea, select, [contenteditable="true"]'),
    ).toBeNull();
    fireEvent.keyDown(attribute, { key: 'Escape' });
    await waitFor(() => expect(ledger).not.toBeInTheDocument());
    await waitFor(() => expect(node).toHaveFocus());
    expect(node).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTitle('有未保存修改')).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('returns keyboard focus to the selected node without clearing selection', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector<HTMLElement>(
      '[data-node-id="evidence.contract"]',
    )!;
    fireEvent.click(node);
    const pane = screen.getByRole('region', { name: '对象详情' });
    const back = within(pane).getByRole('button', { name: '返回画布' });
    back.focus();
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(node).toHaveFocus();
    expect(node).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches the ledger and still opens rail tools with Mod+1, Mod+2 and Mod+4', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));

    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(await screen.findByLabelText('业务总台账')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.queryByLabelText('业务总台账')).toBeNull();

    fireEvent.keyDown(window, { key: '2', metaKey: true });
    expect(await screen.findByLabelText('模型检查结果')).toBeInTheDocument();

    const directory = screen.getByRole('button', { name: '业务要素目录' });
    expect(directory).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: '4', metaKey: true });
    expect(
      screen.queryByRole('complementary', { name: '业务要素目录' }),
    ).toBeNull();
    fireEvent.click(directory);
    expect(
      screen.getByRole('complementary', { name: '业务要素目录' }),
    ).toBeVisible();
  });

  it('keeps selection in sync when locating an out-of-scope entity from its directory menu', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const directory = within(
      screen.getByRole('complementary', { name: '业务要素目录' }),
    );
    expect(
      directory.getByRole('heading', { name: '业务要素目录 (8)' }),
    ).toBeVisible();
    expect(directory.getByRole('heading', { name: '角色' })).toBeVisible();
    const contract = directory.getByRole('button', { name: /采购协议/ });
    const request = directory.getByRole('button', { name: /交付请求/ });
    const contractNode = container.querySelector(
      '[data-node-id="evidence.contract"]',
    );
    if (contractNode === null)
      throw new Error('Expected the contract on canvas');
    fireEvent.click(contractNode);
    expect(contract).toHaveAttribute('aria-current', 'true');
    chooseOption(screen.getByLabelText('业务边界'), /商品目录/);
    fireEvent.contextMenu(request);
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '在画布中定位' }),
    );
    expect(request).toHaveAttribute('aria-current', 'true');
    expect(contract).not.toHaveAttribute('aria-current');
    expect(screen.getByLabelText('业务边界')).toHaveTextContent('全部');
    expect(
      container.querySelector('[data-node-id="evidence.request"]'),
    ).toHaveClass('ring-2');
    expect(
      within(screen.getByRole('banner', { name: '工作台顶栏' })).getByText(
        /交付请求.*凭证/,
      ),
    ).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('keeps scope and view mode out of the document and undo history', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    chooseOption(screen.getByLabelText('业务边界'), /商品目录/);
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    const world = container.querySelector(
      '.react-flow__viewport',
    ) as HTMLElement;
    const beforeKeys = world.style.transform;
    fireEvent.keyDown(screen.getByLabelText('业务边界'), { key: '+' });
    expect(world.style.transform).toBe(beforeKeys);
    await waitFor(() =>
      expect(
        container.querySelector('[data-node-id="thing.inventory"]'),
      ).toHaveStyle({ height: '156px' }),
    );
    // Undo has no history to walk, and the hub reports that instead of the
    // header, which no longer carries a greyed-out history button.
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    expect(await screen.findByRole('option', { name: /撤销/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull(),
    );
    expect(api.calls.persistence).toHaveLength(0);
    expect(screen.getByText('已保存')).toBeInTheDocument();
  });

  it('resets scope when quick search selects an out-of-scope object', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    chooseOption(screen.getByLabelText('业务边界'), /商品目录/);
    expect(
      container.querySelector('[data-node-id="evidence.request"]'),
    ).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '交付请求' },
    });
    fireEvent.click(screen.getByRole('option', { name: /交付请求/ }));
    expect(screen.getByLabelText('业务边界')).toHaveTextContent('全部');
    expect(
      container.querySelector('[data-node-id="evidence.request"]'),
    ).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('textbox', { name: '业务名称' })).toHaveValue(
      '交付请求',
    );
  });

  it('has no save button and offers a keyboard flush without rewriting a clean model', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(screen.queryByRole('button', { name: '保存模型' })).toBeNull();
    fireEvent.keyDown(window, { key: 's', metaKey: true });
    await waitFor(() => expect(api.calls.flushPersistence).toEqual(['editor']));
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('opens command navigation from the header', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    expect(
      await screen.findByRole('dialog', { name: '快速命令' }),
    ).toBeInTheDocument();
  });

  it('opens API review on the selected business flow and can review a rejection there', async () => {
    const doc = createProcurementModel();
    const primary = createPaymentStory();
    doc.stories.push(primary);
    doc.stories.push({
      ...primary,
      id: 'denied',
      title: '拒绝付款',
      kind: 'negative',
      forkedFrom: { storyId: primary.id, stepId: 'request' },
      steps: [
        {
          ...primary.steps[2]!,
          basedOn: ['payment#request'],
          expectedStatus: 422,
          inputs: { total_amount: -1 },
          expect: { '$.error': 'INVALID_INPUT' },
        },
      ],
    });
    const api = readyProject(doc);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    render(<EditorScreen rootPath="/models/payment" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    const drawer = await selectCanvasFlow(/正常付款/);
    expect(drawer.queryByRole('button', { name: /拒绝付款/ })).toBeNull();
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    const hub = within(
      await screen.findByRole('dialog', { name: '交付与导出中枢' }),
    );
    expect(
      await hub.findByRole('button', { name: primary.title, pressed: true }),
    ).toBeVisible();
    fireEvent.click(hub.getByRole('button', { name: '拒绝付款' }));
    const steps = within(
      hub.getByRole('list', { name: '拒绝付款的 API 步骤' }),
    );
    expect(steps.getByRole('button', { name: /#1.*前置步骤/ })).toHaveAttribute(
      'aria-current',
      'step',
    );
    fireEvent.click(steps.getByRole('button', { name: /#3.*负向拒绝 · 422/ }));
    expect(hub.getByRole('combobox', { name: '命名示例' })).toHaveTextContent(
      'denied#confirm',
    );
    expect(hub.getByLabelText('拒绝响应体')).toHaveTextContent('INVALID_INPUT');
    const edit = hub.getByRole('button', { name: '编辑验收场景' });
    fireEvent.click(edit);
    const editor = within(screen.getByRole('dialog', { name: '编辑验收场景' }));
    expect(editor.getByLabelText('当前推演场景')).toHaveTextContent('拒绝付款');
    expect(editor.getByRole('button', { name: '放映当前场景' })).toBeDisabled();
    fireEvent.click(editor.getByRole('button', { name: '关闭场景工作台' }));
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it('opens the delivery hub from its chord', async () => {
    const api = installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: '桌面端夹具（Desktop Fixture）' }),
        document: createDesktopFixture(),
        issues: [],
      },
      deliveryPreviewResult: {
        success: true,
        preview: {
          modelId: 'desktop-fixture',
          modelName: '桌面端夹具',
          modelVersion: '1.0.0',
          services: [
            {
              id: 'service.procurement',
              name: '商品采购',
              kind: 'fulfillment',
              contextRef: 'context.procurement',
              supplies: [],
              consumes: [],
              notes: '合同上下文。',
              routeCount: 4,
              routePrefixes: ['/product-procurements'],
              routes: [],
            },
          ],
          links: [],
          limitations: [],
        },
      },
    });

    const project = api.projects;
    const originalPreview = project.deliveryLivePreview;
    const preview = vi
      .spyOn(project, 'deliveryLivePreview')
      .mockImplementation(async (input) => {
        const result = await originalPreview(input);
        return result.success
          ? {
              success: true,
              analysis: {
                ...result.analysis,
                contractFlows: [
                  {
                    contextId: 'context.procurement',
                    contractRef: 'evidence.contract',
                    label: '商品采购',
                    isEntry: true,
                    preContractContextIds: [],
                    dependsOnContextIds: [],
                  },
                ],
                reviewRoutes: [
                  reviewRoute('route.sign.evidence.contract', 'sign', {
                    entityRef: 'evidence.contract',
                    contextRef: 'context.procurement',
                    contractRef: 'evidence.contract',
                    serviceId: 'service.procurement',
                    summary: '签署采购协议',
                  }),
                ],
              },
            }
          : result;
      });
    render(<EditorScreen rootPath="/models/procurement" />);

    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });

    const hub = await screen.findByRole('dialog', { name: '交付与导出中枢' });
    expect(
      await within(hub).findByRole('navigation', { name: '接口骨架' }),
    ).toBeInTheDocument();
    const procurement = within(hub).getByRole('region', {
      name: '商品采购',
    });
    expect(
      within(procurement).getByRole('button', { name: /签署采购协议/ }),
    ).toBeVisible();
    expect(
      within(hub).getByRole('tab', { name: '接口审核', selected: true }),
    ).toBeVisible();
    expect(preview).toHaveBeenCalledExactlyOnceWith({
      rootPath: '/models/procurement',
      revision: 1,
      baseDocument: expect.any(Object),
      document: expect.any(Object),
    });
    fireEvent.mouseDown(within(hub).getByRole('tab', { name: '服务边界' }), {
      button: 0,
    });
    expect(within(hub).getByText('核心履约')).toBeInTheDocument();
    expect(within(hub).getAllByRole('tab')).toHaveLength(2);
    expect(
      within(hub).getByRole('button', { name: '复制 OpenAPI' }),
    ).toBeEnabled();
    expect(api.calls.deliveryLivePreview).toContain('/models/procurement');
    expect(
      within(hub).queryByRole('button', { name: '导出当前草稿' }),
    ).toBeNull();
    fireEvent.keyDown(hub, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: '交付与导出中枢' })).toBeNull();
    expect(screen.getByText('已保存')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'K', ctrlKey: true });
    const palette = await screen.findByRole('dialog', { name: '快速命令' });
    fireEvent.change(within(palette).getByRole('combobox'), {
      target: { value: '交付' },
    });
    fireEvent.click(
      within(palette).getByRole('option', { name: /打开交付中心/ }),
    );
    const reopened = await screen.findByRole('dialog', {
      name: '交付与导出中枢',
    });
    fireEvent.keyDown(reopened, { code: 'Digit2', altKey: true });
    fireEvent.click(
      within(reopened).getByRole('button', { name: '返回工作台' }),
    );
    expect(
      screen.getByRole('radio', { name: '画布', checked: true }),
    ).toBeInTheDocument();
  });

  it('shows a write failure and offers a retry without claiming success', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 0,
        kind: 'failed',
        error: '磁盘不可写。',
      }),
    );
    expect(screen.getByText('保存失败')).toHaveAttribute(
      'title',
      '磁盘不可写。',
    );
    expect(screen.queryByText('已保存')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
    await waitFor(() => expect(api.calls.flushPersistence).toEqual(['editor']));
  });

  it('surfaces an unreadable model tree', async () => {
    installDesktopApi({
      openResult: { success: false, error: 'model.json 无法解析。' },
    });

    render(<EditorScreen rootPath="/models/broken" />);

    expect(
      await screen.findByText('model.json 无法解析。'),
    ).toBeInTheDocument();
  });
});

describe('EditorScreen sensors', () => {
  it('shows the persisted verdict, opens the drawer and jumps to the finding', async () => {
    const api = readyProject();
    const report = healthyReport({
      passed: false,
      blockCount: 1,
      isStageGateReady: false,
      issues: [
        {
          issueId: 'check_fm:FM_INCONSISTENT:1',
          severity: 'block',
          source: 'check_fm',
          code: 'FM_INCONSISTENT',
          message: '采购协议缺少确认端',
          targetNodeId: 'evidence.contract#signed_at',
          suggestion: '补齐履约配对。',
        },
      ],
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await screen.findByLabelText('业务边界');
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    act(() =>
      api.emitArtifactStatus({
        persistenceId: 'editor',
        revision: 0,
        sourceDigest: 'disk',
        delivery: { kind: 'running' },
        acceptance: { kind: 'empty' },
        sensors: { kind: 'checked', report },
      }),
    );
    expect(await screen.findByText('需处理 1')).toBeInTheDocument();
    expect(api.calls.triggerSensors).toEqual([]);

    fireEvent.click(screen.getByTitle('展开检查结果'));
    expect(await screen.findByLabelText('模型检查结果')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    expect(screen.getByLabelText('业务总台账')).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: '定位到 采购协议缺少确认端' }),
    );

    expect(
      await screen.findByRole('textbox', { name: '业务名称' }),
    ).toHaveValue('采购协议');
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(
      within(screen.getByRole('region', { name: '字段清单' }))
        .getByRole('button', { name: 'signed_at 字段详情' })
        .closest('li'),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('focuses the pending gate when leaving or saving, and reverts only on an explicit decision', async () => {
    const api = readyProject();

    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));

    chooseOption(screen.getByLabelText('业务边界'), /商品采购/);
    await act(async () =>
      api.mcpMock.requestWrite({
        operator: 'apply_model_patch',
        rationale: '新增审计员参与方',
        patches: [
          {
            op: 'add',
            path: '/entities/-',
            value: {
              type: 'entity',
              id: 'party.auditor',
              category: 'participant',
              kind: 'party',
              name: 'Auditor',
              label: '审计员',
            },
          },
        ],
      }),
    );

    const review = await screen.findByRole('region', { name: 'MCP 修改复核' });
    expect(review).toHaveTextContent('新增审计员参与方');
    expect(review.closest('[data-region="patch-review-bar"]')).not.toBeNull();
    expect(screen.getByText('新增 1')).toBeInTheDocument();
    expect(
      await screen.findByLabelText('本次补丁新增 审计员'),
    ).toBeInTheDocument();
    const ledger = screen.getByRole('radio', { name: '总台账' });
    const delivery = screen.getByRole('button', { name: '打开交付中心' });
    fireEvent.click(ledger);
    expect(ledger).toHaveAttribute('aria-checked', 'false');
    expect(review).toHaveFocus();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(ledger).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(delivery);
    expect(screen.queryByRole('dialog', { name: '交付与导出中枢' })).toBeNull();
    expect(review).toHaveFocus();
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    expect(screen.queryByRole('dialog', { name: '交付与导出中枢' })).toBeNull();
    fireEvent.keyDown(review, { key: 'z', metaKey: true });
    fireEvent.keyDown(review, { key: 'Z', metaKey: true, shiftKey: true });
    fireEvent.keyDown(review, { key: 's', metaKey: true });
    expect(api.calls.flushPersistence).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(review).toBeInTheDocument();
    fireEvent.keyDown(review, { key: 'Backspace', metaKey: true });

    await waitFor(() => {
      expect(screen.queryByLabelText('MCP 修改复核')).toBeNull();
    });
    expect(screen.queryByLabelText('本次补丁新增 审计员')).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
    await waitFor(() =>
      expect(screen.getByLabelText('业务边界')).toHaveTextContent(/商品采购/),
    );
  });

  it('keeps an agent patch when the modeler accepts it', async () => {
    const api = readyProject();

    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await submit(input);
      api.agentMock.commitPatch(
        {
          operator: 'apply_model_patch',
          rationale: '新增审计员参与方',
          patches: [
            {
              op: 'add',
              path: '/entities/-',
              value: {
                type: 'entity',
                id: 'party.auditor',
                category: 'participant',
                kind: 'party',
                name: 'Auditor',
                label: '审计员',
              },
            },
          ],
        },
        undefined,
        input.turnId,
      );
      return result;
    };
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '新增审计员参与方' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    fireEvent.click(await screen.findByRole('button', { name: '保留修改' }));

    await waitFor(() => {
      expect(screen.queryByLabelText('AI 修改复核')).toBeNull();
    });
    expect(screen.queryByLabelText('本次补丁新增 审计员')).toBeNull();
  });

  it('returns from an open ledger or delivery hub when MCP stages a change', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    const stageFromMcp = async (name: string) => {
      await act(async () =>
        api.mcpMock.requestWrite({
          operator: 'apply_model_patch',
          rationale: name,
          patches: [{ op: 'replace', path: '/manifest/name', value: name }],
        }),
      );
      return screen.findByRole('region', { name: 'MCP 修改复核' });
    };
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    expect(screen.getByLabelText('业务总台账')).toBeVisible();
    let review = await stageFromMcp('台账期间修改');
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    fireEvent.click(within(review).getByRole('button', { name: '撤销修改' }));

    fireEvent.click(screen.getByRole('button', { name: '打开交付中心' }));
    const delivery = await screen.findByRole('dialog', {
      name: '交付与导出中枢',
    });
    review = await stageFromMcp('交付期间修改');
    expect(delivery).not.toBeInTheDocument();
    fireEvent.click(within(review).getByRole('button', { name: '保留修改' }));
    expect(api.calls.persistence).toHaveLength(1);
    expect(api.calls.persistence[0]?.document.manifest.name).toBe(
      '交付期间修改',
    );
  });

  it('opens command search on Cmd+K and can focus the canvas composer from it', async () => {
    readyProject();

    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.keyDown(window, { key: 'K', metaKey: true });

    expect(
      await screen.findByRole('dialog', { name: '快速命令' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: /画布 AI 命令/ }));

    await waitFor(() =>
      expect(screen.getByLabelText('业务场景')).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
  });

  it('jumps to a business object from the command hub', async () => {
    readyProject();

    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '采购协议' },
    });
    fireEvent.click(screen.getByRole('option', { name: /采购协议/ }));

    // Selecting a target moves the shared selection, which the inspector reads.
    expect(
      await screen.findByRole('textbox', { name: '业务名称' }),
    ).toHaveValue('采购协议');
  });

  it('returns from the ledger using the journey command', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    fireEvent.click(await screen.findByRole('option', { name: /^业务旅程/ }));
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
  });
});
