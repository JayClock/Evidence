import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { projectStoryFacts } from '@evidence-poc/evidence-agent';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import {
  resolveStoryTraces,
  createDomainGraph,
  executeOperator,
} from '@evidence-poc/evidence-model-core';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import {
  aiConfigStatus,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { livePreviewOf } from '@evidence-poc/desktop-services';
import {
  commandPatch,
  readyCanvas,
  readyProject,
  selectCanvasFlow,
  startCanvasSimulation,
} from '../../../tests/editorScreenFixture';

describe('Editor playback', () => {
  it('opens the selected branch from the business overview and uses the same inspector for its document', async () => {
    const doc = createDesktopStoryFixture({ withFixture: true });
    const [primary] = doc.stories;
    doc.stories.push({
      type: 'story',
      id: 'late-delivery',
      kind: 'breach_branch',
      title: '逾期交付',
      primaryContextRef: primary.primaryContextRef,
      forkedFrom: { storyId: primary.id, stepId: primary.steps[0].id },
      steps: [{ ...primary.steps[1]!, sequence: 1 }],
    });
    const api = readyProject(doc);
    api.story.load = vi.fn(async ({ preferredFlowId }) => {
      const snapshot = storySnapshot(resolveStoryTraces(doc), preferredFlowId);
      const { selected } = snapshot;
      if (!selected) return snapshot;
      return {
        ...snapshot,
        selected: {
          ...selected,
          projection: projectStoryFacts(selected.flow, doc),
        },
      };
    });
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const overview = within(screen.getByRole('region', { name: '模型总览' }));
    expect(
      overview.getByRole('button', { name: /采购履约流/ }),
    ).toHaveTextContent('3 步');
    fireEvent.click(overview.getByRole('button', { name: /逾期交付.*分支/ }));
    const drawer = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(drawer.getByRole('heading', { name: '逾期交付' })).toBeVisible();
    expect(await drawer.findByText('第 1 / 1 步')).toBeVisible();
    const facts = drawer
      .getByText('前置已达成事实', { exact: false })
      .closest('details');
    expect(facts).not.toHaveAttribute('open');
    await waitFor(() =>
      expect(api.story.load).toHaveBeenCalledWith(
        expect.objectContaining({ preferredFlowId: 'late-delivery' }),
      ),
    );
    expect(drawer.queryByRole('tablist')).toBeNull();
    expect(
      container.querySelector('[data-region="right-inspector"]'),
    ).toBeNull();
    fireEvent.doubleClick(screen.getByRole('button', { name: /^交付请求（/ }));
    expect(
      container.querySelector('[data-region="right-inspector"]'),
    ).toHaveTextContent('交付请求');
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('1/1');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: '当前业务流' })).toBeNull();
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    fireEvent.click(screen.getByRole('button', { name: /逾期交付.*分支/ }));
    expect(screen.getByRole('region', { name: '交付请求' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('1/1');
  });

  it('keeps the engineering overlay active and follows the current step in the shared inspector', async () => {
    const document = createDesktopStoryFixture({ withFixture: true });
    const requestStep = document.stories[0]?.steps[1];
    if (!requestStep) throw new Error('Expected a delivery request step');
    requestStep.basedOn = [...(requestStep.basedOn ?? []), 'inventory'];
    const api = readyProject(document);
    api.story.load = async () => storySnapshot(resolveStoryTraces(document));
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    await selectCanvasFlow();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-dev-overlay', 'true');
    expect(viewport).not.toHaveAttribute('data-architecture-suspended');
    expect(
      screen.getByRole('button', { name: '画布工程透视' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('异步等待')).toBeVisible();
    const inspector = container.querySelector<HTMLElement>(
      '[data-region="right-inspector"]',
    )!;
    expect(inspector).toHaveAccessibleName('模型总览');
    const next = screen.getByRole('button', { name: '下一步' });
    fireEvent.click(next);
    expect(inspector).toHaveAccessibleName('采购协议');

    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-dev-overlay', 'false');
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const reopened = container.querySelector<HTMLElement>(
      '[data-region="right-inspector"]',
    )!;
    expect(reopened).toHaveAccessibleName('采购协议');
    fireEvent.click(next);
    expect(reopened).toHaveAccessibleName('交付请求');
    const routes = within(
      await within(reopened).findByRole('region', {
        name: '完成本业务所需接口',
      }),
    );
    const heading = within(reopened).getByRole('heading', { name: '交付请求' });
    expect(heading.parentElement).toHaveTextContent(
      '履约请求交付请求·商品采购',
    );
    expect(
      within(reopened).queryByRole('region', { name: '对象摘要' }),
    ).toBeNull();
    expect(routes.getByRole('heading', { name: /前置读取/ })).toBeVisible();
    expect(routes.getByRole('heading', { name: /核心提交/ })).toBeVisible();
    expect(routes.getByRole('heading', { name: /结果回查/ })).toBeVisible();
    expect(await routes.findByText('/inventories/{inventoryId}')).toBeVisible();
    expect(routes.getByText('/requests/{requestId}')).toBeVisible();
    expect(routes.getByText('POST')).toBeVisible();
    expect(routes.getByText(/响应头 Location.*_links.self/)).toBeVisible();
    fireEvent.click(routes.getByRole('button', { name: '路由连通性' }));
    const connectivity = within(
      routes.getByRole('table', { name: '路由连通性明细' }),
    );
    expect(connectivity.getByText('POST')).toBeVisible();
    expect(
      connectivity.getAllByText(/^(可达|不可达|已裁剪)$/).length,
    ).toBeGreaterThan(0);
    fireEvent.click(routes.getByRole('button', { name: /契约详情/ }));
    const hub = await screen.findByRole('dialog', { name: '交付与导出中枢' });
    fireEvent.keyDown(hub, { key: 'Escape' });
    await waitFor(() => expect(hub).not.toBeInTheDocument());
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '完成本业务所需接口' }),
    ).toBeNull();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const requestRoutes = within(
      screen.getByRole('region', {
        name: '完成本业务所需接口',
      }),
    );
    fireEvent.click(requestRoutes.getByRole('button', { name: '库存 ↗' }));
    expect(screen.getByRole('region', { name: '对象摘要' })).toHaveTextContent(
      '库存',
    );
    expect(screen.getByRole('region', { name: '对象投影接口' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '完成本业务所需接口' }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('2/3');
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    expect(
      container.querySelector('[data-region="right-inspector"]'),
    ).toHaveAccessibleName('模型总览');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-dev-overlay', 'false');
    expect(
      await screen.findByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toBeVisible();
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('shows the start-work request and confirmation inputs and outcomes for the active renovation story', async () => {
    const { document, issues } = await readModelDirectory(
      path.resolve(
        import.meta.dirname,
        '../../../../../examples/home-renovation/.evidence/model',
      ),
    );
    expect(issues).toEqual([]);
    const api = readyProject(document);
    api.story.load = async ({ preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document), preferredFlowId);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    render(<EditorScreen rootPath="/models/home-renovation" />);
    await readyCanvas();
    await selectCanvasFlow(/两轮定制设计后签约开工/);
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const next = () => screen.getByRole('button', { name: '下一步' });
    await waitFor(() => expect(next()).toBeEnabled());
    const routes = async () =>
      within(await screen.findByRole('region', { name: '完成本业务所需接口' }));
    fireEvent.click(next());
    expect((await routes()).getByText('/houses/{houseId}')).toBeVisible();
    for (let index = 0; index < 3; index++) fireEvent.click(next());
    const signing = await routes();
    expect(signing.getByText('/designs/{designId}')).toBeVisible();
    expect(signing.getByText('/designs/{designId}/renovations')).toBeVisible();
    expect(
      signing.getByRole('button', {
        name: /\{designId\}/,
      }),
    ).toBeVisible();
    expect(
      signing.getByRole('row', { name: /路径定位.*designId/ }),
    ).toHaveTextContent('custom-design-revised-design');
    expect(signing.getByText('/renovations/{contractId}')).toBeVisible();
    fireEvent.click(next());
    const expectStages = (section: ReturnType<typeof within>) => {
      for (const name of [/前置读取/, /核心提交/, /结果回查/])
        expect(section.getByRole('heading', { name })).toBeVisible();
      expect(
        section.getByRole('button', {
          name: /contractId.*装修服务合同/,
        }),
      ).toBeVisible();
      expect(
        section.getByRole('row', { name: /路径定位.*contractId/ }),
      ).toHaveTextContent('custom-design-sign');
    };
    const request = await routes();
    expectStages(request);
    expect(request.getByText('服务端生成')).toBeVisible();
    expect(screen.queryByRole('region', { name: '字段清单' })).toBeNull();
    expect(request.getByText('/renovations/{contractId}')).toBeVisible();
    expect(
      request.getByText('/start-work-requests/{startWorkRequestId}'),
    ).toBeVisible();
    expect(request.queryByText('/houses/{houseId}')).not.toBeInTheDocument();
    expect(
      request.getByRole('row', { name: /响应.*requestState/ }),
    ).toHaveTextContent('"open"');
    fireEvent.click(request.getByRole('button', { name: /展开全部.*个字段/ }));
    expect(
      request.getByRole('row', { name: /读模型.*requestState/ }),
    ).toHaveTextContent('"open"');
    expect(request.getByText('ev:confirm-start-work')).toBeVisible();
    fireEvent.click(request.getByRole('radio', { name: 'JSON' }));
    expect(
      request.getByRole('region', { name: 'Response · 开工申请' }),
    ).toHaveTextContent('"requestState": "open"');
    expect(
      request.getByRole('region', { name: 'Response · 开工申请' }),
    ).toHaveTextContent('"id": "custom-design-start"');
    fireEvent.click(request.getByRole('radio', { name: '表格' }));

    fireEvent.click(next());
    const confirmation = await routes();
    expectStages(confirmation);
    expect(
      confirmation.queryByText('/houses/{houseId}'),
    ).not.toBeInTheDocument();
    expect(
      confirmation.getByText('/start-work-requests/{startWorkRequestId}'),
    ).toBeVisible();
    expect(confirmation.getByText('闭合《开工申请》')).toBeVisible();
    expect(confirmation.getByText('open → completed')).toBeVisible();
    expect(
      confirmation.getByText(/confirmation.confirmed_at >= request.started_at/),
    ).toBeVisible();
    expect(
      confirmation.getByText(
        '/start-work-confirmations/{startWorkConfirmationId}',
      ),
    ).toBeVisible();
    expect(confirmation.getByText('ev:request-handover')).toBeVisible();

    fireEvent.click(next());
    fireEvent.click(next());
    const acceptance = await routes();
    expect(acceptance.getByText('闭合《竣工交付申请》')).toBeVisible();
    expect(acceptance.queryByText('/houses/{houseId}')).not.toBeInTheDocument();
  }, 30_000);

  it('shows scenes and What-If in the story rail without a canvas callout when stepping or clicking nodes', async () => {
    const doc = createDesktopStoryFixture({ withFixture: true });
    const api = readyProject(doc);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector<HTMLElement>(
      '[data-region="canvas-viewport"]',
    )!;
    const canvas = within(viewport);
    expect(api.story.load).not.toHaveBeenCalled();
    const drawer = await selectCanvasFlow();
    expect(drawer.getByRole('heading', { name: '既定领域前提' })).toBeVisible();
    expect(drawer.getByText('已有库存《设备库存》')).toBeVisible();
    await waitFor(() =>
      expect(drawer.getByRole('button', { name: '播放模拟' })).toBeEnabled(),
    );
    fireEvent.click(drawer.getByRole('button', { name: '播放模拟' }));
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '采购协议',
    );
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeEnabled();
    const steps = within(
      drawer.getByRole('list', { name: '采购履约流的步骤' }),
    );
    expect(steps.getAllByRole('button')).toHaveLength(3);
    expect(steps.getAllByRole('button')[0]).toHaveTextContent('采购协议');
    fireEvent.click(canvas.getByRole('button', { name: /^交付请求（/ }));
    expect(steps.getAllByRole('button')[1]).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(canvas.queryByRole('button', { name: '推演此步' })).toBeNull();
    const story = within(screen.getByRole('region', { name: '业务故事' }));
    expect(story.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(
      container.querySelector(
        '[data-node-id="d3b950a6-2c37-5e79-ab67-bf0d3bcf8f05"]',
      ),
    ).toHaveAttribute('data-participant-role', 'actor');
    expect(
      container.querySelector(
        '[data-node-id="60db6e9d-fb72-5844-a565-ecfdfeabe61b"]',
      ),
    ).toHaveAttribute('data-participant-role', 'recipient');
    expect(
      story.getByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '自动播放' })).toBeEnabled();
    const confirmation = screen.getByRole('button', { name: /^交付确认（/ });
    for (let click = 0; click < 2; click += 1) {
      fireEvent.click(confirmation);
      expect(confirmation).toHaveAttribute('aria-pressed', 'false');
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付确认');
    }
    fireEvent.doubleClick(confirmation);
    const nodeDetails = within(
      container.querySelector<HTMLElement>('[data-region="right-inspector"]')!,
    );
    expect(
      nodeDetails.getByRole('region', { name: '对象摘要' }),
    ).toHaveTextContent('交付确认');
    expect(nodeDetails.getByRole('region', { name: '字段清单' })).toBeVisible();
    expect(nodeDetails.queryByRole('tablist')).toBeNull();
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付确认',
    );
    fireEvent.click(confirmation, { altKey: true });
    expect(screen.getByRole('region', { name: '交付确认' })).toBeVisible();
    fireEvent.click(confirmation);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    expect(api.story.load).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '返回业务流全景' }));
    expect(canvas.getByText('3 步')).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(viewport).toHaveAttribute('data-flow-id', 'procurement');
  });

  it('returns from a flow object to its story before Escape exits the flow', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    const request = screen.getByRole('button', { name: /^交付请求（/ });
    fireEvent.doubleClick(request);
    const inspector = within(screen.getByRole('region', { name: '交付请求' }));
    const returnToCanvas = inspector.getByRole('button', { name: '返回画布' });
    act(() => returnToCanvas.focus());
    fireEvent.keyDown(returnToCanvas, { key: 'Escape' });
    const story = await screen.findByRole('region', { name: '业务故事' });
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    expect(request).toHaveAttribute('aria-pressed', 'false');
    fireEvent.keyDown(story, { key: 'Escape', repeat: true });
    expect(story).toBeVisible();
    fireEvent.keyDown(story, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: '当前业务流' })).toBeNull();
    expect(screen.getByRole('region', { name: '模型总览' })).toBeVisible();
  });

  it('keeps the pinned step and engineering lens when an external edit deletes the inspected object', async () => {
    const before = createDesktopStoryFixture();
    before.entities.push({
      type: 'entity',
      id: '606f52cf-6d72-4561-84b6-e38b917ba85e',
      key: 'role.temporary',
      contextRef: before.manifest.entryContextRefs[0]!,
      category: 'role',
      kind: 'evidence',
      name: 'TemporaryRole',
      label: '临时资料角色',
    });
    const api = readyProject(before);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: /^临时资料角色（/ }));
    expect(screen.getByRole('region', { name: '对象摘要' })).toHaveTextContent(
      '临时资料角色',
    );
    const document = createDesktopStoryFixture();
    document.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!.label = '外部更新交付请求';
    api.projects.open = vi.fn(async () => ({
      success: true as const,
      project: projectSummary(),
      document,
      issues: [],
    }));
    act(() => {
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 0,
        kind: 'conflict',
        error: '外部源文件已更新',
      });
    });
    expect(screen.getByRole('button', { name: '自动播放' })).toBeDisabled();
    expect(
      screen.queryByRole('region', { name: '如果这一步没按约定发生？' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '取消',
      }),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(screen.getByRole('button', { name: '放弃修改并重新加载' }));
    expect(
      await screen.findByRole('region', { name: '模型总览' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '画布工程透视' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    await waitFor(() =>
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('外部更新交付请求'),
    );
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '退出业务流高亮' }));
    expect(screen.getByRole('region', { name: '模型总览' })).toBeVisible();
  });

  it.each([createEmptyDomainModel(), createDesktopFixture()])(
    'shows an empty flow drawer for a model without stories',
    async (document) => {
      const api = readyProject(document);
      api.story.load = vi.fn();
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      fireEvent.click(screen.getByRole('button', { name: '业务流' }));
      expect(screen.getByText('暂无业务流')).toBeVisible();
      expect(screen.queryByRole('button', { name: '播放模拟' })).toBeNull();
      expect(api.story.load).not.toHaveBeenCalled();
    },
  );

  it('evaluates an overdue request offline and can play its previously modeled branch', async () => {
    let document = createDesktopStoryFixture();
    const [, requestStep, confirmationStep] = document.stories[0]!.steps;
    requestStep.values = {
      started_at: requestStep.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    confirmationStep.asOf = '2026-11-11T10:00:00Z';
    confirmationStep.values = { confirmed_at: confirmationStep.asOf };
    document = executeOperator(
      document,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          forkSource: {
            storyId: 'procurement',
            stepId: requestStep.id,
            asOf: '2026-11-12T09:00:00.000Z',
          },
          condition: '请求过期且未交付',
          breachRule: {
            id: 'rule.delivery-timeout',
            trigger: {
              event: 'on_deadline',
              subjectRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
            },
            label: '未按期交付',
            description: '未在期限内取得交付确认。',
            bindings: {
              request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
              confirmations: {
                ref: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
                cardinality: 'many',
              },
              now: { type: 'timestamp' },
            },
            expression:
              'now > request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
          },
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: {
              key: 'evidence.arbitration',
              name: 'Arbitration Referral',
              label: '仲裁移交',
            },
          },
        },
      },
      { source: 'ui' },
    ).document;
    const api = readyProject(document);
    api.aiConfig.getStatus = async () =>
      aiConfigStatus({
        isConfigured: false,
        builtinConfigured: false,
        activeProviderId: null,
        activeModelId: null,
        activeModelName: null,
        thinkingLevel: 'off',
        availableModels: [],
      });
    api.story.load = vi.fn(async ({ document: model, preferredFlowId }) => {
      const flows = resolveStoryTraces(model!);
      const flow =
        flows.find(({ flowId }) => flowId === preferredFlowId) ?? flows[0]!;
      return {
        flows,
        snapshotId: crypto.randomUUID(),
        selected: { flow, projection: projectStoryFacts(flow, model) },
      };
    });
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByText('第 1 / 3 步');
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    const sandbox = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.click(sandbox.getByRole('button', { name: /^到期仍未/ }));
    expect(api.calls.prompt).toHaveLength(0);
    expect(
      sandbox.queryByRole('button', { name: '和 AI 一起续写异常分支' }),
    ).toBeNull();
    expect(
      sandbox.getByRole('region', { name: '已约定的异常处置' }),
    ).toHaveTextContent('请求过期且未交付');
    expect(
      sandbox.getByRole('button', { name: '放映「仲裁移交」' }),
    ).toBeEnabled();
    expect(
      sandbox.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('第 3 步 · 交付确认');
    const rows = within(screen.getByRole('list', { name: '采购履约流的步骤' }));
    expect(rows.getAllByRole('button')[2]).toBeDisabled();
    expect(screen.getByRole('button', { name: '步骤 3' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /^交付请求（/ }),
    ).toHaveTextContent('触发违约');
    expect(next).toBeDisabled();
    expect(api.calls.persistence).toHaveLength(0);
    expect(sandbox.queryByRole('button', { name: /手动登记/ })).toBeNull();
    expect(sandbox.getByRole('button', { name: '配置大模型' })).toBeEnabled();
    fireEvent.click(sandbox.getByRole('button', { name: '放映「仲裁移交」' }));
    const parent = await screen.findByRole('button', {
      name: '返回《采购履约流》',
    });
    expect(
      await sandbox.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('仲裁移交');
    expect(
      screen.getByRole('list', { name: '仲裁移交的步骤' }),
    ).toHaveTextContent('1供应方 · 提交《仲裁移交》');
    fireEvent.click(parent);
    expect(
      await sandbox.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('交付请求');
    expect(
      within(
        screen.getByRole('list', { name: '采购履约流的步骤' }),
      ).getAllByRole('button')[1],
    ).toHaveAttribute('aria-current', 'step');
  });

  it('sends an open-ended exception with the current request and no deterministic trigger', async () => {
    const document = createDesktopStoryFixture();
    const request = document.stories[0]!.steps[1]!;
    request.values = {
      started_at: request.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    const api = readyProject(document);
    api.story.load = async () => storySnapshot(resolveStoryTraces(document));
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    fireEvent.click(
      await screen.findByRole('button', { name: '前往《交付请求》' }),
    );
    expect(
      screen.getByRole('button', { name: /^到期仍未/, pressed: false }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '移除异常推演焦点' }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.getByRole('button', { name: /^交付请求（/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: '如果采购方主动撤单呢？' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(api.calls.prompt[0]?.focus).toEqual({
        kind: 'what_if',
        flowId: 'procurement',
        storyId: 'procurement',
        stepId: request.id,
        entityId: request.workObjectRef,
      }),
    );
  });

  it('continues a multi-turn What-If interview and reviews a compensation fork in playback', async () => {
    const document = createDesktopStoryFixture();
    document.rules = [];
    const [, request, receipt] = document.stories[0]!.steps;
    const deadline = '2026-11-11T09:00:00Z';
    const breachAsOf = '2026-11-12T09:00:00.000Z';
    request.values = { started_at: request.asOf, expired_at: deadline };
    receipt.asOf = '2026-11-11T08:30:00Z';
    receipt.values = { confirmed_at: receipt.asOf };
    const label = '双方逐项复核后共同签署的用户故事交付验收凭证';
    document.entities.find(({ id }) => id === receipt.workObjectRef)!.label =
      label;
    const condition = `超期后才出具《${label}》`;
    const exceptionStory = '供应方申请补验。';
    const confirmedStory = '由采购方复核并出具补验回执，确认这个处置，请记录。';
    const followUp = '由谁复核，凭什么确认补验完成？';
    const api = readyProject(document);
    api.story.load = async ({ document: model, preferredFlowId }) => {
      const flows = resolveStoryTraces(model!);
      const flow =
        flows.find(({ flowId }) => flowId === preferredFlowId) ?? flows[0]!;
      return {
        flows,
        snapshotId: crypto.randomUUID(),
        selected: { flow, projection: projectStoryFacts(flow, model) },
      };
    };
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      expect(input.focus).toMatchObject({
        kind: 'what_if',
        flowId: 'procurement',
        storyId: 'procurement',
        stepId: request.id,
        entityId: request.workObjectRef,
        triggerKind: 'late_confirmation',
      });
      if (input.text === exceptionStory) {
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: followUp }],
          done: true,
        });
      } else {
        expect(input.text).toBe(confirmedStory);
        const patch = commandPatch(document, {
          operator: 'record_breach_outcome',
          input: {
            requestRef: request.workObjectRef,
            condition,
            forkSource: {
              storyId: 'procurement',
              stepId: request.id,
              asOf: breachAsOf,
            },
            outcome: {
              kind: 'compensation_pair',
              request: {
                name: 'Reinspection Request',
                label: '补验申请',
                responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
              },
              confirmation: {
                name: 'Reinspection Receipt',
                label: '补验回执',
                responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
              },
            },
          },
        });
        api.agentMock.commitPatch(patch, request.workObjectRef);
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '已生成补验分支，请复核。' }],
          done: true,
        });
      }
      return result;
    };
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByText('第 1 / 3 步');
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    for (const name of [/^到期仍未/, /^超时后才/]) {
      const card = pane.getByRole('button', { name });
      expect(card).toHaveTextContent(`《${label}》`);
      fireEvent.click(card);
      expect(card).toHaveAttribute('aria-pressed', 'true');
      expect(
        pane.getByRole('region', { name: '后续故事中断' }),
      ).toHaveTextContent(`第 3 步 · ${label}`);
      expect(next).toBeDisabled();
    }
    expect(api.calls.prompt).toHaveLength(0);
    expect(pane.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    fireEvent.click(
      pane.getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute(
      'placeholder',
      '讲出接下来的异常故事，或说明为何不算违约…',
    );
    const dock = screen.getByRole('region', { name: '画布 AI 对话' });
    const send = (text: string) => {
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
    };
    send(exceptionStory);
    await waitFor(() => expect(dock).toHaveTextContent(followUp));
    await waitFor(() => expect(input).toHaveValue(''));
    expect(api.calls.persistence).toHaveLength(0);
    expect(pane.getByRole('button', { name: /^超时后才/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    send(confirmedStory);
    const review = await within(dock).findByRole('region', {
      name: 'AI 修改复核',
    });
    await waitFor(() =>
      expect(review.closest('[data-role="assistant"]')).toHaveTextContent(
        '已生成补验分支，请复核。',
      ),
    );
    expect(review.closest('[data-region="patch-review-bar"]')).toBeNull();
    expect(dock).toHaveTextContent(exceptionStory);
    expect(dock).toHaveTextContent(confirmedStory);
    expect(dock).toHaveTextContent(followUp);
    expect(review).toBeVisible();
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.calls.prompt[1]?.focus).toEqual(api.calls.prompt[0]?.focus);
    expect(api.calls.persistence).toHaveLength(0);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(within(review).getByRole('button', { name: '保留修改' }));
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    const saved = api.calls.persistence[0]!.document;
    expect(saved.rules).toEqual([]);
    expect(saved.stories[0]).toEqual(document.stories[0]);
    expect(saved.stories.at(-1)).toMatchObject({
      kind: 'breach_branch',
      forkedFrom: {
        storyId: 'procurement',
        stepId: request.id,
        reason: condition,
        asOf: breachAsOf,
      },
      steps: [{ asOf: breachAsOf, values: { started_at: breachAsOf } }],
    });
    expect(
      createDomainGraph(saved).breachOutcomesOf(request.workObjectRef),
    ).toMatchObject([
      {
        kind: 'compensation_pair',
        edge: { notes: condition },
        compensation: {
          request: { label: '补验申请' },
          confirmations: [{ label: '补验回执' }],
        },
      },
    ]);
    expect(
      await pane.findByRole('button', {
        name: '放映「补验申请」',
      }),
    ).toBeEnabled();
    expect(
      await screen.findByRole('button', { name: '分支 · 补验申请' }),
    ).toBeEnabled();
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      pane.getByRole('region', { name: '已约定的异常处置' }),
    ).toHaveTextContent(condition);
  });

  it('reviews a correction to the current rule in the shared conversation and recalculates the story', async () => {
    const document = createDesktopStoryFixture();
    const [, request, receipt] = document.stories[0]!.steps;
    request.values = {
      started_at: request.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    receipt.values = { confirmed_at: receipt.asOf };
    const rule = document.rules[0]!;
    const expression =
      'confirmation.confirmed_at <= request.expired_at + duration("24h")';
    const authorization = '双方已确认可在原期限后一日内签收，请修订完成规则。';
    const api = readyProject(document);
    api.story.load = vi.fn(async ({ document: model, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(model!), preferredFlowId),
    );
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      expect(input.focus).toMatchObject({
        kind: 'what_if',
        entityId: request.workObjectRef,
        triggerKind: 'late_confirmation',
        targetedRuleId: rule.id,
      });
      if (input.text === authorization) {
        api.agentMock.commitPatch(
          commandPatch(
            document,
            {
              operator: 'update_rule',
              input: { ruleId: rule.id, patch: { expression } },
            },
            '双方确认展期条件',
          ),
          request.workObjectRef,
        );
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '已更新完成规则，请复核。' }],
          done: true,
        });
      } else {
        expect(input.text).toContain('放行依据');
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '双方同意的展期是多久？' }],
          done: true,
        });
      }
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByText('第 1 / 3 步');
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      pane.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('交付确认');
    fireEvent.click(screen.getByRole('button', { name: '质疑当前判定规则' }));
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    await within(dock).findByText('双方同意的展期是多久？');
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: authorization } });
    const send = screen.getByRole('button', { name: '发送' });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    const review = await screen.findByRole('region', { name: 'AI 修改复核' });
    expect(api.calls.persistence).toHaveLength(0);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    await waitFor(() =>
      expect(
        within(review).getByRole('button', { name: '保留修改' }),
      ).toBeEnabled(),
    );
    fireEvent.click(within(review).getByRole('button', { name: '保留修改' }));
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    expect(api.calls.persistence[0]!.document.rules[0]!.expression).toBe(
      expression,
    );
    expect(api.calls.persistence[0]!.document.stories).toEqual(
      document.stories,
    );
    await waitFor(() =>
      expect(
        vi.mocked(api.story.load).mock.lastCall?.[0].document?.rules[0]
          ?.expression,
      ).toBe(expression),
    );
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      pane.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('交付确认');
    expect(dock).toHaveTextContent('双方同意的展期是多久？');
    expect(dock).toHaveTextContent(authorization);
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
  });

  it('opens a collapsed rail from the command palette and exits from the rail with one Escape', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async () => storySnapshot());
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector(
      '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
    )!;
    fireEvent.click(node);
    const inspector = screen.getByRole('region', { name: '采购协议' });
    fireEvent.keyDown(node, { key: 'i', metaKey: true });
    expect(inspector).toHaveAttribute('inert');
    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    fireEvent.click(await screen.findByRole('option', { name: /播放业务流/ }));
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(details).not.toHaveAttribute('inert');
    expect(
      await within(details).findByRole('article', { name: '本幕叙事' }),
    ).toBeVisible();
    const jump = within(details).getByRole('button', {
      name: '前往《交付请求》',
    });
    act(() => jump.focus());
    fireEvent.keyDown(jump, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: '当前业务流' })).toBeNull();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(screen.getByRole('region', { name: '模型总览' })).toBeVisible();
    expect(
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('reveals a command-palette target in the folded rail while keeping the flow step', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('1/3');
    const story = screen.getByRole('region', { name: '业务故事' });
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(story).toHaveAttribute('inert');
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '交付确认' },
    });
    fireEvent.click(screen.getByRole('option', { name: /交付确认/ }));
    const inspector = await screen.findByRole('region', { name: '交付确认' });
    expect(inspector).not.toHaveAttribute('inert');
    expect(
      within(inspector).getByRole('region', { name: '对象摘要' }),
    ).toHaveTextContent('交付确认');
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('1/3');
  });

  it('retries a failed story on the stage and restores the current document in the rail', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi
      .fn()
      .mockRejectedValueOnce(new Error('故事快照暂不可用'))
      .mockResolvedValue(storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    const banner = within(screen.getByRole('group', { name: '当前业务流' }));
    expect(banner.getByRole('status')).toHaveTextContent('正在读取业务流');
    expect(await banner.findByRole('alert')).toHaveTextContent(
      '故事快照暂不可用',
    );
    fireEvent.click(banner.getByRole('button', { name: '重试模拟' }));
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(banner.queryByRole('alert')).toBeNull();
    expect(api.story.load).toHaveBeenCalledTimes(2);
  });

  it('stops automatic playback when entering the ledger and does not resume on return', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async () => storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByText('第 1 / 3 步');
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.getByLabelText('业务总台账')).toBeVisible();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    fireEvent.keyDown(window, { code: 'Digit1', altKey: true });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '自动播放' })).toBeEnabled(),
    );
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(api.story.load).toHaveBeenCalledTimes(2);
  });
});
