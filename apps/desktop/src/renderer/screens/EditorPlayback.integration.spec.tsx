import { chooseOption } from '@evidence-poc/desktop-testing/select';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { projectStoryFacts } from '@evidence-poc/evidence-agent';
import type { StoryInvalidatedEvent } from '@evidence-poc/desktop-contracts/story';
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
import {
  readyCanvas,
  readyProject,
  selectCanvasFlow,
  startCanvasSimulation,
} from '../../../tests/editorScreenFixture';

describe('Editor playback', () => {
  it('opens the selected branch from the business overview and embeds only the inspector body in the story', async () => {
    const doc = createDesktopStoryFixture();
    const [primary] = doc.stories;
    doc.stories.push(
      {
        ...primary,
        id: 'late-delivery',
        kind: 'breach_branch',
        title: '逾期交付',
        forkedFrom: { storyId: primary.id, stepId: primary.steps[0].id },
        steps: [],
      },
      { ...primary, id: 'rejected', kind: 'negative', title: '被拒请求' },
    );
    const api = readyProject(doc);
    api.story.load = vi.fn(async ({ preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(doc), preferredFlowId),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const overview = within(screen.getByRole('region', { name: '业务全景' }));
    expect(
      overview.getByRole('button', { name: /采购履约流/ }),
    ).toHaveTextContent('3 步');
    expect(overview.queryByText('被拒请求')).toBeNull();
    fireEvent.click(overview.getByRole('button', { name: /逾期交付.*分支/ }));
    const drawer = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(drawer.getByRole('heading', { name: '逾期交付' })).toBeVisible();
    await waitFor(() =>
      expect(api.story.load).toHaveBeenCalledWith(
        expect.objectContaining({ preferredFlowId: 'late-delivery' }),
      ),
    );
    fireEvent.mouseDown(drawer.getByRole('tab', { name: '节点详情' }), {
      button: 0,
    });
    expect(drawer.getByRole('tabpanel', { name: '节点详情' })).toBeVisible();
    expect(
      container.querySelector('[data-region="right-inspector"]'),
    ).toBeNull();
  });

  it('suspends architecture rendering during playback and restores the selected layer on exit', async () => {
    const api = readyProject(createDesktopStoryFixture());
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-dev-overlay', 'true');
    await selectCanvasFlow();
    expect(viewport).toHaveAttribute('data-dev-overlay', 'false');
    expect(viewport).toHaveAttribute('data-architecture-suspended', 'true');
    expect(screen.getByRole('button', { name: 'Dev Mode' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-flow-id');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(screen.queryByText('异步等待')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(viewport).not.toHaveAttribute('data-architecture-suspended');
    expect(viewport).toHaveAttribute('data-dev-overlay', 'true');
    expect(screen.getByText('异步等待')).toBeVisible();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(viewport).toHaveAttribute('data-dev-overlay', 'false');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('shares the canvas, callout, role highlights and right rail across overview, stepping, sandbox and inspection', async () => {
    const doc = createDesktopStoryFixture();
    const api = readyProject(doc);
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    api.story.enrichStep = vi.fn(async () => null);
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    expect(api.story.load).not.toHaveBeenCalled();
    const drawer = await selectCanvasFlow();
    await waitFor(() =>
      expect(drawer.getByRole('button', { name: '播放模拟' })).toBeEnabled(),
    );
    expect(api.story.enrichStep).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    fireEvent.click(drawer.getByRole('button', { name: '播放模拟' }));
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('采购协议');
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeEnabled();
    const steps = within(
      drawer.getByRole('list', { name: '采购履约流的步骤' }),
    );
    fireEvent.click(steps.getAllByRole('button')[1]!);
    const callout = within(screen.getByRole('region', { name: '当前步叙事' }));
    expect(callout.getByRole('button', { name: '推演此步' })).toBeEnabled();
    expect(
      container.querySelector('[data-node-id="role.supplier"]'),
    ).toHaveAttribute('data-participant-role', 'actor');
    expect(
      container.querySelector('[data-node-id="role.buyer"]'),
    ).toHaveAttribute('data-participant-role', 'recipient');
    fireEvent.click(callout.getByRole('button', { name: '推演此步' }));
    expect(
      screen.getByRole('heading', { name: '分支推演 (What-If)' }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '剧情演进' })).toBeVisible();
    expect(screen.getByRole('button', { name: '自动播放' })).toBeEnabled();
    fireEvent.click(
      container.querySelector('[data-node-id="evidence.request"]')!,
    );
    fireEvent.mouseDown(screen.getByRole('tab', { name: '节点详情' }), {
      button: 0,
    });
    expect(
      screen.getByRole('tabpanel', { name: '节点详情' }),
    ).toHaveTextContent('交付请求');
    fireEvent.mouseDown(screen.getByRole('tab', { name: '剧情演进' }), {
      button: 0,
    });
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(screen.getAllByRole('region', { name: '当前步叙事' })).toHaveLength(
      1,
    );
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    expect(api.story.load).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '返回业务流全景' }));
    expect(screen.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(viewport).toHaveAttribute('data-flow-id', 'procurement');
  });

  it('keeps the pinned step and refreshes the current model after adopting an external edit', async () => {
    const api = readyProject(createDesktopStoryFixture());
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    let invalidate: (event: StoryInvalidatedEvent) => void = () => undefined;
    const unsubscribe = vi.fn();
    api.story.onInvalidated = (listener) => {
      invalidate = listener;
      return unsubscribe;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const document = createDesktopStoryFixture();
    document.entities.find((e) => e.id === 'evidence.request')!.label =
      '外部更新交付请求';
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
    expect(
      within(screen.getByRole('region', { name: '业务故事' })).getByRole(
        'button',
        { name: '推演此步' },
      ),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '取消',
      }),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(screen.getByRole('button', { name: '放弃修改并重新加载' }));
    await waitFor(() =>
      expect(
        screen.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('外部更新交付请求'),
    );
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '退出业务流高亮' }));
    expect(screen.getByRole('region', { name: '业务全景' })).toBeVisible();
    expect(unsubscribe).toHaveBeenCalled();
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

  it('records and reverts a lawsuit after evaluating an overdue request offline', async () => {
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
          requestRef: 'evidence.request',
          forkSource: { storyId: 'procurement', stepId: requestStep.id },
          condition: '请求过期且未交付',
          breachRule: {
            id: 'rule.delivery-timeout',
            label: '未按期交付',
            description: '未在期限内取得交付确认。',
            bindings: {
              request: { ref: 'evidence.request' },
              confirmations: {
                ref: 'evidence.confirmation',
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
              id: 'evidence.arbitration',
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
    const details = within(screen.getByRole('region', { name: '业务故事' }));
    const sandbox = within(details.getByRole('tabpanel', { name: '剧情演进' }));
    fireEvent.click(sandbox.getByRole('button', { name: /^逾期未交/ }));
    expect(api.calls.prompt).toHaveLength(0);
    expect(
      sandbox.queryByRole('button', { name: '与 AI 探讨异常处置' }),
    ).toBeNull();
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
      sandbox.getByRole('region', { name: '受影响的后续步骤' }),
    ).toHaveTextContent('第 3 幕 · 交付确认');
    const rows = within(screen.getByRole('list', { name: '采购履约流的步骤' }));
    expect(rows.getAllByRole('button')[2]).toBeDisabled();
    expect(screen.getByRole('button', { name: '步骤 3' })).toBeDisabled();
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('触发违约');
    expect(next).toBeDisabled();
    expect(api.calls.persistence).toHaveLength(0);
    const form = sandbox.getByRole('form', { name: '固化违约分支' });
    fireEvent.change(within(form).getByLabelText('已确认的触发条件'), {
      target: { value: '到期仍未交付且协商失败' },
    });
    fireEvent.click(within(form).getByRole('radio', { name: '启动终极救济' }));
    chooseOption(within(form).getByLabelText('救济方式'), '诉讼');
    fireEvent.click(within(form).getByRole('button', { name: '保存救济分支' }));
    const review = await screen.findByRole('region', { name: '违约分支复核' });
    expect(review.closest('[data-region="patch-review-bar"]')).not.toBeNull();
    expect(screen.queryByRole('textbox', { name: '业务场景' })).toBeNull();
    expect(review).toHaveTextContent('启动终极救济 · 到期仍未交付且协商失败');
    expect(details.queryByRole('button', { name: '定位结构画布' })).toBeNull();
    const callout = () =>
      within(screen.getByRole('region', { name: '当前步叙事' }));
    await waitFor(() =>
      expect(
        callout().getByRole('button', { name: '分支 · 诉讼移交凭证' }),
      ).toHaveAttribute('title', '到期仍未交付且协商失败'),
    );
    expect(api.calls.persistence).toHaveLength(0);
    const staged = vi.mocked(api.story.load).mock.lastCall![0].document!;
    expect(
      staged.stories.find(({ title }) => title === '诉讼移交凭证'),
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
      createDomainGraph(staged)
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
    fireEvent.click(within(review).getByRole('button', { name: '撤销修改' }));
    expect(api.calls.persistence).toHaveLength(0);
    await waitFor(() =>
      expect(
        callout().queryByRole('button', { name: '分支 · 诉讼移交凭证' }),
      ).toBeNull(),
    );
    expect(screen.queryByRole('region', { name: '违约分支复核' })).toBeNull();
    fireEvent.click(
      await waitFor(() =>
        callout().getByRole('button', { name: '分支 · 仲裁移交' }),
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('region', { name: '当前步叙事' }),
      ).toHaveTextContent('仲裁移交'),
    );
    const parent = await screen.findByRole('button', {
      name: '返回《采购履约流》',
    });
    expect(
      screen.getByRole('list', { name: '仲裁移交的步骤' }),
    ).toHaveTextContent('前置步骤');
    fireEvent.click(parent);
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('交付请求');
    expect(
      within(
        screen.getByRole('list', { name: '采购履约流的步骤' }),
      ).getAllByRole('button')[1],
    ).toHaveAttribute('aria-current', 'step');
  });

  it('continues a multi-turn What-If interview and reviews a compensation fork in playback', async () => {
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
        const { patches, rationale } = executeOperator(
          document,
          {
            operator: 'record_breach_outcome',
            input: {
              requestRef: request.workObjectRef,
              condition,
              forkSource: { storyId: 'procurement', stepId: request.id },
              outcome: {
                kind: 'compensation_pair',
                request: {
                  name: 'Reinspection Request',
                  label: '补验申请',
                  responsibleRoleRef: 'role.supplier',
                },
                confirmation: {
                  name: 'Reinspection Receipt',
                  label: '补验回执',
                  responsibleRoleRef: 'role.buyer',
                },
              },
            },
          },
          { source: 'agent' },
        );
        api.agentMock.commitPatch(
          {
            operator: 'record_breach_outcome',
            rationale,
            patches: [{ op: 'test', path: '', value: document }, ...patches],
          },
          request.workObjectRef,
        );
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
    const pane = within(screen.getByRole('tabpanel', { name: '剧情演进' }));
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
        pane.getByRole('region', { name: '受影响的后续步骤' }),
      ).toHaveTextContent(`第 3 幕 · ${label}`);
      expect(next).toBeDisabled();
    }
    expect(api.calls.prompt).toHaveLength(0);
    expect(pane.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    fireEvent.click(pane.getByRole('button', { name: '与 AI 探讨异常处置' }));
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
    expect(pane.getByRole('button', { name: /^超期确认/ })).toHaveAttribute(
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
    expect(
      await pane.findByRole('button', {
        name: '切换至违约处置分支「补验申请」',
      }),
    ).toBeEnabled();
    expect(
      await within(
        screen.getByRole('region', { name: '当前步叙事' }),
      ).findByRole('button', { name: '分支 · 补验申请' }),
    ).toBeEnabled();
    fireEvent.click(await pane.findByRole('button', { name: /^超期确认/ }));
    expect(
      pane.getByRole('region', { name: '合同已有处置约定' }),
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
          {
            operator: 'apply_model_patch',
            rationale: '双方确认展期条件',
            patches: [
              { op: 'test', path: '/rules/0/id', value: rule.id },
              { op: 'replace', path: '/rules/0/expression', value: expression },
            ],
          },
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
    const pane = within(screen.getByRole('tabpanel', { name: '剧情演进' }));
    fireEvent.click(await pane.findByRole('button', { name: /^超期确认/ }));
    expect(pane.getByRole('list', { name: '履约推演结论' })).toHaveTextContent(
      '完成落空，已逾期',
    );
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
    fireEvent.click(await pane.findByRole('button', { name: /^超期确认/ }));
    expect(pane.getByRole('list', { name: '履约推演结论' })).toHaveTextContent(
      '完成条件已达成',
    );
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
    const node = container.querySelector('[data-node-id="evidence.contract"]')!;
    fireEvent.click(screen.getByRole('button', { name: '业务要素目录' }));
    fireEvent.click(node);
    const inspector = screen.getByRole('region', { name: '对象详情' });
    fireEvent.keyDown(node, { key: 'i', metaKey: true });
    expect(inspector).toHaveAttribute('inert');
    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    fireEvent.click(await screen.findByRole('option', { name: /播放业务流/ }));
    const details = screen.getByRole('region', { name: '业务故事' });
    expect(details).not.toHaveAttribute('inert');
    expect(
      await within(details).findByRole('article', { name: '本幕叙事' }),
    ).toBeVisible();
    const script = within(details).getByRole('tab', { name: '剧情演进' });
    act(() => script.focus());
    fireEvent.keyDown(script, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(screen.getByRole('region', { name: '对象详情' })).toBeVisible();
    expect(
      screen.queryByRole('complementary', { name: '业务要素目录' }),
    ).toBeNull();
    expect(
      container.querySelector('[data-node-id="evidence.contract"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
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
    const unsubscribe = vi.fn();
    api.story.onInvalidated = () => unsubscribe;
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
    expect(unsubscribe).toHaveBeenCalledOnce();
    fireEvent.keyDown(window, { code: 'Digit1', altKey: true });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '自动播放' })).toBeEnabled(),
    );
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('采购协议');
    expect(api.story.load).toHaveBeenCalledTimes(2);
  });
});
