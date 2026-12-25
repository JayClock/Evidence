import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createDesktopStoryFixture,
  deliveryTimeoutRule,
  storySnapshot,
} from '@evidence/desktop-testing/story';
import { resolveStoryTraces, createDomainGraph } from '@evidence/model-core';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import { executeOperator } from '@evidence/model-session';
import { createEmptyDomainModel } from '@evidence/schema';
import { chooseOption } from '@evidence/desktop-testing/select';
import { previewDelivery as livePreviewOf } from '@evidence/runtime';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryResult } from '@evidence/desktop-contracts/delivery';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import {
  aiConfigStatus,
  projectSummary,
  type DesktopApiMock,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  commandPatch,
  createReadyChainStoryFixture,
  deferred,
  findGlossary,
  readyCanvas,
  openChainWorkbench,
  readyProject,
  selectCanvasFlow,
  selectStoryTool,
  selectWorkbenchTab,
} from '../../../tests/editorScreenFixture';

async function showEntireStory() {
  const graph = within(
    screen.getByRole('complementary', { name: '伴随四色图' }),
  );
  await graph.findByRole('radio', { name: '整个故事', checked: true });
}

async function locateCanvasRequest(
  canvas = within(screen.getByRole('complementary', { name: '伴随四色图' })),
) {
  await showEntireStory();
  fireEvent.click(canvas.getByRole('button', { name: /^交付请求（/ }));
  const action = canvas.getByRole('button', { name: '定位关联故事' });
  if (action.hasAttribute('aria-haspopup')) {
    fireEvent.keyDown(action, { key: 'Enter' });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: /第 2 步 交付请求/ }),
    );
  } else fireEvent.click(action);
}

