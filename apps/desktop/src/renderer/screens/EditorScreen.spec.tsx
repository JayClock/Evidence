import { chooseOption } from '@evidence/desktop-testing/select';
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
} from '@evidence/desktop-testing/story';
import { resolveStoryTraces } from '@evidence/model-core';
import {
  candidateRoute,
  forbiddenRoleDefense,
  reviewRoute,
} from '@evidence/desktop-testing/liveDelivery';
import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';
import { livePreviewOf } from '@evidence/desktop-services';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import {
  healthyReport,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  commandPatch,
  createReadyChainStoryFixture,
  readyCanvas,
  readyProject,
} from '../../../tests/editorScreenFixture';

function stubChainStep(
  story: ReturnType<typeof createDesktopStoryFixture>['stories'][number],
) {
  const first = story.steps[0]!;
  return {
    ref: `${story.id}#${first.id}`,
    routeId: `route.contract.${first.workObjectRef}`,
    entityId: first.workObjectRef,
    roleRef: first.actorRef,
    allowedRoles: [],
    method: 'POST',
    path: '/contracts',
    url: 'http://stub.evidence.invalid/contracts',
    navigation: { kind: 'entry', path: '/contracts' },
    dependencies: [],
    callback: false,
    inputs: {},
    variables: {},
    caseIds: [],
    receipt: undefined,
  } satisfies ChainSnapshot['steps'][number];
}

