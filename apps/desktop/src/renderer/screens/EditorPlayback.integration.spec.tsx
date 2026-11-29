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
  extractExceptionStory,
  projectStoryFacts,
  type StoryAgent,
} from '@evidence-poc/evidence-agent';
import type { StoryInvalidatedEvent } from '@evidence-poc/desktop-contracts/story';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import {
  resolveStoryTraces,
  createDomainGraph,
  recordBreachOutcomeMutator,
} from '@evidence-poc/evidence-model-core';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import { projectSummary } from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { readyCanvas, readyProject } from '../../../tests/editorScreenFixture';

describe('Editor playback', () => {
  it('replaces the canvas with a synchronized story and adopts external edits after a reload', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async ({ document }) =>
      storySnapshot(resolveStoryTraces(document!)),
    );
    let invalidate: (event: StoryInvalidatedEvent) => void = () => undefined;
    const unsubscribe = vi.fn();
    api.story.onInvalidated = (listener) => {
      invalidate = listener;
      return unsubscribe;
    };
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    expect(api.story.load).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('聚焦范围'), {
      target: { value: 'context.catalog' },
    });
    const launch = screen.getByRole('button', { name: '放映业务流' });
    expect(
      screen.getByRole('complementary', { name: '实体目录' }),
    ).toBeVisible();
    expect(launch).not.toHaveAttribute('aria-pressed');
    fireEvent.click(launch);
    expect(screen.getByText('领域故事图')).toBeVisible();
    const stage = within(screen.getByRole('region', { name: '领域故事图' }));
    expect(
      container.querySelector('[data-region="canvas-viewport"]'),
    ).toBeNull();
    expect(screen.queryByLabelText('副视口')).toBeNull();
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(details).toBeVisible();
    expect(
      screen.queryByRole('complementary', { name: '实体目录' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: '实体目录' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.queryByRole('region', { name: '实体属性检视' })).toBeNull();
    expect(
      await stage.findByRole('button', { current: 'step' }),
    ).toHaveAccessibleName(/^第 1 步/);
    fireEvent.click(stage.getByRole('button', { name: /^第 2 步/ }));
    const sheet = () =>
      within(details).getByRole('article', { name: '业务单据' });
    expect(sheet()).toHaveTextContent('交付请求');
    expect(stage.getByRole('button', { current: 'step' })).toHaveAccessibleName(
      /^第 2 步/,
    );
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    expect(sheet()).toHaveTextContent('交付确认');
    expect(stage.getByRole('button', { current: 'step' })).toHaveAccessibleName(
      /^第 3 步/,
    );
    fireEvent.click(screen.getByRole('button', { name: /上一步/ }));
    const document = createDesktopStoryFixture();
    document.entities.find(({ id }) => id === 'evidence.contract')!.label =
      '外部更新采购协议';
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
      invalidate({ rootPath: '/models/procurement' });
    });
    expect(stage.queryByText('外部更新采购协议')).toBeNull();
    expect(
      within(details).getByRole('button', { name: '定位结构画布' }),
    ).toBeDisabled();
    expect(
      within(details).getByRole('button', { name: '推演此步' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '从磁盘重载' }));
    expect(await stage.findByText('外部更新采购协议')).toBeVisible();
    expect(stage.getByRole('button', { current: 'step' })).toHaveAccessibleName(
      /^第 2 步/,
    );
    expect(api.story.load).toHaveBeenLastCalledWith(
      expect.objectContaining({ document }),
    );
    fireEvent.click(screen.getByRole('button', { name: '退出放映' }));
    expect(
      container.querySelector('[data-region="canvas-viewport"]'),
    ).toBeVisible();
    expect(screen.queryByRole('region', { name: '领域故事图' })).toBeNull();
    expect(screen.getByRole('button', { name: '放映业务流' })).toHaveFocus();
    expect(screen.queryByLabelText('业务流放映控制')).toBeNull();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(screen.getByRole('region', { name: '实体属性检视' })).toBeVisible();
    expect(
      screen.getByRole('complementary', { name: '实体目录' }),
    ).toBeVisible();
    expect(unsubscribe).toHaveBeenCalled();
    expect(screen.getByLabelText('聚焦范围')).toHaveValue('context.catalog');
  });

  it('opens the selected canvas example, switches stories and reveals the chosen document on the canvas', async () => {
    const document = createDesktopStoryFixture();
    const request = document.entities.find(
      ({ id }) => id === 'evidence.request',
    );
    if (request?.category !== 'evidence')
      throw new Error('Missing request fixture');
    document.entities.push({
      ...request,
      id: 'request.refund',
      label: '退款请求',
      contextRef: 'context.catalog',
    });
    document.stories.push({
      type: 'story',
      id: 'refund',
      title: '退款业务',
      kind: 'primary',
      steps: [
        {
          id: 'return',
          sequence: 1,
          actorRef: 'role.supplier',
          activity: '退还',
          workObjectRef: 'request.refund',
          asOf: '2026-11-12T08:00:00Z',
          basedOn: [],
          values: {},
        },
      ],
    });
    const api = readyProject(document);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.change(screen.getByLabelText('聚焦范围'), {
      target: { value: 'context.procurement' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: '交付确认（Delivery Confirmation）（履约确认）',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    expect(await screen.findByText('第 3/3 步')).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '推演与分支' }), {
      button: 0,
    });
    const sandbox = within(
      screen.getByRole('region', { name: 'What-If 业务沙盘' }),
    );
    expect(sandbox.getByText(/履约确认记录已达成的履约结果/)).toBeVisible();
    expect(
      sandbox.queryByRole('textbox', { name: '讲出接下来的异常故事' }),
    ).toBeNull();
    fireEvent.click(sandbox.getByRole('button', { name: /^前往「交付请求/ }));
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: '选择业务流' }), {
      target: { value: 'refund' },
    });
    expect(await screen.findByText('第 1/1 步')).toBeVisible();
    expect(screen.getByRole('combobox', { name: '选择业务流' })).toHaveValue(
      'refund',
    );
    expect(
      screen.getByRole('tab', { name: '推演与分支', selected: true }),
    ).toBeVisible();
    const stage = within(screen.getByRole('region', { name: '领域故事图' }));
    fireEvent.click(
      stage.getByRole('button', { name: '定位结构画布 · 退款请求' }),
    );
    expect(screen.queryByRole('region', { name: '领域故事图' })).toBeNull();
    expect(
      screen.getByRole('button', { name: '退款请求（履约请求）' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: '退款请求（履约请求）' }),
    ).not.toHaveAttribute('aria-disabled');
    expect(
      screen.getByRole('region', { name: '实体属性检视' }),
    ).toHaveTextContent('退款请求');
  });

  it('restores the camera on exit without replaying zoom commands from either stage', async ({
    onTestFinished,
  }) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = async () => storySnapshot();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const camera = () =>
      container.querySelector<HTMLElement>('.react-flow__viewport')?.style
        .transform;
    await waitFor(() => expect(camera()).toMatch(/scale\(0\./));
    const before = camera();
    fireEvent.keyDown(window, { key: '=', metaKey: true });
    await waitFor(() => expect(camera()).not.toBe(before));
    const zoomed = camera();
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    expect(
      await screen.findByRole('list', { name: '领域故事步骤' }),
    ).toBeVisible();
    fireEvent.keyDown(window, { key: '-', metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: '退出放映' }));
    await waitFor(() => expect(camera()).toBe(zoomed));
  });

  it('loads the adopted disk version for a new walkthrough', async () => {
    const api = readyProject();
    api.story.load = vi.fn(async () => storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const document = createDesktopStoryFixture();
    document.entities.find(({ id }) => id === 'evidence.contract')!.label =
      '进入前的外部修改';
    api.projects.open = vi.fn(async () => ({
      success: true as const,
      project: projectSummary(),
      document,
      issues: [],
    }));
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 0,
        kind: 'conflict',
        error: '外部源文件已更新',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: '从磁盘重载' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '放映业务流' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    await waitFor(() => expect(api.story.load).toHaveBeenCalledOnce());
    expect(api.story.load).toHaveBeenCalledWith(
      expect.objectContaining({ document }),
    );
  });

  it.each([
    { label: 'an empty model', document: createEmptyDomainModel() },
    {
      label: 'a request without flow examples',
      document: createDesktopFixture(),
    },
  ])('keeps playback disabled for $label', async ({ document }) => {
    const api = readyProject(document);
    api.story.load = vi.fn();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(screen.getByRole('button', { name: '放映业务流' })).toBeDisabled();
    expect(screen.getByText(/在场景工作台创建故事并添加步骤/)).toBeVisible();
    expect(api.story.load).not.toHaveBeenCalled();
  });

  it('records and reverts a lawsuit after evaluating an overdue request offline', async () => {
    const document = createDesktopStoryFixture();
    const [, requestStep, confirmationStep] = document.stories[0]!.steps;
    requestStep.values = {
      started_at: requestStep.asOf,
      expired_at: '2026-11-11T09:00:00Z',
    };
    confirmationStep.asOf = '2026-11-11T10:00:00Z';
    confirmationStep.values = { confirmed_at: confirmationStep.asOf };
    recordBreachOutcomeMutator(document, {
      requestRef: 'evidence.request',
      forkSource: { storyId: 'procurement', stepId: requestStep.id },
      condition: '请求过期且未交付',
      breachRule: {
        id: 'rule.delivery-timeout',
        label: '未按期交付',
        description: '未在期限内取得交付确认。',
        bindings: {
          request: { ref: 'evidence.request' },
          confirmations: { ref: 'evidence.confirmation', cardinality: 'many' },
          now: { type: 'timestamp' },
        },
        expression:
          'now > request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
      },
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: { id: 'evidence.arbitration', label: '仲裁移交' },
      },
    });
    const api = readyProject(document);
    api.aiConfig.getStatus = async () => ({
      isConfigured: false,
      activeProviderId: null,
      activeModelId: null,
      activeModelName: null,
      agentDir: '/test/pi',
      thinkingLevel: 'off',
      availableModels: [],
    });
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
    api.story.extractExceptionStory = vi.fn();
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    await screen.findByText(/^步骤 1\/3/);
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    expect(screen.getByText(/^步骤 2\/3：交付请求/)).toBeVisible();
    const details = within(screen.getByRole('region', { name: '业务故事' }));
    fireEvent.mouseDown(details.getByRole('tab', { name: '推演与分支' }), {
      button: 0,
    });
    const sandbox = within(
      details.getByRole('tabpanel', { name: '推演与分支' }),
    );
    fireEvent.click(sandbox.getByRole('button', { name: /^逾期未交/ }));
    expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
    expect(
      sandbox.getByRole('list', { name: '履约推演结论' }),
    ).toHaveTextContent('未按期交付 · 触发违约');
    expect(
      sandbox.getByRole('region', { name: '合同已有处置约定' }),
    ).toHaveTextContent('请求过期且未交付');
    expect(
      sandbox.getByRole('button', { name: '放映约定分支「仲裁移交」' }),
    ).toBeEnabled();
    expect(
      sandbox.getByRole('region', { name: '下游协同阻断' }),
    ).toHaveTextContent('第 3 幕 · 交付确认');
    const stage = within(screen.getByRole('region', { name: '领域故事图' }));
    expect(stage.getByRole('button', { name: /^第 3 步/ })).toBeDisabled();
    expect(next).toBeDisabled();
    expect(api.calls.persistence).toHaveLength(0);
    const form = sandbox.getByRole('form', { name: '固化违约分支' });
    fireEvent.change(within(form).getByLabelText('已确认的触发条件'), {
      target: { value: '到期仍未交付且协商失败' },
    });
    fireEvent.click(within(form).getByRole('radio', { name: '启动终极救济' }));
    fireEvent.change(within(form).getByLabelText('救济方式'), {
      target: { value: 'lawsuit' },
    });
    fireEvent.click(within(form).getByRole('button', { name: '保存救济分支' }));
    const review = await details.findByRole('region', { name: '违约分支复核' });
    expect(review).toHaveTextContent('启动终极救济 · 到期仍未交付且协商失败');
    expect(details.queryByRole('button', { name: '定位结构画布' })).toBeNull();
    await waitFor(() => expect(api.calls.persistence).toHaveLength(1));
    const saved = api.calls.persistence[0]!.document;
    expect(
      saved.stories.find(({ title }) => title === '诉讼移交凭证'),
    ).toMatchObject({
      kind: 'breach_branch',
      forkedFrom: {
        storyId: 'procurement',
        stepId: requestStep.id,
        reason: '到期仍未交付且协商失败',
      },
      steps: [{ basedOn: [`procurement#${requestStep.id}`] }],
    });
    expect(
      createDomainGraph(saved)
        .breachOutcomesOf('evidence.request')
        .find(
          (branch) =>
            branch.kind === 'terminal_escalation' &&
            branch.remedyKind === 'lawsuit',
        ),
    ).toMatchObject({
      handoff: { label: '诉讼移交凭证' },
      edge: {
        notes: '到期仍未交付且协商失败',
      },
    });
    const steps = within(
      await stage.findByRole('list', { name: '领域故事步骤' }),
    );
    const requestRow = within(steps.getAllByRole('listitem')[1]!);
    expect(
      requestRow.getByRole('button', { name: '分支 · 诉讼移交凭证' }),
    ).toHaveAttribute('title', '到期仍未交付且协商失败');
    expect(requestRow.getByText('新增分支 · 诉讼移交凭证')).toBeVisible();
    fireEvent.click(within(review).getByRole('button', { name: '撤销补丁' }));
    await waitFor(() =>
      expect(api.calls.persistence.at(-1)?.document).toEqual(document),
    );
    const arbitration = await stage.findByRole('button', {
      name: '分支 · 仲裁移交',
    });
    expect(
      stage.queryByRole('button', { name: '分支 · 诉讼移交凭证' }),
    ).toBeNull();
    expect(details.queryByRole('region', { name: '违约分支复核' })).toBeNull();
    expect(stage.queryByText('新增分支 · 诉讼移交凭证')).toBeNull();
    expect(screen.getByText(/^步骤 2\/3：交付请求/)).toBeVisible();
    expect(next).toBeEnabled();
    fireEvent.click(arbitration);
    expect(
      await stage.findByRole('button', {
        name: /^第 3 步.*仲裁移交/,
        current: 'step',
      }),
    ).toBeVisible();
    expect(stage.getAllByText('继承步')).toHaveLength(2);
    fireEvent.click(details.getByRole('button', { name: '定位结构画布' }));
    expect(screen.getByRole('button', { name: /^仲裁移交（/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByRole('region', { name: '实体属性检视' }),
    ).toHaveTextContent('仲裁移交');
  });

  it('promotes a compensation pair from a late confirmation with no decision rules', async () => {
    const document = createDesktopStoryFixture();
    document.rules = [];
    const [, request, receipt] = document.stories[0]!.steps;
    const deadline = '2026-11-11T09:00:00Z';
    request.values = { started_at: request.asOf, expired_at: deadline };
    receipt.asOf = '2026-11-11T08:30:00Z';
    receipt.values = { confirmed_at: receipt.asOf };
    const label = '双方逐项复核后共同签署的用户故事交付验收凭证';
    document.entities.find(({ id }) => id === receipt.workObjectRef)!.label =
      label;
    const expectedItems = [
      { id: receipt.workObjectRef, label, kind: 'confirmation' },
    ];
    const condition = `超期后才出具《${label}》`;
    const exceptionStory = '供应方申请补验，由采购方复核并出具补验回执。';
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
    const generate = vi.fn<StoryAgent['generate']>().mockResolvedValue({
      kind: 'compensation_pair',
      condition,
      storySummary: exceptionStory,
      request: { label: '补验申请', responsibleRoleRef: 'role.supplier' },
      confirmation: { label: '补验回执', responsibleRoleRef: 'role.buyer' },
    });
    api.story.extractExceptionStory = async (input) =>
      extractExceptionStory(
        {
          ...input,
          model: input.document!,
          flow: resolveStoryTraces(input.document!).find(
            ({ flowId }) => flowId === input.flowId,
          )!,
        },
        { agent: { generate } },
      );
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    await screen.findByText(/^步骤 1\/3/);
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    fireEvent.mouseDown(screen.getByRole('tab', { name: '推演与分支' }), {
      button: 0,
    });
    const pane = within(screen.getByRole('tabpanel', { name: '推演与分支' }));
    for (const [name, verdict] of [
      [/^逾期未交/, '缺少确认凭证（已逾期）'],
      [/^超期确认/, '履约确认超时'],
    ] as const) {
      const card = pane.getByRole('button', { name });
      expect(within(card).getByText(`《${label}》`)).toBeVisible();
      fireEvent.click(card);
      expect(
        pane.getByRole('list', { name: '履约推演结论' }),
      ).toHaveTextContent(verdict);
      expect(
        pane.getByRole('region', { name: '下游协同阻断' }),
      ).toHaveTextContent(`第 3 幕 · ${label}`);
      expect(next).toBeDisabled();
    }
    expect(generate).not.toHaveBeenCalled();
    fireEvent.change(
      pane.getByRole('textbox', { name: '讲出接下来的异常故事' }),
      { target: { value: exceptionStory } },
    );
    fireEvent.click(pane.getByRole('button', { name: '提取履约结构' }));
    const form = within(
      await pane.findByRole('form', { name: '固化违约分支' }),
    );
    expect(JSON.parse(generate.mock.calls[0]![0].userPrompt)).toMatchObject({
      triggerKind: 'late_confirmation',
      expectedItems,
      rules: [],
      verdict: {
        breached: true,
        structuralBreach: {
          kind: 'late_confirmation',
          deadline,
          expectedItems,
        },
      },
    });
    expect(form.getByLabelText('已确认的触发条件')).toHaveValue(condition);
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.click(form.getByRole('button', { name: '确认并固化分支' }));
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
      },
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
    fireEvent.click(await pane.findByRole('button', { name: /^超期确认/ }));
    expect(
      pane.getByRole('region', { name: '合同已有处置约定' }),
    ).toHaveTextContent(condition);
  });

  it('opens a collapsed rail from the command palette and exits from the rail with one Escape', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async () => storySnapshot());
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const node = container.querySelector('[data-node-id="evidence.contract"]')!;
    fireEvent.click(screen.getByRole('button', { name: '实体目录' }));
    fireEvent.click(node);
    const inspector = screen.getByRole('region', { name: '实体属性检视' });
    fireEvent.keyDown(node, { key: 'i', metaKey: true });
    expect(inspector).toHaveAttribute('inert');
    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    fireEvent.click(await screen.findByRole('option', { name: /放映业务流/ }));
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(details).not.toHaveAttribute('inert');
    expect(
      await within(details).findByRole('article', { name: '本幕叙事' }),
    ).toBeVisible();
    const script = within(details).getByRole('tab', { name: '故事剧本' });
    act(() => script.focus());
    fireEvent.keyDown(script, { key: 'Escape' });
    expect(screen.queryByLabelText('业务流放映控制')).toBeNull();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(screen.getByRole('region', { name: '实体属性检视' })).toBeVisible();
    expect(
      screen.queryByRole('complementary', { name: '实体目录' }),
    ).toBeNull();
    expect(
      container.querySelector('[data-node-id="evidence.contract"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '放映业务流' })).toHaveFocus();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('retries a failed story on the stage and restores the current document in the rail', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi
      .fn()
      .mockRejectedValueOnce(new Error('故事快照暂不可用'))
      .mockResolvedValue(storySnapshot());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    const stage = within(screen.getByRole('region', { name: '领域故事图' }));
    const details = within(screen.getByRole('region', { name: '业务故事' }));
    expect(stage.getByRole('status')).toHaveTextContent('正在读取故事步骤');
    expect(details.queryByRole('status')).toBeNull();
    const error = await stage.findByRole('alert');
    expect(error).toHaveTextContent('故事快照暂不可用');
    expect(
      screen.getByRole('group', { name: '业务流放映控制' }),
    ).toHaveTextContent('放映失败，请在领域故事图中重试');
    expect(details.queryByRole('alert')).toBeNull();
    fireEvent.click(within(error).getByRole('button', { name: '重试放映' }));
    expect(
      await details.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('采购协议');
    expect(stage.queryByRole('alert')).toBeNull();
    expect(api.story.load).toHaveBeenCalledTimes(2);
  });

  it('stops automatic playback when entering the ledger and does not resume on return', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async () => storySnapshot());
    const unsubscribe = vi.fn();
    api.story.onInvalidated = () => unsubscribe;
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: '放映业务流' }));
    await screen.findByText(/^步骤 1\/3/);
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    expect(screen.getByRole('button', { name: '暂停放映' })).toBeVisible();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.getByLabelText('领域模型总台账')).toBeVisible();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(unsubscribe).toHaveBeenCalledOnce();
    fireEvent.keyDown(window, { code: 'Digit1', altKey: true });
    expect(screen.queryByLabelText('业务流放映控制')).toBeNull();
    expect(screen.getByRole('region', { name: '实体属性检视' })).toBeVisible();
    expect(screen.getByRole('button', { name: '放映业务流' })).toBeEnabled();
    expect(api.story.load).toHaveBeenCalledOnce();
  });
});