function withDeliveryAnalysis(api: DesktopApiMock) {
  vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
    async (input) => ({
      success: true,
      analysis: await livePreviewOf({
        ...api.agentMock.liveModel()!,
        ...input,
      }),
    }),
  );
}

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
      withDeliveryAnalysis(api);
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
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '模拟演练样本已拟定' }],
            done: true,
          },
          input,
        );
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
      if (entry === 'drawer') fireEvent.click(action);
      else {
        fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
          key: 'Enter',
        });
        fireEvent.click(
          await screen.findByRole('menuitem', {
            name: /为前 [0-9]+ 步拟定模拟演练数据/,
          }),
        );
      }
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
    withDeliveryAnalysis(api);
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
      const read = vi.spyOn(api.story, 'read');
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
        expect(
          drawer
            .getAllByRole('region', { name: '工程契约 X 光' })
            .every((region) => region.checkVisibility?.() ?? true),
        ).toBe(true);
        expect(
          drawer.getByRole('region', { name: '字段契约与来源锁' }),
        ).toBeVisible();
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
        expect(read).toHaveBeenCalledWith(
          expect.objectContaining({ flowId: 'late-delivery' }),
        ),
      );
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      const chain = await openChainWorkbench();
      expect(chain.getByRole('tab', { name: '正向联调' })).toBeVisible();
      fireEvent.keyDown(chain.getByRole('tab', { name: '正向联调' }), {
        key: 'Escape',
      });
      expect(screen.queryByRole('dialog', { name: '链式联调' })).toBeNull();
      expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
      fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
      expect(
        screen.getByRole('button', { name: '流程上下文与走查历史' }),
      ).toBeVisible();
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付确认');
      expect(screen.getByRole('group', { name: '故事演练' })).toHaveTextContent(
        '01 / 01',
      );
      if (roundTrips === 1) {
        fireEvent.keyDown(window, { key: 'D', shiftKey: true });
        const reading = drawer.getByLabelText('故事阅读区');
        reading.scrollTop = 130;
        fireEvent.scroll(reading);
        await selectCanvasFlow();
        fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
        fireEvent.click(
          screen.getByRole('button', { name: '流程上下文与走查历史' }),
        );
        fireEvent.click(screen.getByRole('button', { name: '后退 (Alt+[)' }));
        await drawer.findByRole('region', { name: '工程契约 X 光' });
        expect(drawer.getByRole('heading', { name: '逾期交付' })).toBeVisible();
        expect(reading.scrollTop).toBe(130);
        fireEvent.click(
          screen.getByRole('button', { name: '流程上下文与走查历史' }),
        );
        expect(
          screen.getByRole('button', { name: '前进 (Alt+])' }),
        ).toBeEnabled();
      }
    },
  );

  it('shows scenes and What-If in the story rail without a canvas callout when stepping or clicking nodes', async () => {
    const doc = createDesktopStoryFixture({ withFixture: true });
    const api = readyProject(doc);
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(
        resolveStoryTraces(api.agentMock.liveModel()!.document),
        flowId,
      ),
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
    expect(drawer.queryByText('流程步骤')).toBeNull();
    expect(drawer.queryByRole('button', { name: '播放模拟' })).toBeNull();
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    const review = screen.getByRole('region', { name: '业务故事' });
    expect(review.querySelectorAll('[data-story-step]')).toHaveLength(3);
    await locateCanvasRequest(canvas);
    expect(review.querySelector('[aria-current="step"]')).toHaveAttribute(
      'data-story-step',
      '2',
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
    await act(async () => undefined);
    fireEvent.click(
      story.getByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    expect(
      story.getByRole('heading', { name: '如果违约或超时' }),
    ).toBeVisible();
    const confirmation = screen.getByRole('button', { name: /^交付确认（/ });
    fireEvent.click(confirmation);
    fireEvent.click(canvas.getByRole('button', { name: '定位关联故事' }));

    for (let click = 0; click < 2; click += 1) {
      fireEvent.click(confirmation);
      expect(confirmation).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付确认');
    }
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(
      within(screen.getByRole('group', { name: '对象操作' })).getByText(
        '交付确认',
      ),
    ).toBeVisible();
    expect(
      story.getByRole('region', { name: '字段契约与来源锁' }),
    ).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付确认',
    );
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(
      story.getByRole('region', { name: '字段契约与来源锁' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    fireEvent.click(confirmation);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(canvas.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    expect(api.story.read).toHaveBeenCalledOnce();
    fireEvent.click(
      screen.getByRole('button', { name: '流程上下文与走查历史' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '返回业务流全景' }));
    expect(screen.getByRole('group', { name: '故事演练' })).toHaveTextContent(
      '00 / 03',
    );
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
        .filter((label) => label === '端到端旅程' || label === '业务故事导航'),
    ).toEqual(['端到端旅程', '业务故事导航']);
    const journey = left.getByRole('button', { name: /采购结算旅程.*3 幕/ });
    fireEvent.click(journey);
    const acts = within(await left.findByRole('list', { name: '旅程分幕' }));
    const first = acts.getByRole('button', { name: /^1\..*sub1/ });
    const second = acts.getByRole('button', { name: /^2\..*sub2/ });
    const last = acts.getByRole('button', { name: /^3\..*结算/ });
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(second).not.toHaveAttribute('aria-current');
    expect(last).not.toHaveAttribute('aria-current');
    expect(acts.queryByRole('list')).toBeNull();
    expect(
      await within(screen.getByRole('group', { name: '故事演练' })).findByText(
        '01 / 07',
      ),
    ).toBeVisible();

    const reading = screen.getByLabelText('故事阅读区');
    reading.scrollTop = 64;
    fireEvent.scroll(reading);
    fireEvent.click(second);
    expect(second).toHaveAttribute('aria-current', 'true');
    expect(last).not.toHaveAttribute('aria-current');
    const transport = within(screen.getByRole('group', { name: '故事演练' }));
    expect(
      within(screen.getByRole('region', { name: '业务故事' })).getByText(
        /幕 2 · sub2/,
      ),
    ).toBeVisible();
    expect(transport.getByText('04 / 07')).toBeVisible();
    const right = within(screen.getByRole('region', { name: '业务故事' }));
    expect(right.getByRole('heading', { name: /sub2/ })).toBeVisible();
    expect(right.getByRole('article', { name: '业务单据' })).toBeVisible();
    reading.scrollTop = 490;
    fireEvent.scroll(reading);
    const history = (name: string) => {
      fireEvent.click(
        right.getByRole('button', { name: '流程上下文与走查历史' }),
      );
      fireEvent.click(screen.getByRole('button', { name }));
    };
    history('后退 (Alt+[)');
    await waitFor(() =>
      expect(reading.querySelector('[data-story-step="1"]')).toHaveFocus(),
    );
    expect(reading.scrollTop).toBe(64);
    expect(first).toHaveAttribute('aria-current', 'true');
    history('前进 (Alt+])');
    await waitFor(() =>
      expect(reading.querySelector('[data-story-step="4"]')).toHaveFocus(),
    );
    expect(reading.scrollTop).toBe(490);

    fireEvent.click(screen.getByRole('button', { name: '折叠全部' }));
    expect(second).toHaveAttribute('aria-current', 'true');
    expect(left.queryByRole('treeitem')).toBeNull();
    chooseOption(left.getByRole('combobox', { name: '流程类型' }), '业务故事');
    expect(left.queryByRole('region', { name: '端到端旅程' })).toBeNull();
    expect(left.getByRole('region', { name: '业务故事导航' })).toBeVisible();
    expect(transport.getByText('04 / 07')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '收起流程导航' }));
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
    expect(transport.getByText('04 / 07')).toBeVisible();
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
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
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
    const right = await openChainWorkbench();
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
    const stepToggle = (sequence: number) =>
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector<HTMLElement>(
          `[data-story-step="${sequence}"] [data-story-step-toggle]`,
        )!;
    // The rail updates immediately. Wait for the newly selected story's steps.
    await waitFor(() => expect(stepToggle(3)).toBeVisible());
    fireEvent.click(stepToggle(3));
    expect(await right.findByLabelText('请求 URL')).toHaveTextContent(
      `/${primary.steps[2]!.id}`,
    );
    fireEvent.click(stepToggle(2));
    expect(right.getByLabelText('请求 URL')).toHaveTextContent(
      `/${primary.steps[1]!.id}`,
    );
  });

  it('hands the current step from delivery diagnostics to chain debug without running it', async () => {
    const document = createReadyChainStoryFixture();
    const flow = document.stories[0]!;
    const preview = await livePreviewOf({
      rootPath: '/models/procurement',
      document,
      baseDocument: document,
      revision: 0,
    });
    const binding = preview.storyFlows.find(
      ({ storyId }) => storyId === flow.id,
    )!.steps[1]!;
    const route = preview.candidateRoutes.find(
      ({ id }) => id === binding.routeId,
    )!;
    const api = readyProject(document);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: { ...preview, revision: input.revision },
      }),
    );
    const start = vi.spyOn(api.chainDebug, 'startSession');
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    const storyRegion = screen.getByRole('region', { name: '业务故事' });
    const stage = within(storyRegion);
    fireEvent.click(await stage.findByRole('button', { name: '下一步' }));
    const tools = stage.getByRole('button', { name: '故事工具' });
    await selectStoryTool('交付诊断');
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    const context = within(
      delivery.getByRole('region', { name: '当前流程交付诊断' }),
    );
    expect(context.getByRole('heading')).toHaveTextContent('第 2 步');
    fireEvent.click(await context.findByRole('button', { name: '联调此步' }));

    const chain = within(
      await screen.findByRole('dialog', { name: '链式联调' }),
    );
    expect(screen.queryByRole('dialog', { name: '交付中心' })).toBeNull();
    expect(chain.getByRole('combobox', { name: '联调步骤' })).toHaveTextContent(
      '02 · 交付请求',
    );
    expect(
      chain.getByRole('tab', { name: '正向联调', selected: true }),
    ).toBeVisible();
    expect(chain.queryByRole('button', { name: '返回 Bruno 验收' })).toBeNull();
    expect(start).toHaveBeenCalledWith(
      expect.objectContaining({ flowId: flow.id }),
    );
    fireEvent.click(chain.getByRole('button', { name: '请求与响应' }));
    const sample = await chain.findByRole('region', { name: '请求与响应示例' });
    expect(sample).toHaveTextContent('示例 · 未执行');
    expect(sample).toHaveTextContent(route.path);
    expect(invoke).not.toHaveBeenCalled();
    expect(storyRegion.querySelector('[data-story-step="2"]')).toHaveAttribute(
      'aria-current',
      'step',
    );
    fireEvent.click(chain.getByRole('button', { name: '返回交付诊断' }));
    const restored = await screen.findByRole('region', {
      name: '当前流程交付诊断',
    });
    expect(restored).toHaveTextContent('第 2 步');
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('dialog', { name: '交付中心' })).getByRole(
        'button',
        { name: '关闭' },
      ),
    );
    await waitFor(() => expect(tools).toHaveFocus());
  });

  it('returns from chain debug to the pinned central contract and Escape never exits the flow', async () => {
    const api = readyProject(createDesktopStoryFixture());
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('heading', { name: '采购履约流' });
    await locateCanvasRequest();
    const request = screen.getByRole('button', { name: /^交付请求（/ });
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const stage = within(screen.getByRole('region', { name: '业务故事' }));
    await stage.findByRole('region', { name: '字段契约与来源锁' });
    const step = screen
      .getByRole('region', { name: '业务故事' })
      .querySelector('[data-story-step="2"]') as HTMLElement;
    const central = within(step).getByRole('region', { name: '工程契约 X 光' });
    const run = within(central).getByRole('button', { name: '联调此步' });
    await waitFor(() => expect(run).toBeEnabled());
    const start = vi.spyOn(api.chainDebug, 'startSession');
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    fireEvent.click(
      within(central).getByRole('button', { name: '请求与响应' }),
    );
    const sample = await screen.findByRole('region', {
      name: '请求与响应示例',
    });
    expect(sample).toHaveTextContent('示例 · 未执行');
    fireEvent.keyDown(sample, { key: 'Enter', metaKey: true });
    await act(async () => undefined);
    expect(start).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(within(sample).getByRole('button', { name: '正向联调' }));
    expect(invoke).not.toHaveBeenCalled();
    const chain = within(screen.getByRole('dialog', { name: '链式联调' }));
    expect(chain.getAllByRole('tab')).toHaveLength(2);
    fireEvent.click(chain.getByRole('button', { name: '查看中央契约 ↗' }));
    await waitFor(() => expect(central).toHaveFocus());
    expect(screen.queryByRole('dialog', { name: '链式联调' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '业务视角' }));
    const story = await screen.findByRole('region', { name: '业务故事' });
    expect(
      screen.getByRole('button', { name: '流程上下文与走查历史' }),
    ).toBeVisible();
    expect(request).toHaveAttribute('aria-pressed', 'false');
    expect(
      await within(story).findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('交付请求');
    fireEvent.keyDown(story, { key: 'Escape', repeat: true });
    expect(story).toBeVisible();
    fireEvent.keyDown(story, { key: 'Escape' });
    expect(
      screen.getByRole('button', { name: '流程上下文与走查历史' }),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
  });

  it('keeps the pinned step and engineering lens when an external edit deletes the selected object', async () => {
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
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(
        resolveStoryTraces(api.agentMock.liveModel()!.document),
        flowId,
      ),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    await showEntireStory();
    fireEvent.click(screen.getByRole('button', { name: /^临时资料角色（/ }));
    expect(screen.getByRole('group', { name: '对象操作' })).toHaveTextContent(
      '临时资料角色',
    );
    const document = createDesktopStoryFixture();
    document.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!.label = '外部更新交付请求';
    api.setReloadResult({
      success: true,
      persistenceId: 'reloaded',
      project: projectSummary(),
      document,
      issues: [],
    });
    act(() => {
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 0,
        kind: 'conflict',
        error: '外部源文件已更新',
      });
    });
    expect(screen.queryByRole('button', { name: '如果违约或超时' })).toBeNull();
    expect(screen.queryByRole('region', { name: '如果违约或超时' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '取消',
      }),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      await screen.findByRole('button', { name: '放弃修改并重新加载' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: '对象操作' })).toBeNull(),
    );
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

  it('reads and navigates a different story while delivery is pending and after it fails', async () => {
    const document = createDesktopStoryFixture();
    const primary = document.stories[0]!;
    const alternate = structuredClone(primary);
    alternate.id = 'zz-other-procurement';
    alternate.title = '另一条采购履约流';
    alternate.steps[0]!.narration = '另一条采购流从签署采购协议开始。';
    alternate.steps[1]!.narration = '另一条采购流现在发起交付请求。';
    alternate.steps = alternate.steps.map((step) => ({
      ...step,
      basedOn: step.basedOn.map((ref) => ref.replace(primary.id, alternate.id)),
    }));
    document.stories.push(alternate);
    const api = readyProject(document);
    const pending = deferred<LiveDeliveryResult>();
    const preview = vi
      .spyOn(api.projects, 'deliveryLivePreview')
      .mockReturnValue(pending.promise);
    const read = vi.spyOn(api.story, 'read');
    const step = vi.spyOn(api.story, 'step');
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await stage.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    await waitFor(() => expect(preview).toHaveBeenCalled());

    await selectCanvasFlow(/另一条采购履约流/);
    expect(
      await stage.findByText(alternate.steps[0]!.narration!),
    ).toBeVisible();
    expect(stage.getByText('正在分析示例就绪状态…')).toBeVisible();
    fireEvent.click(stage.getByRole('button', { name: '下一步' }));
    expect(
      await stage.findByText(alternate.steps[1]!.narration!),
    ).toBeVisible();
    expect(stage.getByText('02 / 03')).toBeVisible();
    await waitFor(() =>
      expect(step).toHaveBeenCalledWith(
        expect.objectContaining({
          flowId: alternate.id,
          stepRef: `${alternate.id}#${alternate.steps[1]!.id}`,
        }),
      ),
    );

    await act(async () =>
      pending.resolve({
        success: false,
        revision: api.agentMock.liveModel()!.revision,
        error: '交付分析失败',
      }),
    );
    expect(await stage.findByText('示例就绪分析失败')).toBeVisible();
    expect(stage.getByText(alternate.steps[1]!.narration!)).toBeVisible();
    const primaryName = / · 采购履约流(?: ·|$)/;
    const navigation = await selectCanvasFlow(primaryName);
    expect(
      await stage.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(
      navigation.getByRole('treeitem', { name: primaryName }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(read.mock.calls.map(([{ flowId }]) => flowId)).toEqual([
      primary.id,
      alternate.id,
    ]);
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toEqual([]);
  });

  it('shows an empty flow drawer only for an empty canvas', async () => {
    const api = readyProject(createEmptyDomainModel());
    api.story.read = vi.fn();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(screen.getByText('暂无业务流')).toBeVisible();
    expect(api.story.read).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    const palette = within(
      await screen.findByRole('dialog', { name: '快速命令' }),
    );
    for (const name of ['故事工具', '修改意见', '假设违约或超时'])
      expect(palette.getByRole('option', { name })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    expect(
      palette.getByRole('option', { name: '待确认收件箱 · 口径与争议' }),
    ).toHaveAttribute('aria-disabled', 'false');
  });

  it('loads structural step previews by exact flow and step references', async () => {
    const api = readyProject();
    const rootPath = '/models/procurement';
    const opened = await api.projects.open(rootPath);
    if (!opened.success || !opened.snapshot) throw Error('missing workspace');
    const scope = { rootPath, revision: opened.snapshot.revision };
    const structural = opened.snapshot.flows?.find(
      (flow) => flow.source === 'structural',
    );
    if (!structural) throw Error('missing structural flow');
    const { flow } = await api.story.read({
      ...scope,
      flowId: structural.flowId,
    });
    const [step] = flow.steps;
    const input = { ...scope, flowId: flow.flowId, stepRef: step.ref };

    await expect(api.story.step(input)).resolves.toMatchObject({
      preview: { flowKind: 'primary' },
      triggers: expect.any(Array),
    });
    await expect(
      api.story.step({ ...input, stepRef: step.stepId }),
    ).rejects.toThrow('STEP_NOT_FOUND');
    await expect(
      api.story.step({ ...input, flowId: 'missing' }),
    ).rejects.toThrow('STEP_NOT_FOUND');
    await expect(
      api.story.simulate({ ...input, triggerId: 'missing' }),
    ).rejects.toThrow('TRIGGER_NOT_FOUND');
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
    await locateCanvasRequest();
    const receipt = await screen.findByRole('article', { name: '业务单据' });
    expect(receipt).toHaveTextContent('交付请求');
    fireEvent.click(
      await screen.findByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /未收到履约确认/ }),
    );
    expect(
      await screen.findByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('仅标出受影响环节');
    fireEvent.click(screen.getByRole('button', { name: '清除异常高亮' }));
    expect(screen.queryByRole('region', { name: '后续故事中断' })).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
    expect(document.stories).toEqual([]);
  });

  it('evaluates an overdue request offline and can play its previously modeled branch', async () => {
    let document = createDesktopStoryFixture();
    const [, requestStep, confirmationStep] = document.stories[0]!.steps;
    confirmationStep.asOf = '2026-11-11T10:00:00Z';
    document = executeOperator(document, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
            condition: '请求过期且未交付',
            breachRule: deliveryTimeoutRule,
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
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    await selectCanvasFlow();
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
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    fireEvent.click(await sandbox.findByRole('button', { name: /^到期仍未/ }));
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
      await sandbox.findByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('第 3 步 · 交付确认');
    fireEvent.click(screen.getByRole('radio', { name: '当前步骤' }));
    expect(
      screen.getByRole('button', { name: '定位第 3 步：交付确认' }),
    ).toBeDisabled();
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
    await waitFor(() =>
      expect(
        sandbox.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('仲裁移交'),
    );
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[aria-current="step"]'),
    ).toHaveTextContent('仲裁移交');
    fireEvent.click(
      await screen.findByRole('button', { name: '流程上下文与走查历史' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '返回《采购履约流》' }),
    );
    await waitFor(() =>
      expect(
        sandbox.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('交付请求'),
    );
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[aria-current="step"]'),
    ).toHaveAttribute('data-story-step', '2');
  });

  it('sends an open-ended exception with the current request and no deterministic trigger', async () => {
    const document = createDesktopStoryFixture();
    const request = document.stories[0]!.steps[1]!;
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    expect(
      await screen.findByRole('button', { name: /^到期仍未/, pressed: false }),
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
        stepRef: `procurement#${request.id}`,
        entityId: request.workObjectRef,
      }),
    );
  });

  it('continues a multi-turn What-If interview and reviews a compensation fork in playback', async () => {
    const document = createDesktopStoryFixture();
    document.rules = [];
    const [, request, receipt] = document.stories[0]!.steps;
    const breachAsOf = '2026-11-12T09:00:00.000Z';
    receipt.asOf = '2026-11-11T08:30:00Z';
    const label = '双方逐项复核后共同签署的用户故事交付验收凭证';
    document.entities.find(({ id }) => id === receipt.workObjectRef)!.label =
      label;
    const condition = `超期后才出具《${label}》`;
    const exceptionStory = '供应方申请补验。';
    const confirmedStory = '由采购方复核并出具补验回执，确认这个处置，请记录。';
    const followUp = '由谁复核，凭什么确认补验完成？';
    const api = readyProject(document);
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
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: followUp }],
            done: true,
          },
          input,
        );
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
                breachRule: deliveryTimeoutRule,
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
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '已生成补验分支，请复核。' }],
            done: true,
          },
          input,
        );
      }
      return result;
    };
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    await act(async () => undefined);
    fireEvent.click(
      pane.getByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    for (const name of [/^到期仍未/, /^超时后才/]) {
      const card = await pane.findByRole('button', { name });
      expect(card).toHaveTextContent(`《${label}》`);
      fireEvent.click(card);
      await waitFor(() => expect(card).toHaveAttribute('aria-pressed', 'true'));
      expect(
        await pane.findByRole('region', { name: '后续故事中断' }),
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
    expect(saved.rules.filter(({ kind }) => kind === 'breach')).toEqual([
      expect.objectContaining(deliveryTimeoutRule),
    ]);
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
          values: { expired_at: breachAsOf },
        },
      ],
    });
    expect(
      createDomainGraph(saved).breachOutcomesOf(request.workObjectRef),
    ).toMatchObject([
      {
        kind: 'compensation_pair',
        edge: { notes: condition, breachRuleRef: deliveryTimeoutRule.id },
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
    await act(async () => undefined);
    expect(
      pane.getByRole('region', { name: '已约定的异常处置' }),
    ).toHaveTextContent(condition);
  });

  it('reviews a correction to the current rule in the shared conversation and recalculates the story', async () => {
    const document = createDesktopStoryFixture();
    const request = document.stories[0]!.steps[1]!;
    const rule = document.rules[0]!;
    const expression =
      'confirmation.confirmed_at <= request.expired_at + duration("24h")';
    const authorization = '双方已确认可在原期限后一日内签收，请修订完成规则。';
    const api = readyProject(document);
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(
        resolveStoryTraces(api.agentMock.liveModel()!.document),
        flowId,
      ),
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
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '已更新完成规则，请复核。' }],
            done: true,
          },
          input,
        );
      } else {
        expect(input.text).toContain('放行依据');
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '双方同意的展期是多久？' }],
            done: true,
          },
          input,
        );
      }
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const pane = within(screen.getByRole('region', { name: '业务故事' }));
    await act(async () => undefined);
    fireEvent.click(
      pane.getByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      await pane.findByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('交付确认');
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '质疑当前判定规则' }),
    );
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    await within(dock).findByText('双方同意的展期是多久？');
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: authorization } });
    const send = screen.getByRole('button', { name: '发送推演请求' });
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
      expect(vi.mocked(api.story.read).mock.lastCall?.[0].revision).toBe(
        api.agentMock.liveModel()!.revision,
      ),
    );
    fireEvent.click(await pane.findByRole('button', { name: /^超时后才/ }));
    expect(
      await pane.findByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('交付确认');
    expect(dock).toHaveTextContent('双方同意的展期是多久？');
    expect(dock).toHaveTextContent(authorization);
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-step="2"]'),
    ).toHaveAttribute('aria-current', 'step');
  });

  it('plays on the stage with the companion graph folded', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(undefined, flowId),
    );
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
    await selectCanvasFlow();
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

  it('reopens the collapsed current step and focuses it on a fresh command', async () => {
    const api = readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const reading = await screen.findByLabelText('故事阅读区');
    const jump = async () => {
      fireEvent.keyDown(window, { key: 'k', metaKey: true });
      fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
        target: { value: '交付请求' },
      });
      const results = within(
        await screen.findByRole('group', { name: '流程与步骤' }),
      );
      fireEvent.click(
        results.getByRole('option', { name: /2\. 交付请求 · 发起/ }),
      );
      await waitFor(() =>
        expect(reading.querySelector('[data-story-step="2"]')).toHaveFocus(),
      );
    };
    await jump();
    const toggle = within(reading).getByRole('button', {
      name: /发起.*交付请求/,
      expanded: true,
    });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await jump();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(api.calls.persistence).toEqual([]);
  });

  it('reveals a command-palette target and reopens the companion graph at the pinned step', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(screen.getByRole('group', { name: '故事演练' })).toHaveTextContent(
      '02 / 03',
    );
    const story = screen.getByRole('region', { name: '业务故事' });
    fireEvent.keyDown(window, { key: 'i', metaKey: true });
    expect(story).toBeVisible();
    expect(screen.getByRole('button', { name: '展开伴随图' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: '交付确认' },
    });
    fireEvent.click(
      within(screen.getByRole('group', { name: '业务对象' })).getByRole(
        'option',
        { name: /交付确认/ },
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: '交付确认（履约确认）',
        }),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(story).toBeVisible();
    expect(screen.getByRole('group', { name: '故事演练' })).toHaveTextContent(
      '02 / 03',
    );
  });

  it('opens the selected domain acceptance step and returns without running a request', async () => {
    const model = createCatalogModel();
    const api = readyProject(model);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/catalog" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'e', metaKey: true });
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    selectWorkbenchTab('Bruno 黑盒验收');
    const section = await delivery.findByText(/^Bruno 验收用例 ·/);
    if (!section.closest('details')?.open) fireEvent.click(section);
    chooseOption(
      await delivery.findByRole('combobox', { name: '验收流程' }),
      '出版',
    );
    const cases = within(
      await delivery.findByRole('list', { name: '验收用例' }),
    );
    fireEvent.click(
      cases.getByRole('button', { name: /第 2 步 · thing.chapter/ }),
    );
    fireEvent.click(delivery.getByRole('button', { name: '打开联调' }));
    const drawer = within(
      await screen.findByRole('dialog', { name: '链式联调' }),
    );
    expect(
      drawer.getByRole('combobox', { name: '联调步骤' }),
    ).toHaveTextContent(/^02 ·/);
    fireEvent.click(drawer.getByRole('button', { name: '返回 Bruno 验收' }));
    expect(
      await screen.findByRole('button', {
        name: /第 2 步 · thing.chapter/,
        pressed: true,
      }),
    ).toBeVisible();
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);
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
    readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(
      await stage.findByRole('button', { name: /发起.*交付请求/ }),
    );
    await selectStoryTool('聚合生命周期');
    const zoom = within(
      await screen.findByRole('region', { name: '领域生命周期' }),
    );
    expect(
      zoom.getByRole('heading', { name: '弹性边界独立性契约' }),
    ).toBeVisible();
    expect(zoom.getByText(/交付请求 → party.publisher/)).toBeVisible();
    expect(zoom.getByText('Intro')).toBeVisible();
    expect(zoom.getByText('未声明边界隔离约束。')).toBeVisible();
    expect(screen.getByRole('region', { name: '领域聚合' })).toBeVisible();
    fireEvent.click(zoom.getByRole('button', { name: '商品采购' }));
    expect(
      zoom.getByRole('heading', { name: '商品采购 · 聚合生命周期' }),
    ).toBeVisible();
    fireEvent.click(zoom.getByRole('button', { name: '上一个边界' }));
    expect(
      zoom.getByRole('heading', { name: '目录 · 聚合生命周期' }),
    ).toBeVisible();
    fireEvent.click(zoom.getByRole('button', { name: '下一个边界' }));
    expect(
      zoom.getByRole('heading', { name: '商品采购 · 聚合生命周期' }),
    ).toBeVisible();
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
    readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    const graph = await screen.findByRole('complementary', {
      name: '伴随四色图',
    });
    await selectCanvasFlow();
    fireEvent.click(await screen.findByRole('button', { name: '对比变化点' }));
    const comparison = within(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    );
    expect(comparison.getByRole('combobox')).toHaveTextContent(
      alternative.title,
    );
    expect(
      await comparison.findByRole('radio', { name: '单侧步骤 1' }),
    ).toBeVisible();
    const rows = comparison.getAllByRole('article');
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      const toggle = row.querySelector<HTMLElement>(
        '[data-variation-row-toggle]',
      )!;
      if (toggle.getAttribute('aria-expanded') === 'false')
        fireEvent.click(toggle);
    }
    const unmatched = comparison.getByText('无对应步骤').parentElement!;
    expect(
      within(unmatched).queryByRole('button', { name: /查看这一步/ }),
    ).toBeNull();
    fireEvent.click(
      within(rows[1]!).getByRole('button', {
        name: alternative.title + ' · 查看这一步',
      }),
    );
    expect(
      await screen.findByRole('heading', { name: alternative.title }),
    ).toBeVisible();
    await within(screen.getByRole('group', { name: '故事演练' })).findByText(
      '02 / 02',
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '返回双例同屏对照' }),
    );
    expect(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    ).toBeVisible();
    expect(screen.getByRole('complementary', { name: '伴随四色图' })).toBe(
      graph,
    );
    fireEvent.click(screen.getByRole('button', { name: '返回全景履约故事' }));
    expect(
      await screen.findByRole('heading', { name: base.title }),
    ).toBeVisible();
    await within(screen.getByRole('group', { name: '故事演练' })).findByText(
      '01 / 03',
    );
    expect(screen.getByRole('complementary', { name: '伴随四色图' })).toBe(
      graph,
    );
  });

  it('retries a failed story on the stage and restores the current document in the rail', async () => {
    const api = readyProject(createDesktopStoryFixture());
    const read = api.story.read;
    api.story.read = vi
      .fn(read)
      .mockRejectedValueOnce(new Error('故事正文暂不可用'));
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const banner = within(screen.getByRole('region', { name: '业务故事' }));
    expect(await banner.findByRole('alert')).toHaveTextContent(
      '故事正文暂不可用',
    );
    fireEvent.click(banner.getByRole('button', { name: '重新读取' }));
    const receipts = await screen.findAllByRole('article', {
      name: '业务单据',
    });
    expect(receipts[0]).toHaveTextContent('采购协议');
    expect(banner.queryByRole('alert')).toBeNull();
    expect(api.story.read).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['playback button', '{ArrowRight}', 1, 1],
    ['playback button', '{ArrowLeft}', 1, 1],
    ['playback button', '{ArrowLeft}', 2, 2],
    ['playback button', '{Escape}', 1, 1],
    ['playback button', '{Alt>}[BracketLeft]{/Alt}', 1, 1],
    ['playback button', '{Alt>}[BracketRight]{/Alt}', 1, 1],
    ['playback button', '{Enter}', 1, 1],
    ['story reading area', '{ArrowLeft}', 1, 1],
    ['story reading area', '{Alt>}[BracketLeft]{/Alt}', 1, 1],
    ['story reading area', '{Alt>}[BracketRight]{/Alt}', 1, 1],
    ['story reading area', '{ArrowRight}', 1, 2],
    ['story reading area', '{ArrowLeft}', 2, 1],
  ] as const)(
    'pauses keyboard-started rehearsal in the %s with %s at step %i',
    async (focus, key, initialStep, expectedStep) => {
      const api = readyProject(createDesktopStoryFixture());
      api.story.read = vi.fn(async ({ flowId }) =>
        storySnapshot(undefined, flowId),
      );
      const step = vi.spyOn(api.story, 'step');
      const startSession = vi.spyOn(api.chainDebug, 'startSession');
      const invoke = vi.spyOn(api.chainDebug, 'invoke');
      const { container } = render(
        <EditorScreen rootPath="/models/procurement" />,
      );
      await readyCanvas();
      expect(
        await screen.findByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('采购协议');
      const group = screen.getByRole('group', { name: '故事演练' });
      const transport = within(group);
      expect(transport.getByRole('button', { name: '上一步' })).toBeDisabled();
      const next = transport.getByRole('button', { name: '下一步' });
      expect(next).toBeEnabled();
      if (initialStep === 2) {
        fireEvent.click(next);
        await waitFor(() =>
          expect(
            screen.getByRole('article', { name: '业务单据' }),
          ).toHaveTextContent('交付请求'),
        );
      }
      expect(transport.getByText(`0${initialStep} / 03`)).toBeVisible();
      const play = transport.getByRole('button', { name: '开始演练' });
      const context = screen.getByRole('button', {
        name: '流程上下文与走查历史',
      });
      const reading = group.closest<HTMLElement>(
        '[data-workbench-story-reading]',
      )!;
      const canvas = container.querySelector('[data-region="canvas-stage"]');
      const originalStepRequests = step.mock.calls.length;
      const expectedRef = storySnapshot().flow.steps[expectedStep - 1]!.ref;
      const alreadyRead = step.mock.calls.some(
        ([request]) => request.stepRef === expectedRef,
      );
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        const press = async (keys: string) => {
          const input = user.keyboard(keys);
          // Testing Library drains pending updates with a zero-delay timer.
          await vi.advanceTimersByTimeAsync(10);
          await input;
        };
        act(() => context.focus());
        await press('{Tab}');
        expect(play).toHaveFocus();
        await press('{Enter}');
        expect(transport.getByRole('button', { name: '暂停演练' })).toBe(play);
        expect(play).toHaveFocus();

        if (focus === 'story reading area') {
          act(() => reading.focus());
          expect(reading).toHaveFocus();
          expect(transport.getByRole('button', { name: '暂停演练' })).toBe(
            play,
          );
        }
        await press(key);
        expect(transport.getByText(`0${expectedStep} / 03`)).toBeVisible();
        expect(transport.getByRole('button', { name: '开始演练' })).toBe(play);
        if (key === '{Escape}') expect(canvas).toHaveFocus();
        else if (focus === 'playback button') expect(play).toHaveFocus();

        await act(async () => vi.advanceTimersByTimeAsync(3801));
        expect(transport.getByText(`0${expectedStep} / 03`)).toBeVisible();
        expect(
          transport.getByRole('button', { name: '开始演练' }),
        ).toBeEnabled();
        expect(
          step.mock.calls
            .slice(originalStepRequests)
            .map(([request]) => request.stepRef),
        ).toEqual(alreadyRead ? [] : [expectedRef]);
        expect(
          screen.getByRole('article', { name: '业务单据' }),
        ).toHaveTextContent(expectedStep === 1 ? '采购协议' : '交付请求');
        expect(startSession).not.toHaveBeenCalled();
        expect(invoke).not.toHaveBeenCalled();
        expect(api.calls.persistence).toHaveLength(0);
        expect(api.calls.prompt).toHaveLength(0);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('pauses title rehearsal for lens changes and ignores a late step after AI focus', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(undefined, flowId),
    );
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    const startSession = vi.spyOn(api.chainDebug, 'startSession');
    const step = api.story.step;
    let release: (() => void) | undefined;
    api.story.step = vi.fn(async (input) => {
      if (input.stepRef === storySnapshot().flow.steps[1]!.ref)
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      return step(input);
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const transport = within(
      await screen.findByRole('group', { name: '故事演练' }),
    );
    await waitFor(() => expect(transport.getByText('01 / 03')).toBeVisible());
    const projectionCalls = vi.mocked(api.story.read).mock.calls.length;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      fireEvent.click(transport.getByRole('button', { name: '开始演练' }));
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      await act(async () => vi.advanceTimersByTimeAsync(3800));
      expect(transport.getByText('01 / 03')).toBeVisible();
      fireEvent.click(transport.getByRole('button', { name: '开始演练' }));
      await act(async () => vi.advanceTimersByTimeAsync(3800));
      expect(transport.getByText('02 / 03')).toBeVisible();
      await act(async () => vi.advanceTimersByTimeAsync(7600));
      expect(transport.getByText('02 / 03')).toBeVisible();
      expect(transport.getByRole('button', { name: '暂停演练' })).toBeEnabled();
      fireEvent.focusIn(document.querySelector('[data-canvas-composer]')!);
      expect(transport.getByRole('button', { name: '开始演练' })).toBeEnabled();
      await act(async () => release?.());
      await act(async () => vi.advanceTimersByTimeAsync(3800));
      expect(transport.getByText('02 / 03')).toBeVisible();
      fireEvent.click(transport.getByRole('button', { name: '开始演练' }));
      await act(async () => vi.advanceTimersByTimeAsync(3800));
      expect(transport.getByText('03 / 03')).toBeVisible();
      expect(transport.getByRole('button', { name: '下一步' })).toBeDisabled();
      fireEvent.click(transport.getByRole('button', { name: '重新演练' }));
      expect(transport.getByText('01 / 03')).toBeVisible();
      fireEvent.click(transport.getByRole('button', { name: '暂停演练' }));
      await act(async () => vi.advanceTimersByTimeAsync(7600));
      expect(transport.getByText('01 / 03')).toBeVisible();
      expect(api.story.read).toHaveBeenCalledTimes(projectionCalls);
      expect(startSession).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
      expect(api.calls.persistence).toHaveLength(0);
      expect(api.calls.prompt).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('pauses rehearsal for the glossary and leaves the focused step paused on return', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(undefined, flowId),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const play = screen.getByRole('button', { name: '开始演练' });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);
    expect(screen.getByRole('button', { name: '暂停演练' })).toBeEnabled();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await findGlossary();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    fireEvent.keyDown(glossary, { key: '1', metaKey: true });
    await waitFor(() => expect(glossary).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '开始演练' })).toBeEnabled();
    expect(
      await screen.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('交付请求');
    expect(api.story.read).toHaveBeenCalledTimes(1);
  });
});