describe('EditorScreen', () => {
  const modelWithContextRole = () => {
    const doc = createDesktopFixture();
    doc.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: '52274570-9aa7-51d2-a06f-fa67cf76de6f',
        key: 'role.wallet',
        name: 'Escrow',
        label: '资金托管',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: 'e301632c-e502-525c-a955-e1bacf79d50e',
        key: 'role.slip',
        name: 'Escrow Voucher',
        label: '托管凭单',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
    );
    doc.relationships.push({
      type: 'relationship',
      id: '832f872c-3ff4-5930-ad4d-8f13212ad877',
      kind: 'plays_role',
      sourceRef: '52274570-9aa7-51d2-a06f-fa67cf76de6f',
      targetRef: 'e301632c-e502-525c-a955-e1bacf79d50e',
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
      sourceRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      targetRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    });
    const branch = {
      ...main,
      id: 'late',
      title: '逾期交付',
      kind: 'breach_branch' as const,
      forkedFrom: { storyId: main.id, stepId: 'step-2' },
      steps: [{ ...main.steps[2]!, activity: '记录逾期' }],
    };
    doc.stories.push(branch);
    const api = readyProject(doc);
    const { container } = render(<EditorScreen rootPath="/models/flow" />);
    await readyCanvas();
    const scope = screen.getByLabelText('业务边界');
    chooseOption(scope, /商品目录/);
    const rail = screen.getByRole('button', { name: '业务流' });
    expect(rail).toHaveTextContent('2');
    fireEvent.click(rail);
    const drawer = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    fireEvent.click(drawer.getByRole('treeitem', { name: /采购履约流/ }));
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
    fireEvent.click(drawer.getByRole('treeitem', { name: /逾期交付/ }));
    expect(scope).toHaveTextContent(/商品采购/);
    expect(line).toHaveAttribute('data-flow-role', 'breach');
    expect(
      canvas.querySelector('[data-edge-id="request-contract"]'),
    ).toHaveAttribute('data-flow-role', 'shared');
    expect(
      canvas.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      ),
    ).toHaveTextContent('从第 2 步转入');
    const row = drawer.getByRole('button', { name: /1.*记录逾期/ });
    fireEvent.focus(row);
    expect(
      within(canvas).getByRole('group', { name: '当前业务流' }),
    ).toHaveTextContent('1/1');
    fireEvent.click(row);
    fireEvent.click(rail);
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    const banner = within(canvas).getByRole('group', { name: '当前业务流' });
    expect(banner).toHaveTextContent(/逾期交付.*1\/1/);
    expect(
      within(banner).getByRole('button', { name: '上一步' }),
    ).toBeDisabled();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(banner).toHaveTextContent('1/1');
    fireEvent.keyDown(window, { key: '3', ctrlKey: true });
    const reopened = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    expect(reopened.queryByRole('treeitem', { name: /拒绝交付/ })).toBeNull();
    const node = canvas.querySelector(
      '[data-node-id="6f95bdde-3c9e-530c-a110-0eb3b699638a"]',
    )!;
    expect(node).not.toHaveTextContent('409');
    fireEvent.click(node);
    expect(banner).toHaveTextContent('1/1');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      within(canvas).getByRole('group', { name: '当前业务流' }),
    ).toBeVisible();
    expect(node).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('replaces a deleted flow with a structural walkthrough and restores the story on undo', async () => {
    const doc = createDesktopStoryFixture();
    const api = readyProject(doc);
    const { container } = render(<EditorScreen rootPath="/models/flow-edit" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '3', metaKey: true });
    const drawer = within(
      screen.getByRole('complementary', { name: '业务流' }),
    );
    fireEvent.click(drawer.getByRole('treeitem', { name: /采购履约流/ }));
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    await act(async () => {
      api.mcpMock.requestWrite(
        commandPatch(doc, {
          operator: 'delete_story',
          input: { storyId: doc.stories[0]!.id },
        }),
      );
    });
    expect(
      await drawer.findByRole('button', { name: /商品采购 · 结构走查/ }),
    ).toBeVisible();
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    const review = screen.getByLabelText('MCP 修改复核');
    expect(review).toHaveTextContent('删除故事');
    fireEvent.click(within(review).getByRole('button', { name: '保留修改' }));
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(
      await drawer.findByRole('treeitem', { name: /采购履约流/ }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      container.querySelector('[data-flow-id="procurement"]'),
    ).not.toBeNull();
  });

  it('returns from the ledger to the fitted flow after an earlier quick search reveal', async () => {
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
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '库存' },
    });
    fireEvent.click(screen.getByRole('option', { name: /库存/ }));
    const rail = screen.getByRole('button', { name: '业务流' });
    fireEvent.click(rail);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: '业务流' })).getByRole(
        'treeitem',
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
        id: '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98',
        key: 'bank',
        name: 'Escrow Agreement',
        label: '托管合同',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: '073ca38f-11e4-5b94-a582-729c8cfea130',
        key: 'bank.receipt',
        name: 'Final Payment Receipt',
        label: '尾款到账回执',
        contextRef: '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98',
      },
    );
    doc.relationships.push(
      {
        type: 'relationship',
        id: '6232c517-b11c-5025-a724-2067a5c8e3a1',
        kind: 'plays_role',
        sourceRef: '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98',
        targetRef: '52274570-9aa7-51d2-a06f-fa67cf76de6f',
        label: '资金托管',
      },
      {
        type: 'relationship',
        id: 'receipt.plays',
        kind: 'plays_role',
        sourceRef: '073ca38f-11e4-5b94-a582-729c8cfea130',
        targetRef: 'e301632c-e502-525c-a955-e1bacf79d50e',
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
    fireEvent.click(screen.getByRole('button', { name: '画布工程透视' }));
    expect(
      screen.getByRole('button', { name: '合约上下文角色化：托管合同' }),
    ).toHaveTextContent('合约上下文角色化');
    fireEvent.click(screen.getByRole('button', { name: '画布工程透视' }));
    const receipt = () =>
      container.querySelector(
        '[data-node-id="073ca38f-11e4-5b94-a582-729c8cfea130"]',
      );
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

  it('asks AI to expand an unbound context role without writing a contract', async () => {
    const doc = modelWithContextRole();
    const api = readyProject(doc);
    render(<EditorScreen rootPath="/models/expand" />);
    const role = await screen.findByRole('button', { name: /^资金托管（/ });
    fireEvent.click(role);
    const intents = within(screen.getByRole('group', { name: 'AI 意图' }));
    fireEvent.click(intents.getByRole('button', { name: '展开合约上下文' }));
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: {
          kind: 'entities',
          nodeIds: ['52274570-9aa7-51d2-a06f-fa67cf76de6f'],
          inquiry: 'trace',
        },
        text: expect.stringContaining('外部协作约定'),
      }),
    );
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.contextMenu(role);
    expect(
      within(
        await screen.findByRole('menu', { name: '资金托管的操作' }),
      ).queryByRole('menuitem', { name: /合约上下文/ }),
    ).toBeNull();
  });

  it('keeps the selected object on the fulfillment canvas below 35% zoom', async () => {
    preferReducedMotion();
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector(
      '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
    )!;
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
    const toggle = screen.getByRole('button', { name: '画布工程透视' });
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
        '.react-flow__node[data-id="6f95bdde-3c9e-530c-a110-0eb3b699638a"]',
      )!.style.transform;
    const initialPosition = confirmationPosition();
    expect(initialPosition).toContain('translate(');
    const world = () =>
      container.querySelector('.react-flow__viewport') as HTMLElement;
    fireEvent.keyDown(window, { key: '0', metaKey: true });
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));
    fireEvent.click(
      container.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      )!,
    );
    expect(screen.queryByRole('button', { name: /拓扑图/ })).toBeNull();
    await waitFor(() =>
      expect(
        container.querySelector(
          '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
        ),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(world().style.transform).toContain('scale(1)');
    const ledger = screen.getByRole('radio', { name: '总台账' });
    fireEvent.click(ledger);
    await screen.findByLabelText('业务总台账');
    fireEvent.click(screen.getByRole('radio', { name: '画布' }));
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));
    expect(confirmationPosition()).toBe(initialPosition);
    expect(
      container.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      ),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('returns from delivery over the ledger and dispatches a global acceptance intent', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    fireEvent.click(screen.getByRole('button', { name: '打开交付中心' }));
    const hub = within(screen.getByRole('dialog', { name: '交付中枢' }));
    fireEvent.click(hub.getByRole('button', { name: 'AI 生成验收场景' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('radio', { name: '画布', checked: true }),
    ).toBeVisible();
    expect(
      await screen.findByRole('region', { name: '画布 AI 对话' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: { kind: 'canvas' },
        text: expect.stringContaining('端到端主流程'),
      }),
    );
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('remembers the canvas lens across restarts and keeps inspection and diagnostics in place', async () => {
    const api = readyProject();
    const editor = <EditorScreen rootPath="/models/procurement" />;
    const { container, unmount } = render(editor);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    fireEvent.mouseDown(screen.getByRole('tab', { name: '对象属性' }), {
      button: 0,
    });
    const surfaces = () =>
      ['canvas-viewport', 'right-inspector'].map(
        (region) => container.querySelector(`[data-region="${region}"]`)!,
      );
    const accent = '.bg-dev-accent[data-evidence-capture-hide]';
    for (const surface of surfaces()) {
      expect(surface).toHaveClass('bg-background');
      expect(surface.querySelector(accent)).not.toBeInTheDocument();
    }
    const lens = () => screen.getByRole('button', { name: '画布工程透视' });
    expect(lens()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(lens()).toHaveAttribute('aria-pressed', 'true');
    for (const surface of surfaces()) {
      expect(surface).toHaveClass('bg-canvas-dev-bg');
      expect(surface.querySelector(accent)).toHaveClass('h-0.5');
    }
    expect(screen.getByRole('region', { name: '链式联调' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '字段清单' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('模型检查结果')).toBeVisible();
    await expect(api.settings.getAppPreferences()).resolves.toMatchObject({
      data: { preferences: { canvasLens: 'engineering' } },
    });
    unmount();
    render(editor);
    await readyCanvas();
    await waitFor(() => expect(lens()).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(lens());
    await expect(api.settings.getAppPreferences()).resolves.toMatchObject({
      data: { preferences: { canvasLens: 'business' } },
    });
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('opens diagnostics and delivery directly and preserves the selected object', async () => {
    const api = readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/workspace" />);
    await readyCanvas();
    const selected = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(selected);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('基础检查');
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    expect(screen.getByLabelText('模型检查结果')).toBeVisible();
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    const hub = screen.getByRole('dialog', { name: '交付中枢' });
    fireEvent.keyDown(hub, { key: 'Escape' });
    await waitFor(() => expect(hub).not.toBeInTheDocument());
    expect(selected).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('shows a candidate contract during structural walkthrough without starting a session', async () => {
    const api = readyProject();
    const route = reviewRoute('candidate-request', 'request', {
      entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      path: '/delivery-requests',
    });
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => {
        const analysis = await livePreviewOf(input);
        return {
          success: true,
          analysis: {
            ...analysis,
            reviewRoutes: analysis.reviewRoutes.filter(
              ({ entityRef }) => entityRef !== route.entityRef,
            ),
            candidateRoutes: [candidateRoute(route, false)],
          },
        };
      },
    );
    const start = vi.spyOn(api.chainDebug, 'startSession');
    const { container } = render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    expect(
      await screen.findByRole('region', { name: '业务故事' }),
    ).toBeVisible();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    const drawer = within(screen.getByRole('region', { name: '链式联调' }));
    const contract = within(
      await drawer.findByRole('tabpanel', { name: '契约' }),
    );
    expect(
      container.querySelector('[aria-label="业务故事"]'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: '业务步骤详情' }),
    ).not.toBeInTheDocument();
    expect(contract.getByText(route.path)).toBeVisible();
    expect(contract.getByText('候选接口 · 未勾选导出')).toBeVisible();
    fireEvent.click(
      contract.getByRole('button', { name: '在交付中心审阅并勾选' }),
    );
    fireEvent.keyDown(screen.getByRole('dialog', { name: '交付中枢' }), {
      key: 'Escape',
    });
    fireEvent.keyDown(drawer.getByRole('tab', { name: '正向联调' }), {
      key: 'Enter',
    });
    fireEvent.click(drawer.getByRole('button', { name: 'AI 生成验收场景' }));
    await waitFor(() =>
      expect(api.calls.prompt[0]?.text).toContain('create_story'),
    );
    expect(
      drawer.queryByRole('button', { name: '重置会话' }),
    ).not.toBeInTheDocument();
    expect(drawer.queryByRole('alert')).not.toBeInTheDocument();
    expect(start).not.toHaveBeenCalled();
  });

  it.each(['modeling', 'example'] as const)(
    'guides a zero-prefix story through its %s gap without starting a session',
    async (category) => {
      const document = createReadyChainStoryFixture();
      const story = document.stories[0]!;
      const first = story.steps[0]!;
      delete first.asOf;
      if (category === 'modeling') {
        const entity = document.entities.find(
          ({ id }) => id === first.workObjectRef,
        )!;
        entity.attributes = entity.attributes?.filter(
          ({ timeRole }) => !timeRole,
        );
      }
      const api = readyProject(document);
      vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
        async (input) => ({
          success: true,
          analysis: await livePreviewOf(input),
        }),
      );
      const start = vi.spyOn(api.chainDebug, 'startSession');
      render(
        <AiConfigurationProvider>
          <EditorScreen rootPath="/models/procurement" />
        </AiConfigurationProvider>,
      );
      await readyCanvas();
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      const drawer = within(screen.getByRole('region', { name: '链式联调' }));
      expect(
        await drawer.findByRole('tabpanel', { name: '契约' }),
      ).toBeVisible();
      expect(
        drawer.getByRole('combobox', { name: '联调业务流' }),
      ).toHaveTextContent('0/3 待补齐');
      expect(drawer.getByRole('status')).toHaveTextContent('已就绪 0 / 3 步');
      expect(
        drawer.queryByRole('button', { name: /配置联调环境/ }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      fireEvent.keyDown(drawer.getByRole('tab', { name: '负向用例' }), {
        key: 'Enter',
      });
      if (category === 'modeling') {
        fireEvent.click(
          await drawer.findByRole('button', {
            name: '退出透视并聚焦第 1 步澄清',
          }),
        );
        expect(
          screen.getByRole('button', { name: '画布工程透视' }),
        ).toHaveAttribute('aria-pressed', 'false');
        expect(
          await screen.findByRole('article', { name: '业务单据' }),
        ).toHaveTextContent('采购协议');
      } else {
        fireEvent.click(
          drawer.getByRole('button', { name: '拟定演练数据（推进至第 3 步）' }),
        );
        await waitFor(() =>
          expect(api.calls.prompt[0]?.focus).toMatchObject({
            kind: 'canvas',
            rehearsal: { flowId: story.id, fromStep: 1, toStep: 3 },
          }),
        );
      }
      expect(start).not.toHaveBeenCalled();
    },
  );

  it('inspects a step past the frontier and runs the previous compiled step on demand', async () => {
    const document = createReadyChainStoryFixture();
    const story = document.stories[0]!;
    delete story.steps[1]!.asOf;
    const api = readyProject(document);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    const step = stubChainStep(story);
    const start = vi.spyOn(api.chainDebug, 'startSession').mockResolvedValue({
      flowId: story.id,
      steps: [step],
      caseReceipts: {},
    });
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const drawer = within(screen.getByRole('region', { name: '链式联调' }));
    expect(
      await drawer.findByRole('tabpanel', { name: '正向联调' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    expect(drawer.getByRole('tabpanel', { name: '契约' })).toHaveTextContent(
      '已导出契约',
    );
    expect(drawer.getByRole('status')).toHaveTextContent(
      '已就绪 1 / 3 步，当前步骤位于验收前沿之后',
    );
    expect(
      drawer.queryByRole('button', { name: /配置联调环境/ }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(drawer.getByRole('tab', { name: '正向联调' }), {
      key: 'Enter',
    });
    fireEvent.click(drawer.getByRole('button', { name: '聚焦前沿第 2 步' }));
    expect(drawer.getByRole('tabpanel', { name: '契约' })).toHaveTextContent(
      '只读',
    );
    fireEvent.keyDown(drawer.getByRole('tab', { name: '负向用例' }), {
      key: 'Enter',
    });
    fireEvent.click(drawer.getByRole('button', { name: '切到前沿前一步联调' }));
    const forward = within(drawer.getByRole('tabpanel', { name: '正向联调' }));
    fireEvent.keyDown(forward.getByRole('button', { name: '▶ 运行' }), {
      key: 'Enter',
      metaKey: true,
    });
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ stepRef: step.ref }),
      ),
    );
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('switches and edits the chain target from the right drawer', async () => {
    const document = createReadyChainStoryFixture();
    const api = readyProject(document);
    const story = document.stories[0]!;
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    api.chainDebug.startSession = vi.fn(async () => ({
      flowId: story.id,
      steps: [stubChainStep(story)],
      caseReceipts: {},
    }));
    api.chainDebug.stopSession = vi.fn(async () => undefined);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const drawer = within(screen.getByRole('region', { name: '链式联调' }));
    const openConfig = async (target: string) => {
      const environment = await drawer.findByRole('button', {
        name: `配置联调环境：${target}`,
      });
      // jsdom does not implement the native dialog methods.
      const dialog = drawer.getByRole<HTMLDialogElement>('dialog', {
        hidden: true,
      });
      dialog.showModal = () => {
        dialog.open = true;
      };
      dialog.close = () => {
        dialog.open = false;
      };
      fireEvent.click(environment);
      expect(
        drawer.getByRole('dialog', { name: '联调环境配置' }),
      ).toBeVisible();
      return within(dialog);
    };
    let config = await openConfig('内置 Stub');
    expect(config.getByRole('radio', { name: '内置 Stub' })).toBeChecked();
    fireEvent.click(config.getByRole('radio', { name: '真实后端' }));
    const baseUrl = () => config.getByLabelText('基础 URL');
    const mapping = () => config.getByLabelText(/上下文映射/);
    const save = () => config.getByRole('button', { name: '保存环境配置' });
    fireEvent.change(baseUrl(), {
      target: { value: 'https://test.example/?secret=1' },
    });
    fireEvent.click(save());
    expect(config.getByRole('alert')).toHaveTextContent('请输入不带凭证');
    expect(api.chainDebug.startSession).toHaveBeenCalledTimes(1);

    const url = 'https://test.example/api';
    const stubMap = { [document.stories[0]!.primaryContextRef]: null };
    fireEvent.change(baseUrl(), { target: { value: url } });
    fireEvent.change(mapping(), { target: { value: JSON.stringify(stubMap) } });
    fireEvent.click(save());
    await waitFor(() =>
      expect(api.chainDebug.startSession).toHaveBeenLastCalledWith(
        expect.objectContaining({
          target: { mode: 'backend', baseUrl: url, stubMap },
        }),
      ),
    );
    config = await openConfig(url);
    expect(config.getByRole('radio', { name: '真实后端' })).toBeChecked();
    expect(baseUrl()).toHaveValue(url);
    expect(mapping()).toHaveValue(JSON.stringify(stubMap, null, 2));
    const updatedUrl = 'https://other-test.example';
    fireEvent.change(baseUrl(), { target: { value: updatedUrl } });
    fireEvent.click(config.getByRole('button', { name: '取消' }));
    config = await openConfig(url);
    expect(baseUrl()).toHaveValue(url);
    fireEvent.change(baseUrl(), { target: { value: updatedUrl } });
    fireEvent.click(save());

    config = await openConfig(updatedUrl);
    fireEvent.click(config.getByRole('radio', { name: '内置 Stub' }));
    fireEvent.click(save());
    expect(
      await drawer.findByRole('button', { name: '配置联调环境：内置 Stub' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(api.chainDebug.startSession).toHaveBeenLastCalledWith(
        expect.objectContaining({ target: { mode: 'stub' } }),
      ),
    );
  });

  it('runs a ready node and runs a negative case from its separate tab', async () => {
    const document = createReadyChainStoryFixture();
    const api = readyProject(document);
    const story = document.stories[0]!;
    const request = story.steps[1]!;
    const stepRef = `${story.id}#${request.id}`;
    const routeId = `route.request.${request.workObjectRef}`;
    const caseId = forbiddenRoleDefense.id;
    const receipt: CallReceipt = {
      id: 'demo/1',
      flow: story.id,
      tier: 'happy',
      name: stepRef,
      method: 'POST',
      url: 'http://stub.evidence.invalid/requests',
      status: 201,
      expectedStatus: 201,
      passed: true,
      skipped: false,
      errored: false,
      durationMs: 5,
      assertions: [
        { path: 'status', expected: 201, actual: 201, passed: true },
      ],
      captures: { requestId: 'req-1' },
      navigation: [],
      body: { id: 'response-1' },
    };
    const snapshot: ChainSnapshot = {
      flowId: story.id,
      steps: [
        {
          ref: stepRef,
          routeId,
          entityId: request.workObjectRef,
          roleRef: request.actorRef,
          allowedRoles: [{ ref: request.actorRef, label: '卖方' }],
          method: 'POST',
          path: '/requests',
          url: receipt.url,
          navigation: { kind: 'entry', path: '/requests' },
          dependencies: [],
          callback: false,
          inputs: {},
          variables: {},
          caseIds: [caseId],
          receipt: undefined,
        },
      ],
      caseReceipts: {},
    };
    api.chainDebug.startSession = vi.fn(async () => snapshot);
    api.chainDebug.stopSession = vi.fn(async () => undefined);
    api.chainDebug.resetSession = vi.fn(async () => snapshot);
    api.chainDebug.invoke = vi.fn(async (input) =>
      input.caseId
        ? {
            receipt: {
              ...receipt,
              status: 500,
              expectedStatus: 403,
              passed: false,
            },
            snapshot: {
              ...snapshot,
              caseReceipts: {
                [caseId]: {
                  ...receipt,
                  status: 500,
                  expectedStatus: 403,
                  passed: false,
                },
              },
            },
          }
        : {
            receipt,
            snapshot: {
              ...snapshot,
              steps: [{ ...snapshot.steps[0]!, receipt }],
            },
          },
    );
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => {
        const analysis = await livePreviewOf(input);
        return {
          success: true,
          analysis: {
            ...analysis,
            reviewRoutes: [
              ...analysis.reviewRoutes.filter(({ id }) => id !== routeId),
              reviewRoute(routeId, 'request', {
                path: '/requests',
                allowedPartyRoleRefs: [request.actorRef],
                allowedCallbackRoleRefs: [story.steps[2]!.actorRef],
                fields: [
                  {
                    name: 'quantity',
                    label: '交付数量',
                    required: true,
                    reason: 'caller',
                    valueType: 'int',
                    meaning: '',
                  },
                ],
                derived: [
                  {
                    name: 'total',
                    label: '总额',
                    required: true,
                    reason: 'derived',
                    valueType: 'int',
                    meaning: '',
                    ruleRef: 'derive.total',
                  },
                ],
              }),
            ],
            preview: {
              ...analysis.preview,
              negativeDefenses: { [routeId]: [forbiddenRoleDefense] },
            },
          },
        };
      },
    );
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    await waitFor(() =>
      expect(
        container.querySelector('[data-chain-status="ready"]'),
      ).toBeVisible(),
    );
    const canvas = within(
      container.querySelector<HTMLElement>('[data-region="canvas-viewport"]')!,
    );
    fireEvent.click(canvas.getByRole('button', { name: '▶ 运行' }));
    expect(screen.getByRole('button', { name: '工程图例' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /导出 (?:\.bru|Arazzo)/ }),
    ).toBeNull();
    const drawer = within(screen.getByRole('region', { name: '链式联调' }));
    expect(await drawer.findByText('201 · 5 ms')).toBeVisible();
    expect(drawer.getByRole('tabpanel', { name: '响应体' })).toHaveTextContent(
      'response-1',
    );
    fireEvent.keyDown(drawer.getByRole('tab', { name: /断言与漂移/ }), {
      key: 'Enter',
    });
    expect(drawer.getByRole('list', { name: '断言结果' })).toHaveTextContent(
      'status：预期 201，实际 201',
    );
    fireEvent.keyDown(drawer.getByRole('tab', { name: /捕获变量/ }), {
      key: 'Enter',
    });
    expect(drawer.getByRole('table', { name: '已捕获变量' })).toHaveTextContent(
      'req-1',
    );
    fireEvent.keyDown(drawer.getByRole('tab', { name: '负向用例 (1)' }), {
      key: 'Enter',
    });
    expect(drawer.queryByRole('tabpanel', { name: '正向联调' })).toBeNull();
    fireEvent.click(drawer.getByRole('button', { name: '▶ 运行全部' }));
    expect(await drawer.findByText('500 · 5 ms')).toBeVisible();
    expect(
      drawer.getByRole('status', { name: '负向用例统计' }),
    ).toHaveTextContent('失败 1');
    expect(api.chainDebug.invoke).toHaveBeenLastCalledWith(
      expect.objectContaining({ caseId, stepRef }),
    );
    fireEvent.click(drawer.getByRole('button', { name: '重置会话' }));
    await waitFor(() => expect(drawer.queryByText('500 · 5 ms')).toBeNull());
    expect(api.chainDebug.resetSession).toHaveBeenCalledWith(
      vi.mocked(api.chainDebug.startSession).mock.calls[0]![0].id,
    );
    fireEvent.keyDown(drawer.getByRole('tab', { name: '正向联调' }), {
      key: 'Enter',
    });
    expect(drawer.getByText('尚未运行')).toBeVisible();
    fireEvent.keyDown(drawer.getByRole('tab', { name: '契约' }), {
      key: 'Enter',
    });
    const contract = within(drawer.getByRole('tabpanel', { name: '契约' }));
    expect(contract.getByText('调用角色').nextElementSibling).toHaveTextContent(
      document.entities.find(({ id }) => id === request.actorRef)!.label,
    );
    expect(
      contract.getByText('回调委托角色').nextElementSibling,
    ).toHaveTextContent(
      document.entities.find(({ id }) => id === story.steps[2]!.actorRef)!
        .label,
    );
    expect(contract.getByRole('row', { name: /quantity/ })).toHaveTextContent(
      '必填',
    );
    expect(contract.getByRole('row', { name: /total/ })).toHaveTextContent(
      '服务端派生',
    );
    expect(contract.queryByRole('textbox')).toBeNull();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    await waitFor(() =>
      expect(api.chainDebug.stopSession).toHaveBeenCalledTimes(1),
    );
    expect(screen.queryByRole('region', { name: '链式联调' })).toBeNull();
  });

  it.each([
    { entry: 'canvas', outcome: 'passed' },
    { entry: 'drawer', outcome: 'failed' },
    { entry: 'drawer', outcome: 'missing link' },
  ])(
    'runs a locked step from the $entry and handles $outcome',
    async ({ entry, outcome }) => {
      const document = createReadyChainStoryFixture();
      const api = readyProject(document);
      vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
        async (input) => ({
          success: true,
          analysis: await livePreviewOf(input),
        }),
      );
      const story = document.stories[0]!;
      const [contract, request, confirmation] = story.steps;
      const alternateRole = request!.actorRef;
      const origin = 'http://stub.evidence.invalid';
      const makeStep = (
        modelStep: (typeof story.steps)[number],
        path: string,
        overrides: Partial<ChainSnapshot['steps'][number]> = {},
      ): ChainSnapshot['steps'][number] => ({
        ref: `${story.id}#${modelStep.id}`,
        routeId: `route.${modelStep.workObjectRef}`,
        entityId: modelStep.workObjectRef,
        roleRef: modelStep.actorRef,
        allowedRoles: [{ ref: modelStep.actorRef, label: '默认角色' }],
        method: 'POST',
        path,
        url: `${origin}${path}`,
        navigation: { kind: 'entry', path },
        dependencies: [],
        callback: false,
        inputs: {},
        variables: {},
        caseIds: [],
        receipt: undefined,
        ...overrides,
      });
      const root = makeStep(contract!, '/contracts', {
        dependencies: ['seed'],
      });
      const audit = makeStep(contract!, '/audit', { ref: `${story.id}#audit` });
      const unrelated = makeStep(contract!, '/unrelated', {
        ref: `${story.id}#unrelated`,
      });
      const upstream = makeStep(request!, '/requests', {
        dependencies: [root.ref],
        navigation: {
          kind: 'follow-hal',
          fromStepRef: root.ref,
          rel: 'request',
        },
      });
      const target = makeStep(
        confirmation!,
        '/requests/{requestId}/confirmations',
        {
          variables: {
            requestId: {
              capture: 'request',
              ref: upstream.ref,
              path: '$.id',
              value: 'req-7',
            },
            warehouseId: {
              capture: 'warehouse',
              ref: 'seed',
              path: '$.warehouseId',
              value: 'warehouse-2',
            },
          },
          allowedRoles: [
            { ref: confirmation!.actorRef, label: '默认角色' },
            { ref: alternateRole, label: '备选角色' },
          ],
          dependencies: [audit.ref, upstream.ref],
          navigation: {
            kind: 'follow-hal',
            fromStepRef: upstream.ref,
            rel: 'confirm',
          },
          url: undefined,
        },
      );
      const later = makeStep(confirmation!, '/later', {
        ref: `${story.id}#later`,
        dependencies: [target.ref],
        navigation: { kind: 'follow-location', fromStepRef: target.ref },
        url: undefined,
      });
      const receiptOf = (step: typeof root, passed = true): CallReceipt => ({
        id: step.ref,
        flow: story.id,
        tier: 'happy',
        name: step.ref,
        method: step.method,
        url: `${origin}${step.path}`,
        status: passed ? 201 : 500,
        expectedStatus: 201,
        passed,
        skipped: false,
        errored: false,
        durationMs: 5,
        assertions: passed
          ? []
          : [
              { path: 'status', expected: 201, actual: 500, passed: false },
              {
                path: 'response.schema',
                expected: true,
                actual: false,
                passed: false,
              },
            ],
        ...(!passed && {
          driftIssues: [
            {
              type: 'type_mismatch',
              path: '/id',
              message: 'expected an id',
              keyword: 'type',
            },
          ],
        }),
        captures: {},
        navigation: [],
        body:
          step.ref === upstream.ref
            ? { private: 'upstream-response' }
            : undefined,
      });
      let snapshot: ChainSnapshot = {
        flowId: story.id,
        steps: [
          { ...root, receipt: receiptOf(root) },
          audit,
          unrelated,
          upstream,
          target,
          later,
        ],
        caseReceipts: {},
      };
      const initialSnapshot = snapshot;
      api.chainDebug.startSession = vi.fn(async () => snapshot);
      api.chainDebug.stopSession = vi.fn(async () => undefined);
      api.chainDebug.resetSession = vi.fn(
        async () => (snapshot = initialSnapshot),
      );
      const invoke = vi.fn<typeof api.chainDebug.invoke>(
        async ({ stepRef }) => {
          const invoked = snapshot.steps.find(({ ref }) => stepRef === ref)!;
          expect(invoked.url).toBeDefined();
          const receipt = receiptOf(
            invoked,
            stepRef !== upstream.ref || outcome !== 'failed',
          );
          snapshot = {
            ...snapshot,
            steps: snapshot.steps.map((step) => {
              if (step.ref === stepRef) return { ...step, receipt };
              if (
                stepRef === upstream.ref &&
                step.ref === target.ref &&
                outcome === 'passed'
              )
                return { ...step, url: `${origin}${step.path}` };
              return step;
            }),
          };
          return { receipt, snapshot };
        },
      );
      api.chainDebug.invoke = invoke;
      const { container } = render(
        <EditorScreen rootPath="/models/procurement" />,
      );
      await readyCanvas();
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      const canvas = within(
        container.querySelector<HTMLElement>(
          '[data-region="canvas-viewport"]',
        )!,
      );
      const drawer = within(screen.getByRole('region', { name: '链式联调' }));
      const lockedRun = await canvas.findByRole('button', {
        name: '▶ 运行至此',
      });
      if (entry === 'drawer') {
        fireEvent.click(
          canvas.getByRole('button', { name: '交付确认（履约确认）' }),
        );
        expect(
          drawer.getByRole('button', { name: /来源接口：POST 交付请求/ }),
        ).toHaveAccessibleName(/等待上游链接/);
      }
      const run =
        entry === 'canvas'
          ? lockedRun
          : drawer.getByRole('button', { name: '▶ 运行至此' });
      expect(run).toBeEnabled();
      fireEvent.click(run);

      const invokedRefs = () =>
        invoke.mock.calls.map(([{ stepRef }]) => stepRef);
      if (outcome === 'passed') {
        expect(await drawer.findByText('201 · 5 ms')).toBeVisible();
        expect(invokedRefs()).toEqual([audit.ref, upstream.ref, target.ref]);
        fireEvent.click(drawer.getByRole('button', { name: '默认角色' }));
        chooseOption(
          drawer.getByRole('combobox', { name: '调用身份' }),
          '备选角色',
        );
        fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
        fireEvent.keyDown(drawer.getByRole('combobox', { name: '调用身份' }), {
          key: 'Enter',
          ctrlKey: true,
        });
        expect(invokedRefs()).toEqual([audit.ref, upstream.ref, target.ref]);
        fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
        const rerun = drawer.getByRole('button', { name: '↻ 重跑' });
        rerun.focus();
        fireEvent.keyDown(rerun, { key: 'Enter', ctrlKey: true });
        await waitFor(() =>
          expect(drawer.getByRole('button', { name: '↻ 重跑' })).toBeEnabled(),
        );
        expect(invokedRefs()).toEqual([
          audit.ref,
          upstream.ref,
          target.ref,
          target.ref,
        ]);
        expect(invoke).toHaveBeenLastCalledWith(
          expect.objectContaining({
            stepRef: target.ref,
            roleRef: alternateRole,
          }),
        );
        expect(drawer.getByLabelText('请求 URL')).toHaveTextContent(
          '/requests/req-7/confirmations',
        );
        fireEvent.keyDown(drawer.getByRole('tab', { name: '变量 (2)' }), {
          key: 'Enter',
        });
        const variables = within(
          drawer.getByRole('table', { name: '请求变量' }),
        );
        expect(
          variables.getByRole('row', { name: /requestId/ }),
        ).toHaveTextContent('上游接口捕获');
        expect(
          variables.getByRole('row', { name: /warehouseId/ }),
        ).toHaveTextContent('领域种子');
        expect(drawer.queryByText(/upstream-response/)).toBeNull();
        fireEvent.click(
          variables.getByRole('button', { name: 'POST 交付请求' }),
        );
        expect(
          drawer.getByRole('tabpanel', { name: '响应体' }),
        ).toHaveTextContent('upstream-response');
        fireEvent.click(
          canvas.getByRole('button', { name: '交付确认（履约确认）' }),
        );
        fireEvent.click(
          drawer.getByRole('button', { name: /来源接口：POST 交付请求/ }),
        );
        expect(drawer.getByLabelText('请求 URL')).toHaveTextContent(
          '/requests',
        );
        fireEvent.click(
          canvas.getByRole('button', { name: '交付确认（履约确认）' }),
        );
        fireEvent.click(drawer.getByRole('button', { name: '重置会话' }));
        await waitFor(() =>
          expect(
            drawer.getByRole('button', { name: '默认角色' }),
          ).toBeVisible(),
        );
        expect(drawer.getByText('尚未运行')).toBeVisible();
      } else {
        if (outcome === 'failed') {
          expect(await drawer.findByText('500 · 5 ms')).toBeVisible();
          expect(drawer.getByText('OpenAPI 3.1 · 1 项漂移')).toBeVisible();
          fireEvent.keyDown(
            drawer.getByRole('tab', { name: /断言与漂移\s*0\/2/ }),
            { key: 'Enter' },
          );
          expect(
            drawer.getByRole('list', { name: 'OpenAPI 漂移' }),
          ).toHaveTextContent('expected an id');
          expect(
            drawer.getByRole('list', { name: '断言结果' }),
          ).toHaveTextContent('status：预期 201，实际 500');
          expect(drawer.getByLabelText('请求 URL')).toHaveTextContent(
            '/requests',
          );
        } else {
          expect(await drawer.findByRole('alert')).toHaveTextContent(
            `${target.ref}：未发现可用的上游链接`,
          );
        }
        expect(invokedRefs()).toEqual([audit.ref, upstream.ref]);
      }
    },
  );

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
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).not.toBeNull();
    expect(screen.getByText('业务对象 8')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: '业务故事' }),
    ).toBeInTheDocument();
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

    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });
    const stage = screen
      .getByLabelText('业务边界')
      .closest('[data-region="workspace-stage"]');
    expect(stage).toContainElement(
      await screen.findByLabelText('模型检查结果'),
    );
    expect(
      screen.getByRole('region', { name: '业务故事' }),
    ).not.toContainElement(screen.getByLabelText('模型检查结果'));
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });
    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
  });

  it('opens a rule-counterexample authoring prompt from a coverage finding', async () => {
    const model = createDesktopStoryFixture();
    const request = model.stories[0]!.steps[1]!;
    const api = readyProject(model);
    api.story.load = async ({ preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(model), preferredFlowId);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    act(() =>
      api.emitArtifactStatus({
        persistenceId: 'editor',
        revision: 0,
        sourceDigest: 'disk',
        delivery: { kind: 'running' },
        acceptance: { kind: 'empty' },
        sensors: {
          kind: 'checked',
          report: healthyReport({
            infoCount: 1,
            issues: [
              {
                issueId: 'deadline',
                severity: 'info',
                source: 'audit_negative_coverage',
                code: 'NEGATIVE_GUARD_UNCOVERED',
                targetNodeId: request.workObjectRef,
                title: '交付规则缺少拒收反例',
                message: '用正向故事步骤验证 CEL 拒收。',
                suggestion: '补充规则反例',
                negativeCoverage: { ruleRef: 'rule.delivery-guard' },
              },
            ],
          }),
        },
      }),
    );
    fireEvent.keyDown(window, { code: 'KeyX', altKey: true });
    fireEvent.click(
      await screen.findByRole('button', { name: '补充规则反例' }),
    );
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: { kind: 'entities', nodeIds: [request.workObjectRef] },
        text: expect.stringContaining('rule.delivery-guard'),
      }),
    );
    expect(screen.queryByLabelText('模型检查结果')).toBeNull();
  });

  it('collapses and reopens the inspector without a tab switch', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    const pane = screen.getByRole('region', { name: '业务故事' });
    expect(
      within(pane).getByRole('heading', { name: '故事剧情与步骤' }),
    ).toBeVisible();

    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(pane).toHaveAttribute('inert');
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(pane).not.toHaveAttribute('inert');
    expect(pane).toHaveTextContent('故事剧情与步骤');
  });

  it('keeps the inspector collapsed across a lens switch and opens it only on explicit inspection', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(container.querySelector('[aria-label="业务故事"]')).toHaveAttribute(
      'inert',
    );
    const inspector = () =>
      container.querySelector('[data-region="right-inspector"]');
    const stage = container.querySelector('[data-panel-id="center-stage"]')!;
    const before = stage.getAttribute('style');
    fireEvent.click(screen.getByRole('button', { name: '画布工程透视' }));
    expect(inspector()).toHaveAttribute('inert');
    expect(
      container.querySelector('[aria-label="业务故事"]'),
    ).not.toBeInTheDocument();
    expect(stage.getAttribute('style')).toBe(before);
    const request = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(request);
    expect(request).toHaveAttribute('aria-pressed', 'true');
    expect(inspector()).not.toHaveAttribute('inert');
    expect(screen.getByRole('region', { name: '链式联调' })).toBeVisible();
  });

  it('returns keyboard focus to the selected node without clearing selection', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector<HTMLElement>(
      '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
    )!;
    fireEvent.click(node);
    fireEvent.mouseDown(screen.getByRole('tab', { name: '对象属性' }), {
      button: 0,
    });
    const pane = screen.getByRole('region', { name: '采购协议' });
    const back = within(pane).getByRole('button', { name: '返回画布' });
    back.focus();
    fireEvent.click(back);
    expect(node).toHaveFocus();
    expect(node).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches the ledger and still opens rail tools with Mod+1, Mod+2 and Mod+3', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(await screen.findByLabelText('业务总台账')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.queryByLabelText('业务总台账')).toBeNull();

    fireEvent.keyDown(window, { key: '2', metaKey: true });
    expect(await screen.findByLabelText('模型检查结果')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: '3', metaKey: true });
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
  });

  it('keeps scope and view mode out of the document and undo history', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    chooseOption(screen.getByLabelText('业务边界'), /商品目录/);
    fireEvent.click(screen.getByRole('button', { name: '画布工程透视' }));
    const world = container.querySelector(
      '.react-flow__viewport',
    ) as HTMLElement;
    const beforeKeys = world.style.transform;
    fireEvent.keyDown(screen.getByLabelText('业务边界'), { key: '+' });
    expect(world.style.transform).toBe(beforeKeys);
    await waitFor(() =>
      expect(
        container.querySelector(
          '[data-node-id="5afa0590-beb3-53e9-a423-4578e2f61936"]',
        ),
      ).toHaveStyle({ height: '64px' }),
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
      container.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      ),
    ).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '交付请求' },
    });
    fireEvent.click(screen.getByRole('option', { name: /交付请求/ }));
    expect(screen.getByLabelText('业务边界')).toHaveTextContent('全部');
    expect(
      container.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      ),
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
          contexts: [
            {
              id: 'e0d0675e-06b3-5915-af89-0107287723fe',
              name: '商品采购',
              kind: 'fulfillment',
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
                    contextId: 'e0d0675e-06b3-5915-af89-0107287723fe',
                    contractRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
                    label: '商品采购',
                    isEntry: true,
                    preContractContextIds: [],
                    dependsOnContextIds: [],
                  },
                ],
                candidateRoutes: [
                  candidateRoute(
                    reviewRoute('sign', 'sign', { summary: '签署采购协议' }),
                  ),
                ],
                reviewRoutes: [
                  reviewRoute(
                    'route.sign.35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
                    'sign',
                    {
                      entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
                      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
                      contractRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',

                      summary: '签署采购协议',
                    },
                  ),
                ],
              },
            }
          : result;
      });
    render(<EditorScreen rootPath="/models/procurement" />);

    await readyCanvas();
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });

    const hub = await screen.findByRole('dialog', { name: '交付中枢' });
    expect(
      await within(hub).findByRole('table', { name: 'API 候选清单' }),
    ).toHaveTextContent('签署采购协议');
    expect(
      within(hub).getByRole('tab', { name: 'API 候选清单', selected: true }),
    ).toBeVisible();
    expect(preview).toHaveBeenCalledExactlyOnceWith({
      rootPath: '/models/procurement',
      revision: 1,
      baseDocument: expect.any(Object),
      document: expect.any(Object),
    });
    fireEvent.mouseDown(within(hub).getByRole('tab', { name: '上下文边界' }), {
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
    expect(screen.queryByRole('dialog', { name: '交付中枢' })).toBeNull();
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
      name: '交付中枢',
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
          targetNodeId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a#signed_at',
          suggestion: '补齐履约配对。',
        },
      ],
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await screen.findByLabelText('业务边界');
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
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(screen.getByRole('region', { name: '链式联调' })).toBeVisible();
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
      screen.queryByRole('region', { name: '链式联调' }),
    ).not.toBeInTheDocument();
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

    chooseOption(screen.getByLabelText('业务边界'), /商品采购/);
    await act(async () =>
      api.mcpMock.requestWrite(
        commandPatch(
          createDesktopFixture(),
          {
            operator: 'create_entities',
            input: {
              entities: [
                {
                  type: 'entity',
                  category: 'participant',
                  kind: 'party',
                  key: 'party.auditor',
                  contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
                  name: 'Auditor',
                  label: '审计员',
                },
              ],
            },
          },
          '新增审计员参与方',
        ),
      ),
    );

    const review = await screen.findByRole('region', { name: 'MCP 修改复核' });
    expect(review).toHaveTextContent('创建业务对象');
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
    expect(screen.queryByRole('dialog', { name: '交付中枢' })).toBeNull();
    expect(review).toHaveFocus();
    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    expect(screen.queryByRole('dialog', { name: '交付中枢' })).toBeNull();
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
        commandPatch(
          createDesktopFixture(),
          {
            operator: 'create_entities',
            input: {
              entities: [
                {
                  type: 'entity',
                  category: 'participant',
                  kind: 'party',
                  key: 'party.auditor',
                  contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
                  name: 'Auditor',
                  label: '审计员',
                },
              ],
            },
          },
          '新增审计员参与方',
        ),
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
    const stageFromMcp = async (name: string) => {
      await act(async () =>
        api.mcpMock.requestWrite(
          commandPatch(api.agentMock.liveModel()!.document, {
            operator: 'update_model_manifest',
            input: { name },
          }),
        ),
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
      name: '交付中枢',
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
