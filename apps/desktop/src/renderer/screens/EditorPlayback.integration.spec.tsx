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
  storySnapshot,
} from '@evidence/desktop-testing/story';
import {
  resolveStoryTraces,
  createDomainGraph,
  projectModelStories,
  projectStoryFacts,
} from '@evidence/model-core';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import { executeOperator } from '@evidence/model-session';
import { createEmptyDomainModel } from '@evidence/schema';
import { chooseOption } from '@evidence/desktop-testing/select';
import { livePreviewOf } from '@evidence/desktop-services';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import {
  aiConfigStatus,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  commandPatch,
  createReadyChainStoryFixture,
  readyCanvas,
  selectWorkbenchTab,
  readyProject,
  selectCanvasFlow,
  startCanvasSimulation,
} from '../../../tests/editorScreenFixture';

describe('Editor playback', () => {
  it.each(['drawer', 'canvas'] as const)(
    'applies rehearsal samples from the %s',
    async (entry) => {
      const model = createDesktopStoryFixture();
      const story = model.stories[0]!;
      const step = story.steps[0]!;
      const asOf = step.asOf;
      delete step.asOf;
      const api = readyProject(model);
      const load = async ({
        document,
        preferredFlowId,
      }: Parameters<typeof api.story.load>[0]) => {
        const live = document ?? model;
        const readiness = (
          await livePreviewOf({
            rootPath: '/models/procurement',
            document: live,
            baseDocument: model,
            revision: 1,
          })
        ).storyReadiness;
        return {
          snapshotId: crypto.randomUUID(),
          ...projectModelStories(live, { preferredFlowId, readiness }),
        };
      };
      api.story.load = load;
      const prompt = api.agent.prompt;
      api.agent.prompt = async (input) => {
        const result = await prompt(input);
        api.agentMock.commitPatch(
          commandPatch(model, {
            operator: 'upsert_stories',
            input: {
              stories: [
                {
                  kind: 'fulfillment',
                  storyId: story.id,
                  steps: {
                    upsert: [
                      {
                        ...step,
                        asOf,
                        values: { signed_at: asOf },
                        narration: '模拟演练样本，仅用于规则试算与验收测试',
                      },
                    ],
                  },
                },
              ],
            },
          }),
          step.workObjectRef,
        );
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '模拟演练样本已拟定' }],
          done: true,
        });
        return result;
      };
      render(
        <AiConfigurationProvider>
          <EditorScreen rootPath="/models/procurement" />
        </AiConfigurationProvider>,
      );
      await readyCanvas();
      await selectCanvasFlow();
      const drawer = within(screen.getByRole('region', { name: '业务故事' }));
      const action = await drawer.findByRole('button', {
        name: /补全前 \d 步示例单据/,
      });
      expect(drawer.getByText('待补示例单据')).toBeVisible();
      expect(
        drawer.queryByText(/尚未记录具体交易实例|业务事实待补齐/),
      ).toBeNull();
      fireEvent.keyDown(window, { key: 'l', metaKey: true });
      const suggestion = screen.getByRole('button', {
        name: /为前 \d 步拟定模拟演练数据/,
      });
      expect(suggestion).toBeVisible();
      fireEvent.click(entry === 'drawer' ? action : suggestion);
      expect(
        await screen.findByRole('button', { name: '撤回本轮' }),
      ).toBeEnabled();
      expect(api.calls.prompt[0]?.focus).toMatchObject({
        kind: 'canvas',
        rehearsal: { flowId: story.id, fromStep: 1 },
      });
      expect(api.calls.prompt[0]?.text).toContain('补齐自洽的模拟演练数据');
    },
  );

  it('allows business rehearsal while hiding the engineering gap', async () => {
    const model = createDesktopStoryFixture();
    const step = model.stories[0]!.steps[0]!;
    delete step.asOf;
    const receipt = model.entities.find(({ id }) => id === step.workObjectRef)!;
    receipt.attributes = receipt.attributes?.filter(
      ({ timeRole }) => !timeRole,
    );
    const api = readyProject(model);
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    await selectCanvasFlow();
    expect(
      screen.queryByRole('button', { name: '澄清第 1 步规范缺口' }),
    ).toBeNull();
    const rehearsal = await screen.findByRole('button', {
      name: /补全前/,
    });
    expect(rehearsal).toBeEnabled();
    fireEvent.click(rehearsal);
    await waitFor(() =>
      expect(api.calls.prompt[0]?.focus).toMatchObject({
        kind: 'canvas',
        rehearsal: { flowId: model.stories[0].id, fromStep: 1 },
      }),
    );
  });

  it.each([1, 3, 7])(
    'preserves the selected branch and its open facts across %i lens round trips',
    async (roundTrips) => {
      const doc = createDesktopStoryFixture({ withFixture: true });
      const [primary] = doc.stories;
      doc.stories.push({
        type: 'story',
        id: 'late-delivery',
        kind: 'breach_branch',
        title: '逾期交付',
        primaryContextRef: primary.primaryContextRef,
        forkedFrom: { storyId: primary.id, stepId: primary.steps[1]!.id },
        steps: [{ ...primary.steps[2]!, sequence: 1 }],
      });
      const api = readyProject(doc);
      api.story.load = vi.fn(async ({ preferredFlowId }) => {
        const snapshot = storySnapshot(
          resolveStoryTraces(doc),
          preferredFlowId,
        );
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
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      await selectCanvasFlow(/逾期交付/);
      const drawer = within(
        await screen.findByRole('region', { name: '业务故事' }),
      );
      expect(drawer.getByRole('heading', { name: '逾期交付' })).toBeVisible();
      expect(
        await drawer.findByRole('article', { name: '业务单据' }),
      ).toBeVisible();
      const facts = drawer
        .getByText('此前已完成的步骤', { exact: false })
        .closest('details');
      expect(facts).not.toHaveAttribute('open');
      fireEvent.click(drawer.getByText('此前已完成的步骤'));
      await act(async () => fireEvent(facts!, new Event('toggle')));
      expect(facts).toHaveAttribute('open');
      for (let index = 0; index < roundTrips; index++) {
        fireEvent.keyDown(window, { key: 'D', shiftKey: true });
        expect(drawer.getByLabelText('工程契约 X 光')).toBeVisible();
        fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
        const restored = within(
          screen.getByRole('region', { name: '业务故事' }),
        );
        expect(
          restored.getByRole('heading', { name: '逾期交付' }),
        ).toBeVisible();
        expect(
          restored.getByRole('article', { name: '业务单据' }),
        ).toBeVisible();
        expect(
          restored.getByText('此前已完成的步骤').closest('details'),
        ).toHaveAttribute('open');
      }
      await waitFor(() =>
        expect(api.story.load).toHaveBeenCalledWith(
          expect.objectContaining({ preferredFlowId: 'late-delivery' }),
        ),
      );
      expect(
        document.querySelector('[data-region="right-inspector"]'),
      ).toBeNull();
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
      expect(
        document.querySelector('[data-region="right-inspector"]'),
      ).toHaveTextContent('交付确认');
      expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
      expect(
        screen.getByRole('button', { name: '返回业务流全景' }),
      ).toHaveTextContent('1/1');
      fireEvent.mouseDown(screen.getByRole('tab', { name: '链式联调' }), {
        button: 0,
      });
      expect(screen.getByRole('region', { name: '链式联调' })).toBeVisible();
      fireEvent.keyDown(screen.getByRole('tab', { name: '链式联调' }), {
        key: 'Escape',
      });
      expect(screen.queryByRole('dialog', { name: '工程检查' })).toBeNull();
      expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
      fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
      expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付确认');
      expect(
        screen.getByRole('button', { name: '返回业务流全景' }),
      ).toHaveTextContent('1/1');
    },
  );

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
    const drawer = await selectCanvasFlow();
    expect(drawer.getByRole('heading', { name: '前置条件' })).toBeVisible();
    expect(drawer.getByText('已有库存《设备库存》')).toBeVisible();
    expect(drawer.queryByRole('button', { name: '播放模拟' })).toBeNull();
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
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
    fireEvent.click(
      story.getByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
    expect(
      story.getByRole('heading', { name: '如果这一步出现违约或超时？' }),
    ).toBeVisible();
    const confirmation = screen.getByRole('button', { name: /^交付确认（/ });
    for (let click = 0; click < 2; click += 1) {
      fireEvent.click(confirmation);
      expect(confirmation).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付确认');
    }
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    const nodeDetails = within(
      document.querySelector<HTMLElement>('[data-region="right-inspector"]')!,
    );
    expect(nodeDetails.getByRole('textbox', { name: '业务名称' })).toHaveValue(
      '交付确认',
    );
    expect(nodeDetails.getByRole('region', { name: '字段清单' })).toBeVisible();
    expect(screen.getByRole('tablist', { name: '工程检查器' })).toBeVisible();
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付确认',
    );
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    expect(screen.getByRole('region', { name: '交付确认' })).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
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

  it('opens a journey in the review sidebar at the overview and synchronizes its selected act', async () => {
    const document = createDesktopStoryFixture();
    const source = document.stories[0]!;
    const root = {
      ...source,
      id: 'settlement',
      title: '结算',
      prerequisites: [
        { storyId: source.id, alias: 'sub1' },
        { storyId: source.id, alias: 'sub2' },
      ],
      steps: [source.steps[0]!],
    };
    document.stories.push(root);
    document.journeys.push({
      type: 'journey',
      id: 'checkout',
      title: '采购结算旅程',
      rootStoryId: root.id,
      prerequisiteBindings: [],
      roleBindings: [],
    });
    readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const drawer = screen.getByRole('complementary', { name: '业务流' });
    const left = within(drawer);
    expect(
      left
        .getAllByRole('region')
        .map((group) => group.getAttribute('aria-label'))
        .slice(0, 3),
    ).toEqual(['端到端旅程', '业务故事导航', '支撑域']);
    const journey = left.getByRole('button', { name: /采购结算旅程.*3 幕/ });
    fireEvent.click(journey);
    fireEvent.click(await left.findByText('流程步骤'));
    const acts = within(await left.findByRole('list', { name: '旅程分幕' }));
    const first = acts.getByRole('button', { name: /^1\..*sub1/ });
    const second = acts.getByRole('button', { name: /^2\..*sub2/ });
    const last = acts.getByRole('button', { name: /^3\..*结算/ });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(second).toHaveAttribute('aria-expanded', 'false');
    expect(last).toHaveAttribute('aria-expanded', 'false');
    expect(
      acts
        .getByRole('list', { name: /\[sub1\]的步骤/ })
        .querySelector('[aria-current="step"]'),
    ).toBeVisible();
    expect(
      within(screen.getByRole('group', { name: '当前业务流' })).getByText(
        '1/7',
      ),
    ).toBeVisible();

    fireEvent.click(second);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(last).toHaveAttribute('aria-expanded', 'false');
    const sub2Steps = acts.getByRole('list', { name: /\[sub2\]的步骤/ });
    expect(within(sub2Steps).getAllByRole('button')[0]).toHaveAttribute(
      'aria-current',
      'step',
    );
    const banner = within(screen.getByRole('group', { name: '当前业务流' }));
    expect(banner.getByText('幕 2 · sub2')).toBeVisible();
    expect(banner.getByText('4/7')).toBeVisible();
    const right = within(screen.getByRole('region', { name: '业务故事' }));
    expect(right.getByRole('heading', { name: /sub2/ })).toBeVisible();
    expect(right.getByRole('article', { name: '业务单据' })).toBeVisible();

    fireEvent.click(left.getByRole('button', { name: '筛选流程' }));
    fireEvent.click(screen.getByRole('button', { name: '折叠全部' }));
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(left.queryByRole('treeitem')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '业务故事' }));
    expect(left.queryByRole('region', { name: '端到端旅程' })).toBeNull();
    expect(left.getByRole('region', { name: '业务故事导航' })).toBeVisible();
    expect(banner.getByText('4/7')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '收起流程导航' }));
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
    expect(banner.getByText('4/7')).toBeVisible();
  });

  it('shares the engineering rail flow with the review sidebar and follows its pinned step', async () => {
    const document = createReadyChainStoryFixture();
    const primary = document.stories[0]!;
    const branch = {
      ...primary,
      id: 'late',
      title: '逾期交付',
      kind: 'breach_branch' as const,
      forkedFrom: { storyId: primary.id, stepId: primary.steps[1]!.id },
      steps: [{ ...primary.steps[2]!, sequence: 1 }],
    };
    document.stories.push(branch);
    const api = readyProject(document);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    api.chainDebug.startSession = vi.fn(
      async ({ flowId }): Promise<ChainSnapshot> => ({
        flowId,
        caseReceipts: {},
        steps: document.stories
          .find(({ id }) => id === flowId)!
          .steps.map((step) => ({
            ref: `${flowId}#${step.id}`,
            routeId: step.id,
            entityId: step.workObjectRef,
            roleRef: step.actorRef,
            allowedRoles: [],
            method: 'POST',
            path: `/${step.id}`,
            url: `http://stub.evidence.invalid/${step.id}`,
            navigation: { kind: 'entry', path: `/${step.id}` },
            dependencies: [],
            callback: false,
            inputs: {},
            variables: {},
            caseIds: [],
            receipt: undefined,
          })),
      }),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const left = within(screen.getByRole('complementary', { name: '业务流' }));
    selectWorkbenchTab('链式联调');
    const right = within(screen.getByRole('region', { name: '链式联调' }));
    const select = await right.findByRole('combobox', { name: '联调业务流' });
    expect(select).toHaveTextContent(`${primary.title}3/3 就绪`);
    chooseOption(select, /逾期交付.*就绪/);
    expect(left.getByRole('treeitem', { name: /逾期交付/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await waitFor(() =>
      expect(api.chainDebug.startSession).toHaveBeenLastCalledWith(
        expect.objectContaining({ flowId: branch.id }),
      ),
    );
    fireEvent.click(left.getByRole('treeitem', { name: /采购履约流/ }));
    expect(select).toHaveTextContent(primary.title);
    const steps = within(left.getByRole('list', { name: '采购履约流的步骤' }));
    fireEvent.click(steps.getAllByRole('button')[2]!);
    expect(await right.findByLabelText('请求 URL')).toHaveTextContent(
      `/${primary.steps[2]!.id}`,
    );
    fireEvent.click(steps.getAllByRole('button')[1]!);
    expect(right.getByLabelText('请求 URL')).toHaveTextContent(
      `/${primary.steps[1]!.id}`,
    );
  });

  it('returns from properties to the pinned receipt and Escape never exits the flow', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('heading', { name: '采购履约流' });
    const request = screen.getByRole('button', { name: /^交付请求（/ });
    fireEvent.click(request);
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    const inspector = within(screen.getByRole('region', { name: '交付请求' }));
    const returnToCanvas = inspector.getByRole('button', { name: '返回画布' });
    act(() => returnToCanvas.focus());
    fireEvent.keyDown(returnToCanvas, { key: 'Escape' });
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    const story = await screen.findByRole('region', { name: '业务故事' });
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    expect(request).toHaveAttribute('aria-pressed', 'false');
    expect(
      await within(story).findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('交付请求');
    fireEvent.keyDown(story, { key: 'Escape', repeat: true });
    expect(story).toBeVisible();
    fireEvent.keyDown(story, { key: 'Escape' });
    expect(screen.getByRole('group', { name: '当前业务流' })).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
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
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    expect(screen.getByRole('region', { name: '临时资料角色' })).toBeVisible();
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
    expect(
      screen.queryByRole('button', { name: '如果这一步出现违约或超时？' }),
    ).toBeNull();
    expect(
      screen.queryByRole('region', { name: '如果这一步出现违约或超时？' }),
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
      await screen.findByRole('tablist', { name: '工程检查器' }),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.getByRole('radio', { name: '工程视角' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    await waitFor(() =>
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('外部更新交付请求'),
    );
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-step="2"]'),
    ).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
  });

  it('shows an empty flow drawer only for an empty canvas', async () => {
    const api = readyProject(createEmptyDomainModel());
    api.story.load = vi.fn();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(screen.getByText('暂无业务流')).toBeVisible();
    expect(api.story.load).not.toHaveBeenCalled();
  });

  it('walks a structure with no authored story and simulates a missing confirmation without writing', async () => {
    const document = createDesktopFixture();
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(
      await within(screen.getByRole('region', { name: '业务故事' })).findByText(
        '自动推导流程（仅预览）',
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^交付请求（/ }));
    const receipt = await screen.findByRole('article', { name: '业务单据' });
    expect(receipt).toHaveTextContent('交付请求');
    fireEvent.click(
      await screen.findByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /未收到履约确认/ }));
    expect(
      screen.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('仅标出受影响环节');
    fireEvent.click(screen.getByRole('button', { name: '清除异常高亮' }));
    expect(screen.queryByRole('region', { name: '后续故事中断' })).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
    expect(document.stories).toEqual([]);
  });

  it('evaluates an overdue request offline and can play its previously modeled branch', async () => {
    let document = createDesktopStoryFixture();
    const [, requestStep, confirmationStep] = document.stories[0]!.steps;
    requestStep.values = {
      started_at: requestStep.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    confirmationStep.asOf = '2026-11-11T10:00:00Z';
    confirmationStep.values = { confirmed_at: confirmationStep.asOf };
    document = executeOperator(document, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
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
            forkSource: {
              storyId: 'procurement',
              stepId: requestStep.id,
              asOf: '2026-11-12T09:00:00.000Z',
            },
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: {
                key: 'evidence.arbitration',
                name: 'Arbitration Referral',
                label: '仲裁移交',
              },
            },
          },
        ],
      },
    }).document;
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
    await screen.findByRole('article', { name: '业务单据' });
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-step="2"]'),
    ).toHaveAttribute('aria-current', 'step');
    const sandbox = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
    fireEvent.click(sandbox.getByRole('button', { name: /^到期仍未/ }));
    expect(api.calls.prompt).toHaveLength(0);
    expect(
      sandbox.queryByRole('button', { name: '和 AI 一起续写异常分支' }),
    ).toBeNull();
    expect(
      sandbox.getByRole('region', { name: '已约定的异常处置' }),
    ).toHaveTextContent('请求过期且未交付');
    expect(
      sandbox.getByRole('button', { name: '查看分支「仲裁移交」' }),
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
    fireEvent.click(
      sandbox.getByRole('button', { name: '查看分支「仲裁移交」' }),
    );
    const parent = await screen.findByRole('button', {
      name: '返回《采购履约流》',
    });
    await waitFor(() =>
      expect(
        sandbox.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('仲裁移交'),
    );
    expect(
      screen.getByRole('list', { name: '仲裁移交的步骤' }),
    ).toHaveTextContent('1供应方 · 提交《仲裁移交》');
    fireEvent.click(parent);
    await waitFor(() =>
      expect(
        sandbox.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付请求'),
    );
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
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
    expect(
      screen.getByRole('button', { name: /^到期仍未/, pressed: false }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: '移除对话对象' })).toBeNull();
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
          operator: 'grow_fulfillment',
          input: {
            contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
            breachOutcomes: [
              {
                requestRef: request.workObjectRef,
                condition,
                forkSource: {
                  storyId: 'procurement',
                  stepId: request.id,
                  asOf: breachAsOf,
                  values: { expired_at: breachAsOf },
                },
                outcome: {
                  kind: 'remedy_pair',
                  remedyRequest: {
                    name: 'Reinspection Request',
                    label: '补验申请',
                    deadlineMeaning: '按约定时限完成补验',
                    responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
                  },
                  remedyConfirmation: {
                    name: 'Reinspection Receipt',
                    label: '补验回执',
                    responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
                  },
                },
              },
            ],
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
    await screen.findByRole('article', { name: '业务单据' });
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.click(
      pane.getByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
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
    await screen.findByRole('region', { name: '本轮模型修改' });
    expect(dock).toHaveTextContent('已生成补验分支，请复核。');
    expect(dock).toHaveTextContent(exceptionStory);
    expect(dock).toHaveTextContent(confirmedStory);
    expect(dock).toHaveTextContent(followUp);
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.calls.prompt[1]?.focus).toEqual(api.calls.prompt[0]?.focus);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-step="2"]'),
    ).toHaveAttribute('aria-current', 'step');
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    const saved = api.calls.persistence[0]!.document;
    expect(saved.rules.some(({ kind }) => kind === 'breach')).toBe(false);
    expect(saved.stories[0]).toEqual(document.stories[0]);
    expect(saved.stories.at(-1)).toMatchObject({
      kind: 'breach_branch',
      forkedFrom: {
        storyId: 'procurement',
        stepId: request.id,
        reason: condition,
        asOf: breachAsOf,
      },
      steps: [
        {
          asOf: breachAsOf,
          values: { started_at: breachAsOf, expired_at: breachAsOf },
        },
      ],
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
        name: '查看分支「补验申请」',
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
              operator: 'mutate_rules',
              input: { upsert: [{ ruleId: rule.id, patch: { expression } }] },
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
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.click(
      pane.getByRole('button', {
        name: '如果这一步出现违约或超时？',
        expanded: false,
      }),
    );
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      pane.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('交付确认');
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: '质疑当前判定规则' }));
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    await within(dock).findByText('双方同意的展期是多久？');
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: authorization } });
    const send = screen.getByRole('button', { name: '发送' });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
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
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-step="2"]'),
    ).toHaveAttribute('aria-current', 'step');
  });

  it('plays on the stage with the companion graph folded from the command palette', async () => {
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
    const receipt = screen.getByRole('region', { name: '业务故事' });
    fireEvent.keyDown(node, { key: 'i', metaKey: true });
    expect(receipt).toBeVisible();
    expect(screen.getByRole('button', { name: '展开伴随图' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    fireEvent.click(await screen.findByRole('option', { name: /打开主流程/ }));
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(details).not.toHaveAttribute('inert');
    expect(
      await within(details).findByRole('article', { name: '本幕叙事' }),
    ).toBeVisible();
    const jump = within(details).getByRole('button', {
      name: '添加修改意见',
    });
    act(() => jump.focus());
    fireEvent.keyDown(jump, { key: 'Escape' });
    expect(screen.getByRole('button', { name: '展开伴随图' })).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('reveals a command-palette target and reopens the companion graph at the pinned step', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('2/3');
    const story = screen.getByRole('region', { name: '业务故事' });
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(story).toBeVisible();
    expect(screen.getByRole('button', { name: '展开伴随图' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '交付确认' },
    });
    fireEvent.click(screen.getByRole('option', { name: /交付确认/ }));
    const confirmation = await screen.findByRole('button', {
      name: '交付确认（履约确认）',
    });
    expect(confirmation).toHaveAttribute('aria-pressed', 'true');
    expect(story).toBeVisible();
    expect(
      screen.getByRole('button', { name: '返回业务流全景' }),
    ).toHaveTextContent('2/3');
  });

  it('zooms from a fulfillment step to the supporting aggregate and restores the story cursor', async () => {
    const model = createDesktopStoryFixture();
    const support = createCatalogModel();
    const story = model.stories[0]!;
    const request = story.steps[1]!;
    model.entities.push(...support.entities);
    model.relationships.push(...support.relationships, {
      type: 'relationship',
      id: 'request-catalog',
      kind: 'references',
      sourceRef: request.workObjectRef,
      targetRef: catalogIds.publisher,
      label: '引用出版方',
    });
    model.domainStories = support.domainStories;
    const api = readyProject(model);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) => ({
      ...projectModelStories(document ?? model, { preferredFlowId }),
      snapshotId: crypto.randomUUID(),
    }));
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(
      await stage.findByRole('button', { name: /发起.*交付请求/ }),
    );
    fireEvent.click(
      await stage.findByRole('button', {
        name: /查看「目录」内部流程 \(3 步\)/,
      }),
    );
    const zoom = within(screen.getByRole('region', { name: '领域生命周期' }));
    expect(
      zoom.getByRole('heading', { name: '弹性边界独立性契约' }),
    ).toBeVisible();
    expect(zoom.getByText(/交付请求 → party.publisher/)).toBeVisible();
    expect(zoom.getByText('Intro')).toBeVisible();
    expect(screen.getByRole('region', { name: '领域聚合' })).toBeVisible();
    fireEvent.click(zoom.getByRole('button', { name: /返回全景履约故事/ }));
    expect(
      stage.getByRole('button', { name: /发起.*交付请求/, expanded: true }),
    ).toBeVisible();
  });

  it('compares authored stories in place and preserves the graph and story when returning', async () => {
    const model = createDesktopStoryFixture();
    const base = model.stories[0]!;
    const alternative = structuredClone(base);
    alternative.id = 'alternate-procurement';
    alternative.title = '第二个采购例子';
    alternative.tags = [`variation:${base.id}`];
    alternative.steps = alternative.steps.slice(0, 2).map((step) => ({
      ...step,
      basedOn: step.basedOn.map((ref) => ref.replace(base.id, alternative.id)),
    }));
    model.stories.push(alternative);
    const api = readyProject(model);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) => ({
      ...projectModelStories(document ?? model, { preferredFlowId }),
      snapshotId: crypto.randomUUID(),
    }));
    render(<EditorScreen rootPath="/models/procurement" />);
    const graph = await screen.findByRole('complementary', {
      name: '伴随四色图',
    });
    await selectCanvasFlow();
    fireEvent.click(await screen.findByRole('button', { name: '对比变化点' }));
    const comparison = within(
      screen.getByRole('region', { name: '双例同屏对照' }),
    );
    expect(comparison.getByRole('combobox')).toHaveTextContent(
      alternative.title,
    );
    expect(comparison.getByText('共享不变核')).toBeVisible();
    expect(comparison.getByText('变化点分叉区')).toBeVisible();
    expect(screen.getByRole('complementary', { name: '伴随四色图' })).toBe(
      graph,
    );
    fireEvent.click(
      comparison.getByRole('button', { name: '返回全景履约故事' }),
    );
    expect(screen.getByRole('heading', { name: base.title })).toBeVisible();
    expect(screen.getByRole('complementary', { name: '伴随四色图' })).toBe(
      graph,
    );
  });

  it('retries a failed story on the stage and restores the current document in the rail', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi
      .fn()
      .mockRejectedValueOnce(new Error('故事快照暂不可用'))
      .mockResolvedValue(storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const banner = within(screen.getByRole('group', { name: '当前业务流' }));
    expect(await banner.findByRole('alert')).toHaveTextContent(
      '故事快照暂不可用',
    );
    fireEvent.click(banner.getByRole('button', { name: '重新读取' }));
    const receipts = await screen.findAllByRole('article', {
      name: '业务单据',
    });
    expect(receipts[0]).toHaveTextContent('采购协议');
    expect(banner.queryByRole('alert')).toBeNull();
    expect(api.story.load).toHaveBeenCalledTimes(2);
  });

  it('keeps the focused story step when opening and closing the ledger', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async () => storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(screen.queryByRole('button', { name: '自动播放' })).toBeNull();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.getByLabelText('业务总台账')).toBeVisible();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    fireEvent.keyDown(window, { code: 'Digit1', altKey: true });
    expect(screen.queryByRole('dialog', { name: '实体总台账' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('交付请求');
    expect(api.story.load).toHaveBeenCalledTimes(1);
  });
});
