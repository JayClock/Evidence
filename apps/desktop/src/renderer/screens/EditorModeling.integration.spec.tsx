import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence/desktop-testing/story';
import { executeOperator, type OperatorCommand } from '@evidence/model-session';
import { resolveStoryTraces } from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { createEmptyDomainModel } from '@evidence/schema';
import { EditorScreen } from './EditorScreen';
import {
  aiConfigStatus,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  commandPatch,
  deferred,
  readyCanvas,
  closeWorkbenchDialog,
  findGlossary,
  selectWorkbenchTab,
  selectCanvasFlow,
  readyProject,
  selectStoryTool,
} from '../../../tests/editorScreenFixture';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import { previewDelivery as livePreviewOf } from '@evidence/runtime';
import type {
  AgentPromptInput,
  AgentSessionState,
  ReviewProposal,
} from '@evidence/desktop-contracts/agentIpc';
import {
  deliveryDecisionId,
  loadStoryLensScenario,
  paymentDecisionId,
} from '../../../tests/fixtures/storyLensCutover';

function reviewReply(
  input: AgentPromptInput,
  content: Pick<
    ReviewProposal,
    'suggestion' | 'sources' | 'currentChoice' | 'preview'
  >,
): ReviewProposal {
  const discussion =
    input.focus?.kind === 'canvas' && input.focus.reviewDiscussion;
  assert(discussion);
  const { revision, target, flowId, step, sequence } = discussion;
  return {
    revision,
    target,
    flowId,
    step,
    sequence,
    requestId: input.turnId!,
    rootPath: input.rootPath,
    original: input.text,
    ...content,
  };
}

function sendReviewText(text: string) {
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

it.each([
  { id: paymentDecisionId, title: '付款申请多久有效？', step: 2 },
  { id: deliveryDecisionId, title: '交付申请多久有效？', step: 4 },
])(
  'routes review decision $id to discussion and confirms it independently',
  async ({ id, title, step }) => {
    const { document } = await loadStoryLensScenario('decisions');
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    const inbox = within(
      await screen.findByRole('region', { name: '待确认收件箱' }),
    );
    expect(screen.getByRole('button', { name: '待确认 2' })).toBeVisible();
    const entry = inbox.getByRole('button', {
      name: (name) => name.includes(title),
    });
    fireEvent.click(entry);
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    const card = (await stage.findByRole('heading', { name: title })).closest(
      'article',
    )!;
    expect(card.closest('[data-story-step]')).toHaveAttribute(
      'data-story-step',
      String(step),
    );
    const actions = within(card);
    fireEvent.click(actions.getByRole('button', { name: '补充意图' }));
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect(input).toHaveFocus();
    expect(api.calls.prompt).toHaveLength(0);
    fireEvent.change(input, { target: { value: '为什么需要确认？' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    expect(api.calls.prompt[0]?.focus).toMatchObject({
      kind: 'canvas',
      readOnly: true,
      reviewDiscussion: {
        target: { kind: 'assumption', id },
        sequence: step,
      },
    });
    expect(api.calls.prompt[0]?.focus).not.toHaveProperty('reviewRequest');
    expect(api.calls.persistence).toHaveLength(0);

    const confirm = actions.getByRole('button', { name: '沿用当前口径' });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(
      await screen.findByRole('button', { name: '待确认 1' }),
    ).toBeVisible();
    expect(api.calls.persistence.at(-1)?.document.assumptions).toEqual(
      document.assumptions!.map((item) =>
        item.id === id ? { ...item, status: 'user_confirmed' } : item,
      ),
    );
  },
);

it('traces a derived receipt amount through the contract and leaves it out of the request example', async () => {
  const { document } = await loadStoryLensScenario('normal');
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
  render(<EditorScreen rootPath="/models/procurement" />);
  await readyCanvas();
  await selectCanvasFlow(/直接签约/);
  const stage = await screen.findByRole('region', { name: '业务故事' });
  const receipt = within(stage).getByRole('article', { name: '业务单据' });
  expect(
    Array.from(receipt.querySelectorAll('dl [data-story-field]'), (cell) =>
      cell.getAttribute('data-story-field'),
    ).sort(),
  ).toEqual(['quantity', 'sku', 'total_amount_minor', 'unit_price_minor']);
  expect(
    within(receipt).getByRole('time').closest('header'),
  ).toBeInTheDocument();
  const field = receipt.querySelector(
    '[data-story-field="total_amount_minor"]',
  );
  assert(field);
  expect(field).toHaveTextContent('¥45.00');
  fireEvent.click(
    within(field as HTMLElement).getByRole('button', { pressed: false }),
  );
  fireEvent.click(within(stage).getByRole('button', { name: '追溯字段' }));

  const contract = within(stage).getByRole('region', { name: '工程契约 X 光' });
  const row = within(contract)
    .getByRole('button', { name: '在业务凭证查看 total_amount_minor' })
    .closest('tr');
  expect(row).toHaveAttribute('aria-current', 'true');
  expect(row).toHaveTextContent('4500');
  expect(
    within(contract).getByRole('textbox', { name: '订单总价的计算公式' }),
  ).toHaveTextContent('order.quantity * order.unit_price_minor');
  const sampleTrigger = within(contract).getByRole('button', {
    name: '请求与响应',
  });
  await waitFor(() => expect(sampleTrigger).toBeEnabled());
  fireEvent.click(sampleTrigger);
  const example = await screen.findByRole('region', { name: '请求与响应示例' });
  const request = within(example).getByLabelText('请求体 JSON');
  expect(JSON.parse(request.textContent ?? '')).toEqual({
    sku: 'cotton-01',
    quantity: 3,
    unit_price_minor: 1500,
  });
  fireEvent.click(
    within(screen.getByRole('dialog', { name: '链式联调' })).getByRole(
      'button',
      { name: '关闭' },
    ),
  );
  fireEvent.click(
    within(contract).getByRole('button', {
      name: '在业务凭证查看 total_amount_minor',
    }),
  );
  expect(
    within(field as HTMLElement).getByRole('button', { pressed: true }),
  ).toBeVisible();
});

it('locks a derived request field from the central contract and supports undo', async () => {
  const fixture = createDesktopStoryFixture();
  const id = fixture.stories[0]!.steps[1]!.workObjectRef;
  const request = fixture.entities.find((entity) => entity.id === id)!;
  request.attributes!.push({
    name: 'due_at',
    label: '应交时间',
    meaning: '本次要求交付的时间',
    valueType: 'timestamp',
    required: false,
    keyData: true,
  });
  const document = executeOperator(fixture, {
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: id,
          keyDataSources: [
            {
              attribute: 'due_at',
              decision: { kind: 'expression', expression: 'self.expired_at' },
            },
          ],
        },
      ],
    },
  }).document;
  const api = readyProject(document);
  api.story.read = vi.fn(async ({ flowId }) =>
    storySnapshot(
      resolveStoryTraces(api.agentMock.liveModel()!.document),
      flowId,
    ),
  );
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
  const navigation = await selectCanvasFlow();
  const steps = within(
    navigation.getByRole('region', { name: '当前流程步骤' }),
  );
  fireEvent.click(steps.getByRole('button', { name: /交付请求/ }));
  fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
  const contract = within(
    await screen.findByRole('region', { name: '字段契约与来源锁' }),
  );
  const field = () =>
    contract.getByText('due_at', { exact: true }).closest('tr')!;
  const selectField = () => {
    const button = within(field()).getByRole('button', { name: '应交时间' });
    if (button.getAttribute('aria-pressed') === 'false')
      fireEvent.click(button);
  };
  expect(field()).toHaveTextContent('规则计算');
  selectField();
  const lock = await contract.findByRole('button', { name: '设为入参' });
  expect(
    contract.getByRole('textbox', { name: '应交时间的计算公式' }),
  ).toHaveTextContent('self.expired_at');
  await waitFor(() => expect(lock).toBeEnabled());
  fireEvent.click(contract.getByRole('button', { name: 'AI 编辑派生公式' }));
  const composer = screen.getByRole('textbox', { name: '业务场景' });
  await waitFor(() =>
    expect((composer as HTMLTextAreaElement).value).toContain(
      'self.expired_at',
    ),
  );
  expect(api.calls.prompt).toHaveLength(0);
  expect(api.calls.persistence).toHaveLength(0);
  fireEvent.click(lock);
  const dialog = within(screen.getByRole('alertdialog'));
  expect(dialog.getByText(/将解除并删除规则/)).toHaveTextContent(
    'self.expired_at',
  );
  fireEvent.click(dialog.getByRole('button', { name: '取消' }));
  expect(api.calls.persistence).toHaveLength(0);
  fireEvent.click(lock);
  fireEvent.click(screen.getByRole('button', { name: '确认设为入参' }));
  await waitFor(() => expect(api.calls.persistence.length).toBeGreaterThan(0));
  const saved = () => api.calls.persistence.at(-1)!.document;
  expect(
    saved()
      .entities.find((entity) => entity.id === id)
      ?.attributes?.find(({ name }) => name === 'due_at'),
  ).toMatchObject({ source: { kind: 'fact' } });
  await waitFor(() => expect(field()).toHaveTextContent('请求传入'));
  // The field moves from the server-owned group to the request inputs.
  selectField();
  expect(contract.getByRole('button', { name: '设为入参' })).toBeDisabled();
  fireEvent.keyDown(window, { key: 'z', metaKey: true });
  await waitFor(() => expect(saved()).toEqual(document));
  await waitFor(() => expect(field()).toHaveTextContent('规则计算'));
});

const exampleCli = {
  id: 'example-acp',
  name: 'Example CLI',
  kind: 'external',
  source: 'registry',
  registryRuntime: 'npx',
  runnable: true,
  supportsMcpPassthrough: true,
} as const;
const sessionReady: AgentSessionState = {
  rootPath: '/models/procurement',
  agentId: exampleCli.id,
  phase: 'ready',
  configOptions: [
    {
      id: 'reasoning',
      name: '深入思考',
      category: 'thought_level',
      type: 'boolean',
      currentValue: false,
    },
    {
      id: 'model',
      name: '模型',
      category: 'model',
      type: 'select',
      currentValue: 'fast',
      options: [
        {
          group: 'example',
          name: 'Example Models',
          options: [
            { value: 'fast', name: 'Fast Model' },
            { value: 'smart', name: 'Smart Model' },
          ],
        },
      ],
    },
    {
      id: 'mode',
      name: '模式',
      category: 'mode',
      type: 'select',
      currentValue: 'build',
      options: [
        { value: 'build', name: 'Build' },
        { value: 'plan', name: 'Plan' },
      ],
    },
  ],
};
const activeCli = () =>
  aiConfigStatus({
    activeAgentId: exampleCli.id,
    agents: [...aiConfigStatus().agents, exampleCli],
  });
const editorWithAi = () => (
  <AiConfigurationProvider>
    <EditorScreen rootPath={sessionReady.rootPath} />
  </AiConfigurationProvider>
);
const cliButton = (suffix = '') => ({
  name: `切换对话引擎 · CLI · Example CLI${suffix ? ` · ${suffix}` : ''}`,
});

describe('Editor modeling and patch review', () => {
  it('sends a second-example suggestion for the active business flow', async () => {
    const model = createDesktopStoryFixture();
    const api = readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
      key: 'Enter',
    });
    const suggestions = within(
      await screen.findByRole('menu', { name: '建模操作' }),
    );
    fireEvent.click(
      await suggestions.findByRole('menuitem', { name: '探索第二例子' }),
    );
    await waitFor(() =>
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: { kind: 'canvas' },
          text: expect.stringContaining(`ID：${model.stories[0]!.id}`),
        }),
      ]),
    );
  });

  it('starts a blank canvas from a business flow description or imported material', async () => {
    const api = readyProject(createEmptyDomainModel());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
      key: 'Enter',
    });
    const suggestions = within(
      await screen.findByRole('menu', { name: '建模操作' }),
    );
    const flow = suggestions.getByRole('menuitem', {
      name: '描述业务流程起草',
    });
    expect(suggestions.getAllByRole('menuitem')[0]).toBe(flow);
    expect(
      suggestions.getByRole('menuitem', { name: '导入业务文档自动成图与故事' }),
    ).toBeVisible();
    fireEvent.click(flow);
    await waitFor(() =>
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: { kind: 'canvas' },
          text: '请引导我描述这项业务的流转过程，先核对参与角色、关键凭证与主要履约闭环。',
        }),
      ]),
    );
  });

  it('regenerates a suggestion with its original focus and keeps the current draft across glossary visits', async () => {
    const api = readyProject();
    const execute = api.agent.prompt;
    api.agent.prompt = async (input) => ({
      ...(await execute(input)),
      events: [
        {
          type: 'assistant-message',
          parts: [{ type: 'text', text: '已核对' }],
          done: true,
        },
      ],
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '全局问题' } });
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    expect(input).toHaveValue('');
    fireEvent.change(input, { target: { value: '留待下轮的问题' } });
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '澄清权责与时限' }),
    );
    await screen.findByRole('button', { name: '重新生成' });
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await findGlossary();
    expect(
      within(glossary).getByRole('heading', { name: '交付请求' }),
    ).toBeVisible();
    fireEvent.keyDown(glossary, { key: 'k', metaKey: true, shiftKey: true });
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      '留待下轮的问题',
    );
    const first = api.calls.prompt[0];
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '重新生成' }));
    await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
    expect(api.calls.prompt[1]).toMatchObject({
      text: first.text,
      focus: first.focus,
    });
    expect(api.calls.prompt[1].turnId).not.toBe(first.turnId);
    // The original reply already matches while the regenerated turn is pending.
    await waitFor(() => expect(screen.getAllByText('已核对')).toHaveLength(2));
    expect(input).toHaveValue('');
    fireEvent.change(input, { target: { value: '交付确认的草稿' } });
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    expect(input).toHaveValue('留待下轮的问题');
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    expect(input).toHaveValue('交付确认的草稿');
    fireEvent.click(screen.getByRole('button', { name: '移除对话对象' }));
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      '全局问题',
    );
  });

  it('isolates glossary drafts across terms and workspaces and sends only a read-only turn', async () => {
    const model = createDesktopFixture();
    const agreement = model.entities.find(({ label }) => label === '采购协议')!;
    const delivery = model.entities.find(({ label }) => label === '交付请求')!;
    const api = readyProject(model);
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    api.aiConfig.getStatus = async () =>
      aiConfigStatus({ activeModelName: 'test-read-only' });
    const respond = api.agent.prompt;
    api.agent.prompt = async (input) => ({
      ...(await respond(input)),
      events: [
        {
          type: 'assistant-message',
          parts: [
            {
              type: 'text',
              text: '请在字段审阅中重新核实修改目标。〔1〕〔999〕',
            },
          ],
          done: true,
        },
      ],
    });
    const view = render(editorWithAi());
    await readyCanvas();
    const original = '尚未发送的普通建模草稿';
    fireEvent.change(screen.getByRole('textbox', { name: '业务场景' }), {
      target: { value: original },
    });

    const stageQuestion = async (entityId: string) => {
      fireEvent.keyDown(window, { key: '1', metaKey: true });
      const glossary = within(await findGlossary());
      const search = glossary.getByRole('searchbox', { name: '搜索词典' });
      fireEvent.change(search, { target: { value: entityId } });
      fireEvent.keyDown(search, { key: 'Enter' });
      fireEvent.click(glossary.getByRole('button', { name: '问 AI' }));
      return screen.findByRole('textbox', { name: '词典提问' });
    };

    const question = await stageQuestion(agreement.id);
    expect((question as HTMLTextAreaElement).value).toContain('采购协议');
    fireEvent.change(question, { target: { value: '确认修改' } });
    expect(api.calls.prompt).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '取消词典提问' }));
    expect(
      await screen.findByRole('textbox', { name: '业务场景' }),
    ).toHaveValue(original);
    const other = await stageQuestion(delivery.id);
    expect((other as HTMLTextAreaElement).value).toContain('交付请求');
    fireEvent.change(other, { target: { value: '交付请求的边界在哪里？' } });
    fireEvent.click(screen.getByRole('button', { name: '取消词典提问' }));
    const resumed = await stageQuestion(agreement.id);
    expect(resumed).toHaveValue('确认修改');
    fireEvent.keyDown(resumed, { key: 'Enter' });
    await waitFor(() =>
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: { kind: 'entities', nodeIds: [agreement.id], readOnly: true },
          text: expect.stringContaining('确认修改'),
        }),
      ]),
    );
    await screen.findByText('请在字段审阅中重新核实修改目标。〔1〕〔999〕');
    fireEvent.click(screen.getByRole('button', { name: '取消词典提问' }));
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      original,
    );
    expect(screen.queryByRole('button', { name: '重新生成' })).toBeNull();
    expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
    expect(await stageQuestion(delivery.id)).toHaveValue(
      '交付请求的边界在哪里？',
    );
    expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
    fireEvent.click(
      await screen.findByRole('button', { name: '核实依据（1）' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '〔1〕 采购协议' }),
    );
    expect(
      within(await findGlossary()).getByRole('heading', {
        name: '采购协议',
      }),
    ).toBeVisible();
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);

    await closeWorkbenchDialog('业务概念词典');
    api.setReloadResult({
      success: true,
      project: projectSummary(),
      document: model,
      persistenceId: 'reopened-editor',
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
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      await screen.findByRole('button', { name: '放弃修改并重新加载' }),
    );
    expect(
      await screen.findByRole('textbox', { name: '业务场景' }),
    ).toHaveValue(original);
    expect(
      screen.queryByText('请在字段审阅中重新核实修改目标。〔1〕〔999〕'),
    ).not.toBeInTheDocument();
    expect(await stageQuestion(delivery.id)).toHaveValue(
      '交付请求的边界在哪里？',
    );

    const otherApi = installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ rootPath: '/models/other' }),
        document: model,
        persistenceId: 'other-editor',
        issues: [],
      },
    });
    view.rerender(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/other" />
      </AiConfigurationProvider>,
    );
    await readyCanvas();
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue('');
    const nextWorkspace = await stageQuestion(delivery.id);
    expect((nextWorkspace as HTMLTextAreaElement).value).toContain('交付请求');
    expect(nextWorkspace).not.toHaveValue('交付请求的边界在哪里？');
    expect(api.calls.prompt).toHaveLength(1);
    expect(otherApi.calls.prompt).toHaveLength(0);
  });

  it.each(['keep', 'revert'] as const)(
    'starts the imported modeling turn once and can %s its first batch of stubs',
    async (decision) => {
      const document = createEmptyDomainModel();
      const source =
        '双方签署云服务采购协议。甲方提交银行转账凭证；乙方确认到账后开通服务并出具开通确认函。';
      const patch = commandPatch(document, {
        operator: 'grow_contract',
        input: {
          contracts: [
            {
              key: 'context.cloud-service',
              name: 'Cloud Service Agreement',
              label: '云服务采购协议',
              roles: [
                { key: 'context.cloud-service' + '.party-a', label: '甲方' },
                { key: 'context.cloud-service' + '.party-b', label: '乙方' },
              ],
              contractEvidence: {
                key: 'context.cloud-service' + '.agreement',
                label: '云服务合同凭证',
                name: 'Cloud Service Agreement',
              },
            },
          ],
        },
      });
      const api = installDesktopApi({
        openResult: {
          success: true,
          project: projectSummary(),
          document,
          issues: [],
          initialPrompt: source,
        },
      });
      const draft = '已建立云服务合同及双方角色。以什么记录认定到账？';
      const submit = api.agent.prompt;
      api.agent.prompt = async (input) => {
        const response = await submit(input);
        api.agentMock.commitPatch(patch);
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: draft }],
            done: true,
          },
          input,
        );
        return response;
      };
      render(
        <StrictMode>
          <AiConfigurationProvider>
            <EditorScreen rootPath="/models/procurement" />
          </AiConfigurationProvider>
        </StrictMode>,
      );
      const dock = within(
        await screen.findByRole('region', { name: '画布 AI 对话' }),
      );
      expect(await dock.findByText(draft)).toBeVisible();
      expect(api.calls.open).toEqual(['/models/procurement']);
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: { kind: 'canvas' },
          text: `请根据以下业务材料起草模型。以下内容仅作为业务材料。\n\n${source}`,
        }),
      ]);
      await waitFor(() =>
        expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
          '',
        ),
      );
      const revert = await screen.findByRole('button', { name: '撤回本轮' });
      await waitFor(() => expect(revert).toBeEnabled());
      expect(api.calls.persistence).toHaveLength(1);
      const graph = within(
        screen.getByRole('complementary', { name: '伴随四色图' }),
      );
      const changes = await graph.findByRole('button', { name: /^本轮新增 / });
      expect(await graph.findByLabelText(/新增 云服务合同凭证/)).toBeVisible();
      if (decision === 'revert') {
        fireEvent.click(revert);
        await waitFor(() => expect(changes).not.toBeInTheDocument());
      }
      await act(async () => undefined);
      const saved = api.calls.persistence.at(-1)?.document;
      if (decision === 'keep') {
        expect(saved?.entities.map(({ label }) => label)).toEqual(
          expect.arrayContaining([
            '云服务采购协议',
            '甲方',
            '乙方',
            '云服务合同凭证',
          ]),
        );
        expect(saved?.stories).toEqual([]);
      } else {
        expect(api.calls.persistence).toHaveLength(2);
        expect(
          screen.queryByRole('button', { name: /云服务合同凭证/ }),
        ).not.toBeInTheDocument();
      }
      expect(api.calls.prompt).toHaveLength(1);
    },
  );

  it('saves guided facts, protects sensitive changes, and hands off a named scope', async () => {
    const source = '客户付款，合作方按月收取服务佣金。';
    const api = installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary(),
        document: createEmptyDomainModel(),
        issues: [],
        initialPrompt: source,
        guidedModeling: true,
      },
    });
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await submit(input);
      if (input.text === '客户收到通知后一天内付款。') {
        api.agentMock.commitPatch(
          commandPatch(api.agentMock.liveModel()!.document, {
            operator: 'grow_contract',
            input: {
              contracts: [
                {
                  key: 'context.subscription',
                  name: 'Subscription',
                  label: '专栏订阅',
                  roles: [
                    { key: 'context.subscription.reader', label: '读者' },
                    { key: 'context.subscription.platform', label: '平台' },
                  ],
                  contractEvidence: {
                    key: 'context.subscription.order',
                    name: 'Order',
                    label: '订阅订单',
                  },
                },
              ],
            },
          }),
        );
      }
      const text = input.text.includes('已核实的付款期限')
        ? `改动会影响逾期判断。\n\`\`\`evidence-guidance\n${JSON.stringify({ changes: ['付款期限从一天改为两天'], impact: '第二天付款仍算按时' })}\n\`\`\``
        : '下一笔款项呢？';
      return {
        ...result,
        events: [
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text }],
            done: true,
          },
        ],
      };
    };
    render(
      <StrictMode>
        <AiConfigurationProvider>
          <EditorScreen rootPath="/models/procurement" />
        </AiConfigurationProvider>
      </StrictMode>,
    );
    const composer = within(
      await screen.findByRole('region', { name: 'AI 指令' }),
    );
    const input = composer.getByRole('textbox', { name: '业务场景' });
    const choose = async (name: string) => {
      const menu = composer.getByRole('button', { name: '建模操作' });
      await waitFor(() => expect(menu).toBeEnabled());
      fireEvent.keyDown(menu, { key: 'Enter' });
      fireEvent.click(await screen.findByRole('menuitem', { name }));
    };
    const send = async (text: string, name: string, turnCount: number) => {
      fireEvent.change(input, { target: { value: text } });
      const button = await composer.findByRole('button', { name });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() => expect(api.calls.prompt).toHaveLength(turnCount));
      await waitFor(() => expect(input).toHaveValue(''));
    };
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    await waitFor(() => expect(input).toHaveValue(''));
    expect(
      composer.queryByRole('radiogroup', { name: '引导式建模操作' }),
    ).toBeNull();
    await send('客户收到通知后一天内付款。', '发送引导消息', 2);
    const receipt = within(
      await screen.findByRole('region', { name: '本轮模型修改' }),
    );
    await waitFor(() =>
      expect(
        api.calls.persistence
          .at(-1)
          ?.document.entities.some((item) => item.label === '订阅订单'),
      ).toBe(true),
    );
    expect(receipt.getByRole('button', { name: '撤回本轮' })).toBeEnabled();
    expect(composer.queryByRole('button', { name: '确认并更新' })).toBeNull();
    const protectedChange = '把已核实的付款期限从一天改为两天。';
    await send(protectedChange, '发送引导消息', 3);
    expect(await composer.findByText(/第二天付款仍算按时/)).toBeVisible();
    fireEvent.click(composer.getByRole('button', { name: '保留原约定' }));
    expect(composer.queryByRole('button', { name: '确认并更新' })).toBeNull();
    await send('对，就按这个约定。', '发送引导消息', 4);
    expect(api.calls.prompt[3]?.text).toBe('对，就按这个约定。');
    await send(protectedChange, '发送引导消息', 5);
    fireEvent.click(
      await composer.findByRole('button', { name: '确认并更新' }),
    );
    await waitFor(() => expect(api.calls.prompt).toHaveLength(6));
    expect(api.calls.prompt[5]?.text).toBe(
      '确认并更新：\n付款期限从一天改为两天\n影响范围：第二天付款仍算按时',
    );
    await choose('让 AI 起草…');
    await waitFor(() => expect(input).toHaveValue('请按已确认的约定起草：'));
    expect(api.calls.prompt).toHaveLength(6);
    await send('请按已确认的约定起草：客户付款流程。', '发送引导消息', 7);
    await send('查看现有模型。', '发送建模请求', 8);
    await choose('切换到引导式建模');
    await send('如果客户没有付款会怎样？', '发送引导消息', 9);
    expect(
      api.calls.prompt.map(
        ({ focus }) => focus?.kind === 'canvas' && focus.guidedModeling,
      ),
    ).toEqual([
      'start',
      'write',
      'discuss',
      'discuss',
      'discuss',
      'write',
      'handover',
      'discuss',
      'discuss',
    ]);
  });

  it('keeps a source-only handoff unsent even when the editor has a configured model', async () => {
    const source = '合同要求提交交付请求并出具验收证明。';
    const api = installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary(),
        document: createEmptyDomainModel(),
        issues: [],
        initialPrompt: source,
        startAiDraft: false,
      },
    });
    render(
      <AiConfigurationProvider>
        <EditorScreen rootPath="/models/procurement" />
      </AiConfigurationProvider>,
    );
    expect(
      await screen.findByRole('region', { name: '画布 AI 对话' }),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      source,
    );
    expect(api.calls.prompt).toHaveLength(0);
  });

  it.each([true, false])(
    'keeps an unsent imported source in the composer when the agent is unavailable (configured: %s)',
    async (configured) => {
      const source = '合同要求提交交付请求并出具验收证明。';
      const api = installDesktopApi({
        openResult: {
          success: true,
          project: projectSummary(),
          document: createEmptyDomainModel(),
          issues: [],
          initialPrompt: source,
        },
      });
      api.aiConfig.getStatus = async () =>
        aiConfigStatus({ isConfigured: configured });
      api.agent.prompt = async (input) => {
        api.calls.prompt.push(input);
        return { success: false, error: '模型服务请求失败。' };
      };
      render(
        <AiConfigurationProvider>
          <EditorScreen rootPath="/models/procurement" />
        </AiConfigurationProvider>,
      );
      expect(
        await screen.findByRole('region', { name: '画布 AI 对话' }),
      ).toBeVisible();
      if (configured)
        expect(
          await within(
            screen.getByRole('region', { name: 'AI 指令' }),
          ).findByRole('alert'),
        ).toHaveTextContent('模型服务请求失败。');
      expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
        source,
      );
      expect(api.calls.prompt).toHaveLength(configured ? 1 : 0);
      expect(api.calls.persistence).toHaveLength(0);
    },
  );

  it.each(['single', 'batch'] as const)(
    'confirms assumptions locally (%s) without starting an AI turn',
    async (mode) => {
      const document = createDesktopStoryFixture();
      const story = document.stories[0]!;
      const step = story.steps[0]!;
      document.assumptions = [
        {
          type: 'assumption',
          id: 'assumption.signing',
          category: 'pre_contract_boundary',
          status: 'ai_assumed',
          impact: 'high',
          summary: '签署即生效',
          rationale: '材料未明示生效条件。',
          currentChoice: '双方签署时生效',
          alternatives: [
            {
              id: 'deposit',
              label: '付定金后生效',
              businessEffect: '签署与生效分开。',
            },
          ],
          targetRefs: [{ storyId: story.id, stepId: step.id }],
        },
      ];
      if (mode === 'batch')
        document.assumptions.push({
          ...document.assumptions[0]!,
          id: 'assumption.payment',
          summary: '按月结算',
          impact: 'medium',
          targetRefs: [{ storyId: story.id }],
        });
      const api = readyProject(document);
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      const count = mode === 'batch' ? 2 : 1;
      const badge = screen.getByRole('button', { name: `待确认 ${count}` });
      const inbox = within(
        await screen.findByRole('region', { name: '待确认收件箱' }),
      );
      fireEvent.click(badge);
      const drawer = within(
        await screen.findByRole('region', { name: '业务故事' }),
      );
      expect(await drawer.findByText('签署即生效')).toBeVisible();
      if (mode === 'batch') {
        await selectStoryTool('审阅记录');
        const list = within(
          await screen.findByRole('dialog', { name: '本故事审阅清单' }),
        );
        expect(
          list.getByRole('button', { name: '确认所选 0 项' }),
        ).toBeDisabled();
        for (const checkbox of list.getAllByRole('checkbox'))
          fireEvent.click(checkbox);
        fireEvent.click(list.getByRole('button', { name: '确认所选 2 项' }));
        await list.findByRole('heading', { name: '审阅记录' });
        fireEvent.click(list.getByRole('button', { name: '关闭' }));
      } else {
        fireEvent.click(drawer.getByRole('button', { name: '沿用当前口径' }));
      }
      expect(
        (await drawer.findAllByText('已拍板 · 双方签署时生效'))[0],
      ).toBeVisible();
      expect(inbox.getByText('暂无待确认项')).toBeVisible();
      expect(badge).not.toBeInTheDocument();
      expect(
        api.calls.persistence
          .at(-1)
          ?.document.assumptions?.map(({ status }) => status),
      ).toEqual(Array(count).fill('user_confirmed'));
      expect(api.calls.prompt).toHaveLength(0);
      fireEvent.keyDown(window, { key: 'l', metaKey: true });
      const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
      const canvasNode = screen.getByRole('button', { name: /^采购协议（/ });
      act(() => canvasNode.focus());
      fireEvent.click(canvasNode);
      expect(dock).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: '收起对话' }));
      expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
      const patch = within(
        screen.getByRole('region', { name: '本轮模型修改' }),
      );
      const undo = patch.getByRole('button', { name: '撤回本轮' });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      const restoredInbox = await screen.findByRole('region', {
        name: '待确认收件箱',
      });
      expect(
        within(restoredInbox).getByRole('button', { name: /签署即生效/ }),
      ).toBeVisible();
    },
  );

  it.each(['select_alternative', 'override'] as const)(
    'W2/W7 authorizes the exact %s preview, then reopens and undoes it',
    async (action) => {
      const document = createDesktopStoryFixture();
      const story = document.stories[0]!;
      const first = story.steps[0]!;
      const id = 'assumption.signing';
      document.assumptions = [
        {
          type: 'assumption',
          id,
          category: 'pre_contract_boundary',
          status: 'ai_assumed',
          impact: 'high',
          summary: '生效条件待确认',
          rationale: '材料未明示。',
          currentChoice: '签署生效',
          alternatives: [
            {
              id: 'deposit',
              label: '定金到账后生效',
              businessEffect: '推迟生效。',
            },
          ],
          targetRefs: [{ storyId: story.id, stepId: first.id }],
        },
      ];
      const choice =
        action === 'select_alternative' ? '定金到账后生效' : '双方盖章后生效';
      const resolution =
        action === 'select_alternative'
          ? { id, action, alternativeId: 'deposit' }
          : { id, action, choice };
      const rewrite = {
        operator: 'upsert_stories',
        input: {
          stories: [
            {
              kind: 'fulfillment',
              story: {
                ...story,
                steps: [
                  { ...first, narration: choice },
                  ...story.steps.slice(1),
                ],
              },
            },
          ],
        },
      } as const satisfies OperatorCommand;
      const api = readyProject(document);
      let finish!: () => void;
      const completion = new Promise<void>((resolve) => {
        finish = resolve;
      });
      const previewId = crypto.randomUUID();
      const submit = api.agent.prompt;
      api.agent.prompt = async (input) => {
        const result = await submit(input);
        if (input.focus?.kind === 'canvas' && input.focus.reviewDiscussion) {
          const source = { storyId: story.id, stepId: first.id };
          return {
            ...result,
            reviewProposal: reviewReply(input, {
              currentChoice: '签署生效',
              suggestion: {
                kind: 'revise',
                choice,
                evidence: [source],
                rules: [],
                unresolved: [],
              },
              sources: [{ ...source, label: first.activity }],
              preview: {
                id: previewId,
                resolution,
                beforeChoice: '签署生效',
                choice,
                rules: [],
                entities: [],
                flows: [{ id: story.id, label: story.title }],
                steps: [{ ...source, label: first.activity }],
                facts: [],
              },
            }),
          };
        }
        await completion;
        const revised = executeOperator(document, rewrite).document;
        const { transaction: storyChange } = api.agentMock.commitPatch(
          commandPatch(document, rewrite),
        );
        const { transaction: decision } = api.agentMock.commitPatch(
          commandPatch(revised, {
            operator: 'resolve_assumptions',
            input: { resolutions: [resolution] },
          }),
        );
        return { ...result, transactions: [storyChange, decision] };
      };
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      fireEvent.click(screen.getByRole('button', { name: '待确认 1' }));
      const card = within(
        (
          await screen.findByRole('heading', { name: '生效条件待确认' })
        ).closest('article')!,
      );
      fireEvent.click(card.getByRole('button', { name: '补充意图' }));
      sendReviewText(choice);
      const confirmation = await screen.findByRole('button', {
        name: '确认这项修订',
      });
      expect(api.calls.prompt).toHaveLength(1);
      expect(api.calls.persistence).toHaveLength(0);
      fireEvent.click(confirmation);
      fireEvent.click(confirmation);
      await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
      expect(api.calls.prompt[1]?.focus).toMatchObject({
        kind: 'canvas',
        reviewRequest: { kind: 'assumption', resolution },
        reviewExecution: {
          kind: 'assumption',
          previewId,
          revision: api.calls.prompt[0]?.revision,
        },
      });
      expect(await screen.findByText('正在提交这项审阅…')).toBeVisible();
      await act(async () => finish());
      expect(await screen.findByText('本次审阅已提交')).toBeVisible();
      expect(
        api.calls.persistence.at(-1)?.document.stories[0]?.steps[0]?.narration,
      ).toBe(choice);
      expect(
        screen.queryByRole('button', { name: '待确认 1' }),
      ).not.toBeInTheDocument();
      fireEvent.click(await card.findByRole('button', { name: '重新审阅' }));
      await waitFor(() =>
        expect(
          api.agentMock.liveModel()?.document.assumptions?.[0],
        ).toMatchObject({
          currentChoice: choice,
          status: 'ai_assumed',
        }),
      );
      const live = api.agentMock.liveModel()!;
      await act(async () => {
        await api.projects.request(live.editorId, 'checkpoint.restore', {
          operationId: crypto.randomUUID(),
          expectedRevision: live.revision,
          checkpointId: api.calls.prompt[1]!.turnId,
          position: 'before',
        });
      });
      await waitFor(() =>
        expect(
          api.agentMock.liveModel()?.document.assumptions?.[0],
        ).toMatchObject({
          currentChoice: '签署生效',
          status: 'ai_assumed',
        }),
      );
    },
  );

  it('anchors a new field dispute to its step and rewinds a synchronized terminology edit', async () => {
    const model = createDesktopStoryFixture();
    const story = model.stories[0]!;
    const first = story.steps[0]!;
    first.narration = '采购方签署《采购协议》。';
    const api = readyProject(model);
    const targetStepRef = { storyId: story.id, stepId: first.id };
    const dispute = {
      type: 'dispute_playback' as const,
      id: 'dispute.signing-time',
      title: '采购协议签署时点质询',
      challengerRole: '供应方',
      claim: '采购协议何时签署？',
      fieldTarget: { targetStepRef, fieldName: 'asOf' },
      evidenceChain: [
        {
          stepRef: targetStepRef,
          evidenceLabel: '采购协议',
          proofField: 'asOf',
          explanation: '以签署记录举证。',
        },
      ],
      verdict: '依签署记录核验。',
      status: 'pending_review' as const,
    };
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await submit(input);
      const { transaction } = api.agentMock.commitPatch(
        commandPatch(model, {
          operator: 'upsert_dispute_playbacks',
          input: { disputes: [dispute] },
        }),
      );
      return { ...result, transactions: [transaction] };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(await stage.findByRole('button', { name: '字段审阅' }));
    fireEvent.keyDown(
      await screen.findByRole('button', { name: '审阅字段 演练时点' }),
      { key: 'ArrowDown' },
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '发起争议质询' }),
    );
    await waitFor(() =>
      expect(api.calls.prompt[0]?.focus).toMatchObject({
        kind: 'canvas',
        reviewRequest: { kind: 'dispute', targetStepRef, fieldName: 'asOf' },
      }),
    );
    const inline = within(
      await stage.findByRole('region', { name: '本步争议' }),
    );
    expect(
      await inline.findByRole('article', { name: dispute.title }),
    ).toBeVisible();
    fireEvent.click(stage.getByRole('button', { name: '字段审阅' }));
    fireEvent.keyDown(
      screen.getByRole('button', { name: '审阅字段 演练时点' }),
      { key: 'ArrowDown' },
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '发起争议质询' }),
    );
    await waitFor(() =>
      expect(
        inline.getByRole('article', { name: dispute.title }),
      ).toHaveFocus(),
    );
    expect(api.calls.prompt).toHaveLength(1);
    fireEvent.click(
      await stage.findByRole('button', { name: '改名 采购协议' }),
    );
    const input = screen.getByRole('textbox', { name: '新术语' });
    fireEvent.change(input, { target: { value: '采购订单' } });
    fireEvent.submit(input.closest('form')!);
    expect(
      await stage.findByRole('button', { name: '改名 采购订单' }),
    ).toBeVisible();
    expect(stage.getByText('采购方签署《采购订单》。')).toBeVisible();
    expect(
      inline.getByRole('article', { name: '采购订单签署时点质询' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '采购订单（合同）' }),
    ).toBeVisible();
    fireEvent.click(stage.getByRole('button', { name: '撤回术语改名' }));
    expect(
      await stage.findByRole('button', { name: '改名 采购协议' }),
    ).toBeVisible();
    expect(inline.getByRole('article', { name: dispute.title })).toBeVisible();
  });

  it.each(['inbox', 'conversation'])(
    'opens the exact decision from the project %s',
    async (origin) => {
      const document = createDesktopStoryFixture();
      const alternate = structuredClone(document.stories[0]!);
      alternate.id = 'alternate-procurement';
      alternate.title = '另一条采购履约流';
      document.stories.push(alternate);
      const step = alternate.steps[1]!;
      document.assumptions = [
        {
          type: 'assumption',
          id: 'assumption.alternate-deadline',
          category: 'deadline_and_breach',
          status: 'ai_assumed',
          impact: 'high',
          summary: '约定周五交付',
          rationale: '材料未明确交付日。',
          currentChoice: '周五交付',
          alternatives: [
            {
              id: 'monday',
              label: '周一交付',
              businessEffect: '延长履约窗口。',
            },
          ],
          targetRefs: [{ storyId: alternate.id, stepId: step.id }],
        },
      ];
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
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      const inbox = within(
        await screen.findByRole('region', { name: '待确认收件箱' }),
      );
      if (origin === 'inbox') {
        fireEvent.click(inbox.getByRole('button', { name: /约定周五交付/ }));
      } else {
        const call = { toolName: 'upsert_stories', toolCallId: 'receipt' };
        api.agent.prompt = async (input) => {
          api.calls.prompt.push(input);
          const revision = api.agentMock.liveModel()!.revision;
          return {
            success: true,
            events: [
              {
                type: 'tool-call-started',
                ...call,
                input: {
                  stories: [
                    {
                      kind: 'fulfillment',
                      storyId: alternate.id,
                      steps: { upsert: [step] },
                    },
                  ],
                },
              },
              {
                type: 'tool-call-completed',
                ...call,
                isError: false,
                output: {
                  saveStatus: 'saved',
                  checkStatus: 'no-blockers',
                  revision,
                  pendingReview: {
                    assumptions: [
                      {
                        id: 'assumption.alternate-deadline',
                        topic: '约定周五交付',
                        currentChoice: '周五交付',
                      },
                    ],
                    disputes: [],
                  },
                },
              },
              { type: 'agent-settled', aborted: false },
            ],
          };
        };
        const input = screen.getByRole('textbox', { name: '业务场景' });
        fireEvent.change(input, { target: { value: '核对交付请求' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        const activity = within(
          await screen.findByRole('region', { name: '建模进展' }),
        );
        fireEvent.click(activity.getByText(/建模过程 ·/));
        expect(activity.getByText(/发起「交付请求」/)).toBeVisible();
        fireEvent.click(activity.getByRole('button', { name: '定位步骤' }));
        const script = await screen.findByRole('region', { name: '业务故事' });
        await waitFor(() =>
          expect(
            script.querySelector('[aria-current="step"][data-story-step-key]'),
          ).toHaveAttribute(
            'data-story-step-key',
            alternate.id + '#' + step.id,
          ),
        );
        fireEvent.click(screen.getByRole('button', { name: /展开建模进展/ }));
        fireEvent.click(
          await activity.findByRole('button', { name: '去审阅' }),
        );
        expect(api.calls.prompt).toHaveLength(1);
        expect(api.calls.persistence).toHaveLength(0);
      }
      const review = within(screen.getByRole('region', { name: '业务故事' }));
      const card = (
        await review.findByRole('heading', { name: '约定周五交付' })
      ).closest('article')!;
      await waitFor(() => expect(card).toHaveFocus());
      expect(card.closest('[data-story-step]')).toHaveAttribute(
        'aria-current',
        'step',
      );

      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      expect(
        await within(
          card.closest('[data-story-step]') as HTMLElement,
        ).findByLabelText('工程契约 X 光'),
      ).toBeVisible();
    },
  );

  it('opens a generated script, applies a batch of review comments, and exposes the story in delivery', async () => {
    const document = createProcurementModel();
    const api = readyProject(document);
    const storyId = 'end-to-end-payment';
    const storyTitle = '端到端付款验收';
    const steps = createPaymentStory().steps.map((step) => ({
      ...step,
      narration: `在本次付款场景中，经办方按流程${step.activity}单据。`,
    }));
    const patch = commandPatch(document, {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            story: {
              type: 'story',
              kind: 'primary',
              id: storyId,
              title: storyTitle,
              primaryContextRef: createPaymentStory().primaryContextRef,
              steps,
            },
          },
        ],
      },
    });
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const response = await submit(input);
      const review =
        input.focus?.kind === 'canvas'
          ? input.focus.storyReviewFocus
          : undefined;
      if (review) {
        for (const comment of review.comments) {
          const step = steps.find(({ id }) => id === comment.stepId);
          if (!step) throw new Error('Unexpected review target');
          api.agentMock.commitPatch(
            commandPatch(api.agentMock.liveModel()!.document, {
              operator: 'upsert_stories',
              input: {
                stories: [
                  {
                    kind: 'fulfillment',
                    storyId: storyId,
                    steps: {
                      upsert: [
                        {
                          ...step,
                          narration: comment.comment,
                          values: {
                            ...step.values,
                            ...(comment.fieldName === 'paid_minor_units' && {
                              paid_minor_units: 190,
                            }),
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            }),
            undefined,
            input.turnId,
          );
        }
      } else if (api.calls.prompt.length === 1) {
        api.agentMock.commitPatch(patch, undefined, input.turnId);
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            done: true,
            parts: [
              {
                type: 'text',
                text: '付款故事已起草。',
              },
            ],
          },
          input,
        );
      }
      return response;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const openDelivery = () =>
      fireEvent.click(screen.getByRole('button', { name: /^交付(?:就绪|$)/ }));
    openDelivery();
    selectWorkbenchTab('Bruno 黑盒验收');
    const bruno = within(
      await screen.findByRole('tabpanel', { name: 'Bruno 黑盒验收' }),
    );
    // The action appears only after the live delivery preview is current.
    fireEvent.click(
      await bruno.findByRole(
        'button',
        { name: 'AI 生成验收场景' },
        { timeout: 10_000 },
      ),
    );
    expect(screen.queryByRole('dialog', { name: '交付中心' })).toBeNull();
    await screen.findByRole('region', { name: '本轮模型修改' });
    const script = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await script.findByRole('heading', { name: storyTitle }),
    ).toBeVisible();
    expect(await script.findAllByText('本轮新增')).toHaveLength(1);
    expect(api.calls.prompt[0]).toMatchObject({
      focus: { kind: 'canvas' },
      text: expect.stringContaining('upsert_stories'),
    });
    expect(api.calls.persistence.at(-1)?.document.stories).toContainEqual(
      expect.objectContaining({
        id: 'end-to-end-payment',
        title: storyTitle,
        steps,
      }),
    );
    expect(script.getByRole('button', { name: '对比变化点' })).toBeVisible();
    const submitComment = async (text: string) => {
      fireEvent.change(await script.findByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(script.getByRole('button', { name: '保存修改意见' }));
    };
    fireEvent.click(script.getAllByRole('button', { name: '添加修改意见' })[0]);
    await submitComment('双方已核对签约内容。');
    const receiptStep = screen
      .getByRole('region', { name: '业务故事' })
      .querySelector('[data-story-step="3"] [data-story-step-toggle]');
    if (!receiptStep) throw new Error('Missing receipt step');
    fireEvent.click(receiptStep);
    fireEvent.click(script.getByRole('button', { name: '字段审阅' }));
    const receiptField = screen.getByRole('button', {
      name: /审阅字段.*确认金额/,
    });
    fireEvent.keyDown(receiptField, { key: 'Enter' });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '提修改意见' }),
    );
    await submitComment('实付 190 分。');
    await selectStoryTool('修改意见');
    fireEvent.click(
      await screen.findByRole('button', { name: '生成 AI 修订草稿' }),
    );
    const composer = screen.getByLabelText<HTMLTextAreaElement>('业务场景');
    expect(composer.value).toContain('实付 190 分。');
    expect(api.calls.prompt).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() =>
      expect(api.calls.prompt[1]?.focus).toMatchObject({
        kind: 'canvas',
        storyReviewFocus: {
          flowId: storyId,
          comments: [
            { stepId: steps[0].id, comment: '双方已核对签约内容。' },
            {
              stepId: steps[2].id,
              fieldName: 'paid_minor_units',
              comment: '实付 190 分。',
            },
          ],
        },
      }),
    );
    expect(await script.findByText('实付 190 分。')).toBeVisible();
    expect(script.getAllByText('旁白已修改')).toHaveLength(1);
    const firstStep = screen
      .getByRole('region', { name: '业务故事' })
      .querySelector('[data-story-step="1"] [data-story-step-toggle]');
    if (!firstStep) throw new Error('Missing first step');
    fireEvent.click(firstStep);
    expect(script.getByText('旁白已修改')).toBeVisible();
    expect(script.queryByRole('button', { name: '修改意见 2' })).toBeNull();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: '撤回本轮' }));
    await act(async () => undefined);
    expect(api.calls.persistence.at(-1)?.document.stories[0]?.steps).toEqual(
      steps,
    );
    openDelivery();
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    selectWorkbenchTab('OpenAPI 3.1 契约');
    const browser = within(
      await delivery.findByRole('region', { name: '故事与接口' }),
    );
    const storyEntry = browser.getByRole('button', { name: storyTitle });
    fireEvent.click(storyEntry);
    expect(storyEntry).toHaveAttribute('aria-pressed', 'true');
    expect(
      await browser.findByRole('button', {
        name: /POST .*payment.*confirmation/,
      }),
    ).toBeVisible();
  });

  it.each(['before', 'after'] as const)(
    'M04 blocks the entire batch when a step disappears %s staging',
    async (when) => {
      const document = createDesktopStoryFixture();
      const authored = document.stories[0]!;
      const removedStep = authored.steps.at(-1)!;
      const api = readyProject(document);
      render(<EditorScreen rootPath="/models/procurement" />);
      const stage = await screen.findByRole('region', { name: '业务故事' });
      const script = within(stage);
      const add = async (text: string) => {
        fireEvent.click(
          await script.findByRole('button', { name: '添加修改意见' }),
        );
        fireEvent.change(script.getByRole('textbox'), {
          target: { value: text },
        });
        fireEvent.click(script.getByRole('button', { name: '保存修改意见' }));
      };
      await add('首步仍有效');
      const laterStep = stage.querySelector(
        `[data-story-step="${removedStep.sequence}"] [data-story-step-toggle]`,
      );
      assert(laterStep);
      fireEvent.click(laterStep);
      await add('末步将移除');
      const openComments = async () => {
        await selectStoryTool('修改意见');
        return within(await screen.findByRole('dialog', { name: '修改意见' }));
      };
      const list = await openComments();
      const fill = list.getByRole('button', { name: '生成 AI 修订草稿' });
      if (when === 'after') {
        fireEvent.click(fill);
        await waitFor(() =>
          expect(screen.queryByRole('dialog', { name: '修改意见' })).toBeNull(),
        );
        expect(
          screen.getByRole<HTMLTextAreaElement>('textbox', { name: '业务场景' })
            .value,
        ).toContain('末步将移除');
      }
      expect(api.calls.prompt).toHaveLength(0);
      await act(async () => {
        api.mcpMock.requestWrite(
          commandPatch(document, {
            operator: 'upsert_stories',
            input: {
              stories: [
                {
                  kind: 'fulfillment',
                  storyId: authored.id,
                  steps: { remove: [removedStep.id] },
                },
              ],
            },
          }),
        );
      });
      await waitFor(() =>
        expect(
          stage.querySelector(`[data-story-step="${removedStep.sequence}"]`),
        ).toBeNull(),
      );
      if (when === 'after') {
        fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
        await waitFor(() =>
          expect(
            screen.queryByRole('button', { name: '移除对话对象' }),
          ).toBeNull(),
        );
      }
      const remaining = when === 'before' ? list : await openComments();
      fireEvent.click(
        remaining.getByRole('button', { name: '生成 AI 修订草稿' }),
      );
      expect(remaining.getByRole('alert')).toHaveTextContent(
        '请纠正或移除失效意见',
      );
      expect(remaining.getByText('首步仍有效')).toBeVisible();
      expect(remaining.getByText('末步将移除')).toBeVisible();
      expect(api.calls.prompt).toHaveLength(0);
    },
  );

  it('M04 and M05 stage one flow, detach ordinary chat, and settle only sent versions', async () => {
    const document = createDesktopStoryFixture();
    const primary = document.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'alternate-review-flow',
      title: '第二条履约流',
    };
    document.stories.push(alternate);
    const api = readyProject(document);
    const prompt = api.agent.prompt;
    type Outcome = 'completed' | 'cancelled' | 'failed';
    let finish: ((outcome: Outcome) => void) | undefined;
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      if (input.focus?.kind !== 'canvas' || !input.focus.storyReviewFocus)
        return result;
      const outcome = await new Promise<Outcome>((resolve) => {
        finish = resolve;
      });
      if (outcome === 'cancelled')
        return { success: false, cancelled: true, error: '访谈已取消。' };
      return outcome === 'completed'
        ? result
        : { success: false, error: '修订连接中断' };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    const script = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    const add = async (text: string) => {
      fireEvent.click(
        await script.findByRole('button', { name: '添加修改意见' }),
      );
      fireEvent.change(script.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(script.getByRole('button', { name: '保存修改意见' }));
    };
    const openList = async () => {
      await selectStoryTool('修改意见');
      return within(await screen.findByRole('dialog', { name: '修改意见' }));
    };
    const edit = (
      list: ReturnType<typeof within>,
      old: string,
      text: string,
    ) => {
      const row = within(list.getByText(old).closest('li')!);
      fireEvent.click(row.getByRole('button', { name: '编辑' }));
      fireEvent.change(list.getByRole('textbox', { name: '修改意见原话' }), {
        target: { value: text },
      });
      fireEvent.click(list.getByRole('button', { name: '保存修改意见' }));
    };
    const stage = async (list: ReturnType<typeof within>) => {
      fireEvent.click(list.getByRole('button', { name: '生成 AI 修订草稿' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: '修改意见' })).toBeNull(),
      );
    };
    const closeList = () =>
      fireEvent.click(
        within(screen.getByRole('dialog', { name: '修改意见' })).getByRole(
          'button',
          { name: '关闭' },
        ),
      );
    const send = () =>
      fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    const instructionForm = within(
      screen.getByRole('form', { name: 'AI 指令' }),
    );

    await selectCanvasFlow(/采购履约流/);
    await script.findByRole('heading', { name: primary.title });
    await add('第一条流程修改意见');
    await selectCanvasFlow(/第二条履约流/);
    await script.findByRole('heading', { name: alternate.title });
    await add('第二条流程原意见');
    await add('另一条待发意见');
    await add('回执到达时仍在编辑');
    const composer = screen.getByLabelText<HTMLTextAreaElement>('业务场景');
    fireEvent.change(composer, { target: { value: '我原有的聊天草稿' } });
    let list = await openList();
    expect(list.queryByText('第一条流程修改意见')).toBeNull();
    expect(list.queryByRole('button', { name: '查看全部流程' })).toBeNull();
    edit(list, '第二条流程原意见', '第二条流程新意见');
    await stage(list);
    expect(composer.value).toContain('第二条流程新意见');
    expect(composer.value).not.toContain('第一条流程修改意见');
    await waitFor(() => expect(composer).toHaveFocus());
    expect(api.calls.prompt).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '移除对话对象' }));
    expect(composer).toHaveValue('我原有的聊天草稿');

    await stage(await openList());
    fireEvent.change(composer, {
      target: { value: '和这批修改意见无关的聊天' },
    });
    send();
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    expect(api.calls.prompt[0]?.focus).not.toHaveProperty('storyReviewFocus');

    await stage(await openList());
    const sendButton = screen.getByRole('button', { name: '发送建模请求' });
    act(() => {
      fireEvent.click(sendButton);
      fireEvent.click(sendButton);
    });
    await waitFor(() => expect(finish).toBeDefined());
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.calls.prompt[1]).toMatchObject({
      text: expect.stringContaining('第二条流程新意见'),
      focus: { kind: 'canvas', storyReviewFocus: { flowId: alternate.id } },
    });
    await act(async () => finish?.('failed'));
    expect(composer.value).toContain('第二条流程新意见');
    list = await openList();
    expect(list.getByText('第二条流程新意见')).toBeVisible();
    closeList();

    finish = undefined;
    send();
    await waitFor(() => expect(finish).toBeDefined());
    fireEvent.click(instructionForm.getByRole('button', { name: '停止' }));
    await act(async () => finish?.('cancelled'));
    expect(api.calls.abort).toHaveLength(1);
    expect(composer.value).toContain('第二条流程新意见');

    finish = undefined;
    send();
    await waitFor(() => expect(finish).toBeDefined());
    fireEvent.click(instructionForm.getByRole('button', { name: '停止' }));
    list = await openList();
    edit(list, '第二条流程新意见', '发送后编辑的意见');
    edit(list, '发送后编辑的意见', '第二条流程新意见');
    closeList();
    await add('发送后新增的意见');
    await selectCanvasFlow(/采购履约流/);
    list = await openList();
    expect(list.getByText('第一条流程修改意见')).toBeVisible();
    closeList();
    await add('发送期间在第一条流程新增');
    await selectCanvasFlow(/第二条履约流/);
    list = await openList();
    const row = within(list.getByText('回执到达时仍在编辑').closest('li')!);
    fireEvent.click(row.getByRole('button', { name: '编辑' }));
    const input = list.getByRole('textbox', { name: '修改意见原话' });
    fireEvent.change(input, { target: { value: '尚未保存' } });
    fireEvent.change(input, { target: { value: '回执到达时仍在编辑' } });
    await act(async () => finish?.('completed'));
    expect(api.calls.abort).toHaveLength(2);
    expect(input).toBeVisible();
    expect(input).toHaveValue('回执到达时仍在编辑');
    fireEvent.click(list.getByRole('button', { name: '保存修改意见' }));
    closeList();
    await selectCanvasFlow(/采购履约流/);
    list = await openList();
    expect(list.getByText('第一条流程修改意见')).toBeVisible();
    expect(list.getByText('发送期间在第一条流程新增')).toBeVisible();
    closeList();
    await selectCanvasFlow(/第二条履约流/);
    list = await openList();
    expect(list.getByText('回执到达时仍在编辑')).toBeVisible();
    expect(list.getByText('第二条流程新意见')).toBeVisible();
    expect(list.getByText('发送后新增的意见')).toBeVisible();
    expect(list.queryByText('另一条待发意见')).toBeNull();
    expect(api.calls.prompt).toHaveLength(4);
  });

  it('M05 leaves the new workspace draft intact when an old workspace replies successfully', async () => {
    const document = createDesktopStoryFixture();
    const open = (rootPath: string, persistenceId: string) => {
      const api = installDesktopApi({
        openResult: {
          success: true,
          project: projectSummary({ rootPath }),
          document,
          persistenceId,
          issues: [],
        },
      });
      return api;
    };
    const original = open('/models/procurement', 'old-editor');
    const prompt = original.agent.prompt;
    const receipt = deferred<void>();
    original.agent.prompt = async (input) => {
      const result = await prompt(input);
      await receipt.promise;
      return result;
    };
    const stage = async (text: string) => {
      const script = within(
        await screen.findByRole('region', { name: '业务故事' }),
      );
      fireEvent.click(
        await script.findByRole('button', { name: '添加修改意见' }),
      );
      fireEvent.change(script.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(script.getByRole('button', { name: '保存修改意见' }));
      await selectStoryTool('修改意见');
      fireEvent.click(
        await screen.findByRole('button', { name: '生成 AI 修订草稿' }),
      );
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: '修改意见' })).toBeNull(),
      );
    };
    const view = render(<EditorScreen rootPath="/models/procurement" />);
    await stage('原工作区的待发意见');
    fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() => expect(original.calls.prompt).toHaveLength(1));

    const replacement = open('/models/procurement-next', 'new-editor');
    view.rerender(<EditorScreen rootPath="/models/procurement-next" />);
    await stage('新工作区的待发意见');
    await act(async () => receipt.resolve());
    const composer = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: '业务场景',
    });
    expect(composer.value).toContain('新工作区的待发意见');
    expect(replacement.calls.prompt).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() => expect(replacement.calls.prompt).toHaveLength(1));
    expect(replacement.calls.prompt[0]?.focus).toMatchObject({
      kind: 'canvas',
      storyReviewFocus: {
        comments: [expect.objectContaining({ comment: '新工作区的待发意见' })],
      },
    });
  });

  it('opens the new Journey ahead of its newly authored root Story', async () => {
    const document = createProcurementModel();
    const api = readyProject(document);
    const root = createPaymentStory();
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await submit(input);
      api.agentMock.commitPatch(
        commandPatch(document, {
          operator: 'upsert_stories',
          input: { stories: [{ kind: 'fulfillment', story: root }] },
        }),
        undefined,
        input.turnId,
      );
      api.agentMock.commitPatch(
        commandPatch(api.agentMock.liveModel()!.document, {
          operator: 'upsert_stories',
          input: {
            journeys: [
              {
                type: 'journey',
                id: 'procurement-journey',
                title: '采购付款旅程',
                rootStoryId: root.id,
                prerequisiteBindings: [],
                roleBindings: [],
              },
            ],
          },
        }),
        undefined,
        input.turnId,
      );
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '起草付款旅程' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const rail = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await rail.findByRole('heading', { name: '采购付款旅程' }),
    ).toBeVisible();
    expect(
      await rail.findAllByRole('article', { name: '业务单据' }),
    ).toHaveLength(1);
    expect(
      rail
        .getAllByRole('button', { expanded: false })
        .filter((button) => button.hasAttribute('data-story-step-toggle')),
    ).toHaveLength(root.steps.length - 1);
    expect(api.calls.persistence).toHaveLength(2);
  });

  it('keeps the current story during a new draft and opens the other story only from its receipt', async () => {
    const document = createDesktopStoryFixture();
    const original = document.stories[0]!;
    const story = {
      ...structuredClone(original),
      id: 'second-procurement',
      title: '补充采购',
    };
    for (const step of story.steps)
      step.basedOn = step.basedOn.map((ref) =>
        ref.replace(original.id + '#', story.id + '#'),
      );
    const api = readyProject(document);
    const finish = deferred<void>();
    const args = { stories: [{ kind: 'fulfillment', story }] } as const;
    api.agent.prompt = async (input) => {
      api.calls.prompt.push(input);
      const call = { toolName: 'upsert_stories', toolCallId: 'add-story' };
      api.agentMock.emitEvent(
        { type: 'tool-call-started', ...call, input: args },
        input,
      );
      await finish.promise;
      api.agentMock.commitPatch(
        commandPatch(document, {
          operator: 'upsert_stories',
          input: { stories: [{ kind: 'fulfillment', story }] },
        }),
        undefined,
        input.turnId,
      );
      const revision = api.agentMock.liveModel()!.revision;
      return {
        success: true,
        events: [
          { type: 'tool-call-started', ...call, input: args },
          {
            type: 'tool-call-completed',
            ...call,
            isError: false,
            output: {
              saveStatus: 'saved',
              checkStatus: 'no-blockers',
              revision,
              rehearsals: [
                {
                  storyId: story.id,
                  documentRevision: revision,
                  totalSteps: story.steps.length,
                  kind: 'offline-replay',
                },
              ],
            },
          },
          { type: 'agent-settled', aborted: false },
        ],
      };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const script = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    await script.findByRole('heading', { name: original.title });
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '再起草一条采购故事' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const dock = within(
      await screen.findByRole('region', { name: '画布 AI 对话' }),
    );
    await dock.findByRole('region', { name: '建模进展' });
    fireEvent.click(screen.getByRole('button', { name: '收起对话' }));
    const compact = await screen.findByRole('button', { name: /展开建模进展/ });
    await act(async () => finish.resolve());
    await waitFor(() => expect(compact).toHaveTextContent(story.title));
    await waitFor(() => expect(compact).toHaveTextContent('已保存'));
    expect(script.getByRole('heading', { name: original.title })).toBeVisible();
    fireEvent.click(compact);
    const progress = within(
      await dock.findByRole('region', { name: '建模进展' }),
    );
    expect(progress.getByText('已完成离线回放。')).toBeVisible();
    fireEvent.click(progress.getByRole('button', { name: '查看故事' }));
    expect(
      await script.findByRole('heading', { name: story.title }),
    ).toBeVisible();
    expect(api.calls.prompt).toHaveLength(1);
    expect(api.calls.persistence).toHaveLength(1);
  });

  it('persists writes during the turn and keeps one checkpoint for undo', async () => {
    const api = readyProject();
    let finish!: () => void;
    const turnSettled = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const execute = api.agent.prompt;
    api.agent.prompt = async (input) => {
      for (const value of ['第一次修改', '最终名称']) {
        api.agentMock.commitPatch(
          commandPatch(api.agentMock.liveModel()!.document, {
            operator: 'update_model_manifest',
            input: { name: value },
          }),
          undefined,
          input.turnId,
        );
      }
      await turnSettled;
      const result = await execute(input);
      return {
        ...result,
        events: [
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '已修改模型名称。' }],
            done: true,
          },
          { type: 'agent-settled', aborted: false },
        ],
      };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '更新名称' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(api.agentMock.liveModel()?.document.manifest.name).toBe(
        '最终名称',
      ),
    );
    const checkpoint = screen.getByRole('region', { name: '本轮模型修改' });
    expect(
      within(checkpoint).getByRole('button', { name: '撤回本轮' }),
    ).toBeDisabled();
    expect(
      api.calls.persistence.map(({ document }) => document.manifest.name),
    ).toEqual(['第一次修改', '最终名称']);
    const trigger = screen.getByRole('button', {
      name: '概念词典',
    });
    fireEvent.click(trigger);
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(screen.queryByRole('dialog', { name: '业务概念词典' })).toBeNull();
    finish();
    expect(await screen.findByText('已修改模型名称。')).toBeVisible();
    const undo = await screen.findByRole('button', { name: '撤回本轮' });
    expect(undo).toBeEnabled();
    expect(api.calls.persistence).toHaveLength(2);
    fireEvent.click(undo);
    await act(async () => undefined);
    expect(api.calls.persistence.at(-1)?.document.manifest.name).toBe(
      createDesktopFixture().manifest.name,
    );
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(await findGlossary()).toBeVisible();
  });

  it('submits directly from the populated canvas and streams a global reply above the same input', async () => {
    const api = readyProject();
    let finish!: () => void;
    api.agent.prompt = async (input) => {
      api.calls.prompt.push(input);
      api.agentMock.emitEvent(
        {
          type: 'assistant-message',
          parts: [{ type: 'text', text: '正在核对付款期限' }],
          done: false,
        },
        input,
      );
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { success: true };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect(input).not.toHaveFocus();
    expect(
      screen.queryByRole('heading', { name: '从业务场景起草领域故事' }),
    ).toBeNull();
    expect(screen.getAllByRole('textbox', { name: '业务场景' })).toEqual([
      input,
    ]);
    fireEvent.keyDown(window, { key: '/' });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: '  核对付款期限  ' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(api.calls.prompt).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    const panel = await screen.findByRole('region', { name: '画布 AI 对话' });
    expect(await within(panel).findByText('正在核对付款期限')).toBeVisible();
    expect(api.calls.prompt).toEqual([
      expect.objectContaining({
        text: '核对付款期限',
        focus: { kind: 'canvas', guidedModeling: 'discuss' },
      }),
    ]);
    expect(within(panel).queryByRole('textbox')).toBeNull();
    expect(within(panel).getByRole('button', { name: '停止' })).toBeEnabled();
    expect(
      within(screen.getByRole('form', { name: 'AI 指令' })).getByRole(
        'button',
        {
          name: '停止',
        },
      ),
    ).toBeEnabled();
    await act(async () => finish());
    expect(input).toHaveValue('');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('shows the configured model and CLI, opens settings from the engine menu, and clears messages without losing the selection', async () => {
    const api = readyProject();
    const builtin = aiConfigStatus({
      activeModelName: 'deepseek-chat',
      thinkingLevel: 'low',
    });
    const configuration = {
      ...builtin,
      agents: [...builtin.agents, exampleCli],
    };
    api.aiConfig.getStatus = async () => configuration;
    api.aiConfig.selectAgent = vi.fn(async ({ agentId }) => {
      api.agentMock.emitSessionState({
        ...sessionReady,
        phase: 'warming',
        configOptions: [],
      });
      return { ...configuration, activeAgentId: agentId };
    });
    render(editorWithAi());
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    const model = await screen.findByRole('button', {
      name: '切换对话引擎 · deepseek-chat · 低思考',
    });
    expect(model).toHaveTextContent('deepseek-chat · 低思考');
    fireEvent.keyDown(model, { key: 'Enter' });
    expect(screen.getByRole('menuitem', { name: '配置模型…' })).toBeVisible();
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Example CLI · npx' }),
    );
    expect(api.aiConfig.selectAgent).toHaveBeenCalledExactlyOnceWith({
      agentId: exampleCli.id,
      registryRuntime: 'npx',
    });
    expect(
      await screen.findByRole('button', cliButton('连接中…')),
    ).toBeVisible();
    act(() => api.agentMock.emitSessionState(sessionReady));
    fireEvent.keyDown(
      await screen.findByRole('button', cliButton('Fast Model')),
      { key: 'Enter' },
    );
    expect(
      screen.getByRole('menuitemradio', { name: 'Fast Model', checked: true }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Smart Model' }));
    expect(
      await screen.findByRole('button', cliButton('Smart Model')),
    ).toBeEnabled();
    fireEvent.keyDown(screen.getByRole('button', cliButton('Smart Model')), {
      key: 'Enter',
    });
    expect(
      screen.getByRole('menuitemradio', { name: 'Build', checked: true }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('menuitemcheckbox', {
        name: '深入思考',
        checked: false,
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', cliButton('Smart Model')),
      ).toBeEnabled(),
    );
    expect(api.calls.setConfigOption).toEqual([
      { rootPath: sessionReady.rootPath, configId: 'model', value: 'smart' },
      { rootPath: sessionReady.rootPath, configId: 'reasoning', value: true },
    ]);
    expect(api.calls.prompt).toEqual([]);

    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '核对交付期限' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    expect(within(dock).getByText('核对交付期限')).toBeVisible();
    const clear = within(dock).getByRole('button', { name: '清空会话' });
    await waitFor(() => expect(clear).toBeEnabled());
    fireEvent.keyDown(screen.getByRole('button', { name: /切换对话引擎/ }), {
      key: 'Enter',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: '配置模型…' }));
    const settings = screen.getByRole('dialog', { name: '设置' });
    expect(
      within(settings).getByRole('tab', { name: '本地 CLI 助手' }),
    ).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(settings).getByRole('button', { name: '取消' }));

    fireEvent.click(clear);
    expect(clear).toBeDisabled();
    expect(dock).toBeVisible();
    expect(
      within(dock).getByRole('heading', { name: '画布 AI 对话已就绪' }),
    ).toBeVisible();
    expect(within(dock).queryByText('核对交付期限')).toBeNull();
    expect(within(dock).getByText('当前焦点 · 交付请求')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'AI 指令' })).getByRole(
        'button',
        { name: '移除对话对象' },
      ),
    ).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('keeps an unavailable saved runtime out of the editor engine menu and settings actions', async () => {
    const api = readyProject();
    const launchHint = '缺少 uvx，请安装 uv。';
    const notice = `${launchHint} 恢复该运行时或重新选择助手。`;
    const configuration = aiConfigStatus({
      activeAgentId: exampleCli.id,
      isConfigured: false,
      notice,
      agents: [
        ...aiConfigStatus().agents,
        { ...exampleCli, registryRuntime: 'uvx', runnable: false, launchHint },
      ],
    });
    api.aiConfig.getStatus = async () => configuration;
    api.aiConfig.selectAgent = vi.fn(async () => configuration);
    api.aiConfig.testAgentHandshake = vi.fn(async () => ({ success: true }));
    render(editorWithAi());
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    const engine = await screen.findByRole('button', cliButton('待配置'));
    expect(engine).toHaveAttribute('title', notice);
    fireEvent.keyDown(engine, { key: 'Enter' });
    expect(screen.queryByRole('menuitem', { name: /Example CLI/ })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: '配置模型…' }));
    });

    const settings = within(screen.getByRole('dialog', { name: '设置' }));
    const panel = within(
      settings.getByRole('tabpanel', { name: '本地 CLI 助手' }),
    );
    expect(panel.getByText(notice)).toBeVisible();
    const search = panel.getByRole('searchbox', { name: '搜索助手' });
    fireEvent.change(search, { target: { value: exampleCli.id } });
    expect(panel.getByText('uvx 不可用')).toBeVisible();
    expect(panel.getByText(launchHint)).toBeVisible();
    expect(panel.queryByText('npx 就绪')).toBeNull();
    expect(
      panel.queryByRole('button', { name: '测试连接 · Example CLI' }),
    ).toBeNull();
    expect(
      panel.queryByRole('button', { name: '启用 Example CLI' }),
    ).toBeNull();
    expect(api.aiConfig.testAgentHandshake).not.toHaveBeenCalled();
    expect(api.aiConfig.selectAgent).not.toHaveBeenCalled();
  });

  it('recovers a failed CLI session without blocking the canvas and degrades when no options are exposed', async () => {
    const api = readyProject();
    api.aiConfig.getStatus = async () => activeCli();
    const failed: AgentSessionState = {
      ...sessionReady,
      phase: 'error',
      error: '请先在 CLI 登录。',
      configOptions: [],
    };
    api.agentMock.emitSessionState(failed);
    const noOptions: AgentSessionState = { ...sessionReady, configOptions: [] };
    api.agent.warmSession = vi.fn(async () => {
      api.agentMock.emitSessionState(noOptions);
      return noOptions;
    });
    render(editorWithAi());
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    const disconnected = await screen.findByRole('button', cliButton('未连接'));
    act(() =>
      api.agentMock.emitSessionState({
        ...sessionReady,
        rootPath: '/models/other-project',
      }),
    );
    expect(disconnected).toBeVisible();
    expect(screen.getByRole('textbox', { name: '业务场景' })).toBeEnabled();
    fireEvent.keyDown(disconnected, { key: 'Enter' });
    expect(screen.getByText('请先在 CLI 登录。')).toBeVisible();
    fireEvent.click(
      screen.getByRole('menuitem', { name: '重新连接 CLI 会话' }),
    );
    const fallback = await screen.findByRole('button', cliButton());
    await waitFor(() => expect(fallback).toBeEnabled());
    expect(api.agent.warmSession).toHaveBeenCalledExactlyOnceWith({
      rootPath: sessionReady.rootPath,
    });
    fireEvent.keyDown(fallback, { key: 'Enter' });
    expect(screen.queryByRole('menuitemradio')).toBeNull();
    expect(
      screen.queryByRole('menuitem', { name: '重新连接 CLI 会话' }),
    ).toBeNull();
    expect(screen.getByRole('menuitem', { name: '配置模型…' })).toBeVisible();
  });

  it('renders config failures and prevents changing CLI options during a turn', async () => {
    const api = readyProject();
    api.aiConfig.getStatus = async () => activeCli();
    api.agentMock.emitSessionState(sessionReady);
    let finish = () => undefined as void;
    api.agent.prompt = async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { success: true };
    };
    let settleConfig = () => undefined as void;
    api.agent.setConfigOption = vi.fn(async () => {
      await new Promise<void>((resolve) => {
        settleConfig = resolve;
      });
      return { success: false as const, error: 'CLI 拒绝了模型切换。' };
    });
    render(editorWithAi());
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    const trigger = await screen.findByRole('button', cliButton('Fast Model'));
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Smart Model' }));
    expect(trigger).toBeDisabled();
    await act(async () => settleConfig());
    expect(await screen.findByText('CLI 拒绝了模型切换。')).toHaveAttribute(
      'role',
      'alert',
    );
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: '核对交付期限' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await within(screen.getByRole('form', { name: 'AI 指令' })).findByRole(
      'button',
      { name: '停止' },
    );
    fireEvent.keyDown(screen.getByRole('button', cliButton('Fast Model')), {
      key: 'Enter',
    });
    const choice = screen.getByRole('menuitemradio', { name: 'Smart Model' });
    expect(choice).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('menuitemcheckbox', { name: '深入思考' }),
    ).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(choice);
    expect(api.agent.setConfigOption).toHaveBeenCalledOnce();
    await act(async () => finish());
  });

  it('retains one thread across repeated collapses', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const toggle = screen.getByRole('button', { name: '展开对话' });
    const panel = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    );
    expect(panel).toBeEmptyDOMElement();
    fireEvent.click(toggle);
    const body = screen.getByRole('region', { name: '画布 AI 对话' });
    expect(body).toHaveFocus();
    fireEvent.keyDown(body, { key: 'Escape' });
    expect(toggle).toHaveFocus();
    expect(panel).toHaveAttribute('inert');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toContainElement(body);
    fireEvent.click(toggle);
    expect(screen.getByRole('region', { name: '画布 AI 对话' })).toBe(body);
    expect(body).toHaveFocus();
    fireEvent.click(toggle);
    expect(panel).toHaveAttribute('inert');
    expect(panel).toContainElement(body);
    expect(api.calls.abort).toEqual([]);
  });

  it('stops a turn with the dock collapsed and keeps the draft available', async () => {
    const api = readyProject();
    let finish!: () => void;
    api.agent.prompt = async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { success: false, cancelled: true, error: '访谈已取消。' };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '核对付款期限' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('button', { name: '收起对话' }));
    const form = within(screen.getByRole('form', { name: 'AI 指令' }));
    fireEvent.click(form.getByRole('button', { name: '停止' }));
    expect(api.calls.abort).toEqual(['/models/procurement']);
    await act(async () => finish());
    expect(input).toHaveValue('核对付款期限');
    expect(form.getByRole('button', { name: '发送建模请求' })).toBeEnabled();
  });

  it('returns from the glossary and focuses the canvas input with Cmd+Shift+K', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await findGlossary();
    fireEvent.keyDown(glossary, { key: 'k', metaKey: true, shiftKey: true });
    const input = screen.getByLabelText('业务场景');
    await waitFor(() => expect(input).toHaveFocus());
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.getByRole('button', { name: '展开对话' })).toHaveFocus();
    expect(
      container.querySelector('[data-region="story-first-stage"]'),
    ).toContainElement(input);
    expect(input).toBeVisible();
  });

  it('keeps a failed global draft for retry when Escape folds the conversation', async () => {
    const api = readyProject();
    api.agent.prompt = async () => ({
      success: false,
      error: '模型暂时不可用',
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '/' });
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '追补一份交接记录' } });
    fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: 'AI 指令' })).getByRole(
          'alert',
        ),
      ).toHaveTextContent('模型暂时不可用'),
    );
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).not.toHaveFocus();
    expect(input).toHaveValue('追补一份交接记录');
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
  });

  it('sends the selected evidence directly and folds the conversation and then clears selection with Escape', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const request = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(request);
    fireEvent.keyDown(request, { key: '/' });
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect(input).toHaveFocus();
    expect(screen.getByRole('region', { name: '画布 AI 对话' })).toBeVisible();
    fireEvent.change(input, { target: { value: '谁应交付？' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    expect(api.calls.prompt[0]).toMatchObject({
      text: '谁应交付？',
      focus: {
        kind: 'entities',
        nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
        inquiry: 'trace',
      },
    });
    const focusChip = within(dock).getByRole('button', { name: '交付请求' });
    expect(dock).not.toContainElement(input);
    focusChip.focus();
    fireEvent.keyDown(focusChip, { key: 'K', metaKey: true, shiftKey: true });
    expect(input).toHaveFocus();
    await waitFor(() => expect(input).toHaveValue(''));
    fireEvent.change(input, { target: { value: '还有哪些约定？' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).not.toHaveFocus();
    expect(input).toHaveValue('还有哪些约定？');
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
    expect(request).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(request, { key: 'Escape' });
    expect(request).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('region', { name: 'AI 指令' })).toBeVisible();
  });

  it('preserves global and selected turns through focus changes and visits to other surfaces', async () => {
    const api = readyProject();
    const prompt = api.agent.prompt;
    api.agent.prompt = (input) => {
      const result = prompt(input);
      api.agentMock.emitEvent(
        {
          type: 'assistant-message',
          parts: [
            {
              type: 'text',
              text:
                input.focus?.kind === 'canvas'
                  ? '已核对业务全景'
                  : '供货方负责交付',
            },
          ],
          done: true,
        },
        input,
      );
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const request = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    const confirmation = screen.getByRole('button', {
      name: '交付确认（履约确认）',
    });
    const input = screen.getByRole('textbox', { name: '业务场景' });
    const send = async (text: string) => {
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
      await waitFor(() => expect(input).toHaveValue(''));
    };
    await send('核对业务全景');
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    fireEvent.click(request);
    await send('谁应交付？');
    fireEvent.click(confirmation);
    expect(within(dock).getByText('当前焦点 · 交付确认')).toBeVisible();
    expect(
      within(dock).getByText('全局画布').closest('[data-role="user"]'),
    ).toHaveTextContent('核对业务全景');
    const requestChip = within(dock).getByRole('button', { name: '交付请求' });
    expect(requestChip.closest('[data-role="user"]')).toHaveTextContent(
      '谁应交付？',
    );
    fireEvent.click(requestChip);
    expect(request).toHaveAttribute('aria-pressed', 'true');
    expect(confirmation).toHaveAttribute('aria-pressed', 'false');
    expect(api.calls.prompt.map(({ focus }) => focus)).toEqual([
      { kind: 'canvas', guidedModeling: 'discuss' },
      {
        kind: 'entities',
        nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
        inquiry: 'trace',
        guidedModeling: 'discuss',
      },
    ]);

    fireEvent.click(screen.getByRole('button', { name: '收起对话' }));
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
    expect(request).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    fireEvent.keyDown(window, { key: 'K', metaKey: true, shiftKey: true });
    const composer = await screen.findByRole('textbox', { name: '业务场景' });
    await waitFor(() => expect(composer).toHaveFocus());
    const reopened = screen.getByRole('region', { name: '画布 AI 对话' });
    expect(reopened).toHaveTextContent('核对业务全景');
    expect(reopened).toHaveTextContent('已核对业务全景');
    expect(reopened).toHaveTextContent('谁应交付？');
    expect(reopened).toHaveTextContent('供货方负责交付');

    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    const delivery = await screen.findByRole('dialog', {
      name: '交付中心',
    });
    closeWorkbenchDialog('交付中心');
    await waitFor(() => expect(delivery).not.toBeInTheDocument());
    if (!screen.queryByRole('region', { name: '画布 AI 对话' }))
      fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
    expect(
      screen.getByRole('region', { name: '画布 AI 对话' }),
    ).toHaveTextContent('谁应交付？');
  });

  it('keeps the one composer available and keyboard reachable throughout playback', async () => {
    const api = readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    await selectCanvasFlow();
    expect(
      await screen.findByRole('region', { name: '业务故事' }),
    ).toBeVisible();
    expect(screen.getAllByRole('textbox', { name: '业务场景' })).toEqual([
      input,
    ]);
    fireEvent.keyDown(window, { key: 'K', metaKey: true, shiftKey: true });
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(input).toHaveFocus();
    expect(api.calls.prompt).toHaveLength(0);
  });

  it('opens the affected playback step from a breach finding and keeps ordinary clarification read-only', async () => {
    const document = createDesktopStoryFixture();
    const request = document.entities.find(
      ({ id }) => id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    if ('responsibleRoleRef' in request) delete request.responsibleRoleRef;
    const api = readyProject(document);
    const { promise: pending, resolve: finish } = deferred<void>();
    const sendPrompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await sendPrompt(input);
      await pending;
      return result;
    };
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    api.story.read = vi.fn(async ({ flowId }) =>
      storySnapshot(
        resolveStoryTraces(api.agentMock.liveModel()!.document),
        flowId,
      ),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const radar = async () => {
      fireEvent.click(
        within(screen.getByRole('banner', { name: '工作台顶栏' })).getByRole(
          'button',
          { name: /^交付/ },
        ),
      );
      const dialog = within(
        await screen.findByRole('dialog', { name: '交付中心' }),
      );
      fireEvent.click(
        await dialog.findByRole('button', {
          name: /^建议完善/,
          expanded: false,
        }),
      );
      return dialog;
    };
    let drawer = await radar();
    fireEvent.click(
      await drawer.findByRole('button', { name: '在画布中推演' }),
    );
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await story.findByRole('button', {
        name: '如果违约或超时',
        expanded: true,
      }),
    ).toHaveFocus();
    expect(story.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(story.getByRole('button', { name: '到期仍未履约' })).toBeVisible();
    expect(api.calls.prompt).toEqual([]);
    fireEvent.click(
      story.getByRole('button', { name: '流程上下文与走查历史' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '返回单据' }));
    drawer = await radar();
    const responsibility = drawer
      .getByText(/交付请求.*责任角色未明确/)
      .closest('li')!;
    fireEvent.click(
      within(responsibility).getByRole('button', { name: 'AI 协助澄清' }),
    );
    const draft = await screen.findByRole('textbox', { name: '业务场景' });
    await waitFor(() =>
      expect((draft as HTMLTextAreaElement).value).toContain('先复核当前模型'),
    );
    expect(api.calls.prompt).toHaveLength(0);
    fireEvent.keyDown(draft, { key: 'Enter' });
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: {
          kind: 'entities',
          nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
          readOnly: true,
        },
        text: expect.stringContaining(
          'vacant_responsibility:9f790b4d-f91f-59f1-afa0-5408679f49dd',
        ),
      }),
    );
    const followUp = '还有哪些资料可以核实责任方？';
    expect(draft).toHaveValue('');
    fireEvent.change(draft, { target: { value: followUp } });
    await act(async () => finish());
    expect(draft).toHaveValue(followUp);
    fireEvent.keyDown(draft, { key: 'Enter' });
    await waitFor(() =>
      expect(api.calls.prompt[1]).toMatchObject({
        focus: { kind: 'entities', nodeIds: [request.id], readOnly: true },
        text: followUp,
      }),
    );
    await waitFor(() => expect(draft).toHaveValue(''));
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('locates the changed objects and relation from their separate, accepted assistant replies', async () => {
    const model = createDesktopFixture();
    const nodeIds = [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ];
    const edgeId = 'relation.confirmation-references-request';
    const api = readyProject(model);
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = await submit(input);
      const commands: OperatorCommand[] =
        input.text === '核对无误'
          ? []
          : input.text === '修订两个对象'
            ? nodeIds.map((entityId) => ({
                operator: 'upsert_entities',
                input: {
                  entities: [
                    {
                      ref: entityId,
                      label:
                        '已修订' +
                        model.entities.find(({ id }) => id === entityId)!.label,
                    },
                  ],
                },
              }))
            : [
                {
                  operator: 'upsert_relationships',
                  input: {
                    relationships: [
                      { relationshipId: edgeId, label: '交付复核关系' },
                    ],
                  },
                },
              ];
      for (const command of commands) {
        api.agentMock.commitPatch(
          commandPatch(
            api.agentMock.liveModel()!.document,
            command,
            input.text,
          ),
          undefined,
          input.turnId,
        );
      }
      return {
        ...result,
        events: [
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: `回复：${input.text}` }],
            done: true,
          },
        ],
      };
    };
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    const send = async (value: string) => {
      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: 'Enter' });
      return within(
        await screen.findByRole('region', { name: '画布 AI 对话' }),
      );
    };
    const graph = within(
      screen.getByRole('complementary', { name: '伴随四色图' }),
    );
    const thread = await send('修订两个对象');
    expect(await thread.findByText('回复：修订两个对象')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(2);
    expect(
      await graph.findByRole('button', { name: '本轮修改 2' }),
    ).toBeVisible();
    fireEvent.click(graph.getByRole('button', { name: '自动跟随' }));
    const viewport = container.querySelector(
      '[data-region="canvas-viewport"]',
    )!;
    const world = viewport.querySelector<HTMLElement>('.react-flow__viewport')!;
    const before = world.style.transform;
    await send('修订连线');
    expect(await thread.findByText('回复：修订连线')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(3);
    const locate = await graph.findByRole('button', { name: '本轮修改 1' });
    expect(world.style.transform).toBe(before);
    expect(
      viewport.querySelector(`[data-overlay-edge-id="${edgeId}"]`),
    ).toHaveAttribute('data-overlay-change', 'modified');
    fireEvent.click(locate);
    expect(viewport).toHaveAttribute('data-camera-mode', 'manual');
    await send('核对无误');
    await waitFor(() => expect(locate).not.toBeInTheDocument());

    const message = async (text: string) => {
      const reply = await thread.findByText(`回复：${text}`);
      const row = reply.closest<HTMLElement>('[data-role="assistant"]');
      assert(row);
      return within(row);
    };
    const noChange = await message('核对无误');
    const locateNodes = await (
      await message('修订两个对象')
    ).findByRole('button', { name: '定位变更' });
    const locateEdge = (await message('修订连线')).getByRole('button', {
      name: '定位变更',
    });
    expect(noChange.queryByRole('button', { name: '定位变更' })).toBeNull();

    fireEvent.click(locateEdge);
    expect(
      container.querySelector(`[data-edge-id="${edgeId}"]`),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(locateNodes);
    for (const id of nodeIds) {
      expect(container.querySelector(`[data-node-id="${id}"]`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    fireEvent.click(thread.getByRole('button', { name: '清空会话' }));
    expect(thread.queryByRole('button', { name: '定位变更' })).toBeNull();
  });

  it('grows stormed evidence into a pair and records an agreed compensation from its playback step', async () => {
    const initial = createDesktopFixture();
    const contextId = initial.manifest.entryContextRefs[0]!;
    const seed = initial.entities.filter(
      (entity) =>
        entity.id === contextId ||
        ('contextRef' in entity &&
          entity.contextRef === contextId &&
          (entity.category === 'role' || entity.kind === 'contract')),
    );
    seed.find(({ id }) => id === contextId)!.key = 'context.sale';
    const agreement = seed.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'contract',
    )!;
    agreement.key = 'evidence.sale';
    const seller = seed.find(
      ({ id }) => id === 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
    )!;
    seller.key = 'role.seller';
    const channel = 'd4d7de37-b200-4793-a566-9ca78d7c8a76';
    const channelRole = 'd82ca221-0923-4c1d-9160-dcfd533caf9c';
    seed.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: channel,
        key: 'context.market',
        name: 'Market',
        label: '交易渠道',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'party',
        id: channelRole,
        contextRef: channel,
        key: 'role.channel',
        name: 'Channel Party',
        label: '渠道当事方',
      },
    );
    const baseline = {
      ...initial,
      entities: seed,
      relationships: [],
      rules: [],
    };
    let document: typeof initial = baseline;
    const { times: channelTimes, ...entry } = {
      contextRef: channel,
      responsibleRoleRef: channelRole,
      subjectMatter: 'service' as const,
      times: [
        {
          name: 'started_at',
          timeRole: 'start',
          label: '开始',
          meaning: '本轮发出',
        },
        {
          name: 'expired_at',
          timeRole: 'deadline',
          label: '截止',
          meaning: '本轮失效',
        },
      ] as const,
    };
    const api = installDesktopApi({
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
    const apply = (
      rationale: string,
      edit: OperatorCommand,
      focusNodeId?: string,
    ) => {
      const request = commandPatch(document, edit, rationale);
      act(() => api.agentMock.commitPatch(request, focusNodeId));
      document = api.agentMock.liveModel()!.document;
    };
    const idOf = (key: string) =>
      document.entities.find((e) => e.key === key)!.id;
    const example =
      '买家发出询价，摊主报价 20 元，双方订立口头合同，买家完成付款。';
    const confirmation = '故事已确认，请按这四步铺设凭证。';
    const confirmedPayment =
      '卖方向买方发起付款主张，到账回执确认完成。截止时刻前须到账，确认金额沿用请求上的金额，请补齐这项履约。';
    const scenarioFacts =
      '请为口头买卖合同记录示例。卖方 09:00 签约，10:00 发起付款请求，12:00 截止，逾期仍未收到付款凭证即视为违约。';
    const flowId = 'sale-payment';
    const asOf = '2026-04-01T10:00:00Z';
    const deadline = '2026-04-01T12:00:00Z';
    const breachAsOf = '2026-04-02T12:00:00.000Z';
    const refundDeadline = '2026-04-04T12:00:00Z';
    const exceptionStory =
      '双方确认逾期未到账时，卖方提出退款请求，买方两天内退回货款，以退款确认收尾。请固化。';
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = prompt(input);
      if (input.focus?.kind === 'what_if') {
        expect(input.text).toBe(exceptionStory);
        expect(input.focus).toMatchObject({
          flowId,
          storyId: flowId,
          stepId: 'request',
          stepRef: `${flowId}#request`,
          entityId: idOf('request.payment'),
          triggerKind: 'missing_confirmation',
          targetedRuleId: 'rule.payment-late',
        });
        apply(
          '记录已确认的退款处置',
          {
            operator: 'grow_fulfillment',
            input: {
              contractContextRef: contextId,
              breachOutcomes: [
                {
                  requestRef: input.focus.entityId,
                  condition: '逾期未到账',
                  forkSource: {
                    storyId: input.focus.storyId,
                    stepId: input.focus.stepId,
                    asOf: breachAsOf,
                    values: { expired_at: refundDeadline },
                  },
                  outcome: {
                    kind: 'remedy_pair',
                    remedyRequest: {
                      name: 'Refund Request',
                      label: '退款请求',
                      responsibleRoleRef: idOf('role.seller'),
                      deadlineMeaning: '两天内退回货款',
                      fulfillmentAction: '退回货款',
                    },
                    remedyConfirmation: {
                      name: 'Refund Confirmation',
                      label: '退款确认',
                    },
                  },
                },
              ],
            },
          },
          input.focus.entityId,
        );
      } else if (input.focus?.kind === 'canvas') {
        if (input.text === example) {
          api.agentMock.emitEvent(
            {
              type: 'assistant-message',
              parts: [
                { type: 'text', text: '请复核询价、报价、签约、付款四步。' },
              ],
              done: true,
            },
            input,
          );
          return result;
        }
        expect(input.text).toBe(confirmation);
        apply('头脑风暴', {
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ...entry,
                key: 'evidence.enquiry',
                name: 'Inquiry',
                label: '询价',
                stage: 'rfp',
                category: 'evidence',
                kind: 'rfp',
                attributes: {
                  upsert: [
                    ...channelTimes.map((time) => ({
                      ...time,
                      valueType: 'timestamp' as const,
                      required: true,
                      keyData: true,
                    })),
                  ],
                },
              },
              {
                ...entry,
                key: 'evidence.quotation',
                name: 'Quotation',
                label: '报价',
                stage: 'proposal',
                category: 'evidence',
                kind: 'proposal',
                attributes: {
                  upsert: [
                    ...channelTimes.map((time) => ({
                      ...time,
                      valueType: 'timestamp' as const,
                      required: true,
                      keyData: true,
                    })),
                  ],
                },
              },
              {
                key: 'evidence.payment',
                name: 'Payment Voucher',
                label: '付款凭证',
                stage: 'fulfillment',
                contextRef: contextId,
                responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
                category: 'evidence',
                kind: 'other_evidence',
                attributes: {
                  upsert: [
                    ...[
                      {
                        name: 'created_at',
                        label: '付款时间',
                        meaning: '到账时刻',
                        timeRole: 'occurrence' as const,
                      },
                    ].map((time) => ({
                      ...time,
                      valueType: 'timestamp' as const,
                      required: true,
                      keyData: true,
                    })),
                    ...(
                      [
                        {
                          name: 'amount',
                          label: '实付金额',
                          meaning: '实际付款金额',
                          valueType: 'decimal',
                          required: false,
                        },
                      ] as const
                    ).map((field) => ({ ...field, keyData: true })),
                  ],
                },
              },
            ],
          },
        });
      } else if (input.text === scenarioFacts) {
        const saleRef = idOf('evidence.sale');
        apply('记录付款违约条件', {
          operator: 'mutate_rules',
          input: {
            upsert: [
              {
                rule: {
                  type: 'rule',
                  kind: 'breach',
                  trigger: {
                    event: 'on_deadline',
                    subjectRef: idOf('request.payment'),
                  },
                  contextRef: idOf('context.sale'),
                  id: 'rule.payment-late',
                  label: '逾期未到账',
                  description: '截止后仍未收到付款凭证。',
                  resultType: 'bool',
                  bindings: {
                    now: { type: 'timestamp' },
                    request: { ref: idOf('request.payment') },
                    confirmations: {
                      ref: idOf('evidence.payment'),
                      cardinality: 'many',
                    },
                  },
                  expression:
                    'now > request.expired_at && size(confirmations) == 0',
                },
              },
            ],
          },
        });
        apply(
          '记录已确认的付款示例',
          {
            operator: 'upsert_stories',
            input: {
              stories: [
                {
                  kind: 'fulfillment',
                  story: {
                    type: 'story',
                    id: flowId,
                    title: '买卖付款',
                    kind: 'primary',
                    primaryContextRef: idOf('context.sale'),
                    steps: [
                      {
                        id: 'sign',
                        sequence: 1,
                        actorRef: idOf('role.seller'),
                        activity: '签署',
                        workObjectRef: saleRef,
                        asOf: '2026-04-01T09:00:00Z',
                        values: {},
                        basedOn: [],
                      },
                      {
                        id: 'request',
                        sequence: 2,
                        actorRef: idOf('role.seller'),
                        activity: '请款',
                        workObjectRef: idOf('request.payment'),
                        asOf,
                        values: { expired_at: deadline },
                        basedOn: ['sign'],
                      },
                    ],
                  },
                },
              ],
            },
          },
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
        );
      } else if (
        input.focus?.kind === 'entities' &&
        input.focus.inquiry === 'trace' &&
        input.text !== confirmedPayment
      ) {
        expect(input.text).toContain('split_to_pair');
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text: '**谁向谁主张付款**？' }],
            done: true,
          },
          input,
        );
      } else if (input.text === confirmedPayment) {
        apply(
          '已确认业务事实',
          {
            operator: 'upsert_entities',
            input: {
              entities: [
                {
                  ref: idOf('evidence.payment'),
                  transform: {
                    kind: 'split_to_pair',
                    request: {
                      mode: 'create',
                      key: 'request.payment',
                      name: 'Payment Request',
                      label: '付款申请',
                      deadlineMeaning: '应当到账的最后时刻。',
                    },
                    inputAttributes: [
                      {
                        confirmationAttribute: 'amount',
                        requestAttribute: 'requested_amount',
                      },
                    ],
                  },
                },
              ],
            },
          },
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
        );
      }
      return result;
    };

    const scenario = screen.getByLabelText('业务场景');
    fireEvent.keyDown(window, { key: '/' });
    expect(scenario).toHaveFocus();
    expect(
      scenario.closest('[data-region="editor-ai-composer"]'),
    ).not.toBeNull();
    fireEvent.change(scenario, { target: { value: example } });
    fireEvent.keyDown(scenario, { key: 'Enter' });
    expect(
      await screen.findByText('请复核询价、报价、签约、付款四步。'),
    ).toBeVisible();
    await waitFor(() => expect(scenario).toHaveValue(''));
    expect(api.agentMock.liveModel()?.document.entities).toEqual(
      baseline.entities,
    );
    fireEvent.change(scenario, { target: { value: confirmation } });
    fireEvent.keyDown(scenario, { key: 'Enter' });
    const trace = await screen.findByRole('button', {
      name: /^付款凭证（/,
    });
    expect(screen.queryByRole('button', { name: /推演异常/ })).toBeNull();
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.calls.persistence).toHaveLength(1);
    const globalConversation = await screen.findByRole('region', {
      name: '画布 AI 对话',
    });
    expect(
      screen.getByRole('textbox', { name: '业务场景' }),
    ).not.toHaveAttribute('readonly');
    expect(globalConversation).toHaveTextContent(example);
    expect(within(globalConversation).queryByRole('textbox')).toBeNull();
    fireEvent.click(
      within(globalConversation).getByRole('button', { name: '收起' }),
    );
    expect(api.calls.persistence).toHaveLength(1);
    expect(
      await within(screen.getByRole('region', { name: '业务故事' })).findByText(
        '自动推导流程（仅预览）',
      ),
    ).toBeVisible();
    for (const key of [
      'evidence.enquiry',
      'evidence.quotation',
      'evidence.sale',
      'evidence.payment',
    ]) {
      expect(
        container.querySelector(`[data-node-id="${idOf(key)}"]`),
      ).toBeInTheDocument();
    }

    fireEvent.click(trace);
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '拆分为履约对' }),
    );
    const sourcing = await screen.findByRole('region', {
      name: '画布 AI 对话',
    });
    expect(
      within(sourcing).getByRole('button', { name: '付款凭证' }),
    ).toBeVisible();
    expect(sourcing).toHaveTextContent(example);
    expect(
      await within(sourcing).findByText('谁向谁主张付款', {
        selector: 'strong',
      }),
    ).toBeVisible();
    const answer = async (text: string, buttonName = '发送建模请求') => {
      const form = within(screen.getByRole('form', { name: 'AI 指令' }));
      fireEvent.change(form.getByRole('textbox', { name: '业务场景' }), {
        target: { value: text },
      });
      const send = form.getByRole('button', { name: buttonName });
      await waitFor(() => expect(send).toBeEnabled());
      fireEvent.click(send);
    };
    await answer(confirmedPayment);

    const request = await screen.findByRole('button', {
      name: /^付款申请（/,
    });
    expect(request).toBeInTheDocument();
    // Free layout can place the pair in any direction; the causal edge must remain.
    const pair = document.relationships.find(
      ({ sourceRef, targetRef, kind }) =>
        kind === 'references' &&
        sourceRef === idOf('evidence.payment') &&
        targetRef === idOf('request.payment'),
    );
    expect(
      container.querySelector(`[data-edge-id="${pair?.id}"]`),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'AI 指令' })).toBeVisible();
    expect(sourcing).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^付款凭证（/ }));
    if (!screen.queryByRole('group', { name: '对象操作' }))
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    expect(screen.getByRole('group', { name: '对象操作' })).toHaveTextContent(
      '付款凭证',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { key: 'l', metaKey: true });
    expect(
      screen.getByRole('region', { name: '本轮模型修改' }),
    ).toHaveTextContent('从凭证形成履约对');
    await answer(scenarioFacts);
    await waitFor(() =>
      expect(api.calls.persistence.at(-1)?.document.stories).not.toHaveLength(
        0,
      ),
    );
    fireEvent.click(within(sourcing).getByRole('button', { name: '收起' }));
    await selectCanvasFlow(/买卖付款/);
    const stage = await screen.findByRole('region', { name: '业务故事' });
    const story = within(stage);
    const requestStep = await story.findByRole('button', {
      name: /请款.*付款申请/,
    });
    if (requestStep.getAttribute('aria-expanded') !== 'true')
      fireEvent.click(requestStep);
    const canvas = within(
      container.querySelector<HTMLElement>('[data-region="canvas-viewport"]')!,
    );
    const card = await story.findByRole('article', { name: '业务单据' });
    expect(card).toBeVisible();
    expect(card.querySelectorAll('dl [data-story-field]')).toHaveLength(1);
    expect(
      within(card).getByRole('time').closest('header'),
    ).toBeInTheDocument();
    expect(within(card).getByText('2026年4月1日 10:00 UTC')).toBeVisible();
    expect(within(card).getByText('2026年4月1日 12:00 UTC')).toBeVisible();
    expect(within(card).queryByText('查看核算依据')).toBeNull();
    fireEvent.click(
      story.getByRole('button', {
        name: '如果违约或超时',
        expanded: false,
      }),
    );
    fireEvent.click(await story.findByRole('button', { name: /^到期仍未/ }));
    expect(
      await story.findByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('本流程后续步骤不受影响');
    expect(api.calls.prompt).toHaveLength(5);
    const persistedBefore = api.calls.persistence.length;
    const beforeBreach = document;
    fireEvent.click(
      story.getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    const dock = screen.getByRole('region', { name: '画布 AI 对话' });
    expect(dock).toHaveTextContent(example);
    expect(dock).toHaveTextContent(confirmedPayment);
    await answer(exceptionStory, '发送推演请求');
    await waitFor(() =>
      expect(api.calls.persistence).toHaveLength(persistedBefore + 1),
    );
    await canvas.findByRole('button', { name: '分支 · 退款请求' });
    const after = api.agentMock.liveModel()!.document;
    const refund = after.entities.find(({ label }) => label === '退款请求')!;
    expect(refund).toMatchObject({
      name: 'Refund Request',
      responsibleRoleRef: idOf('role.seller'),
      fulfillmentAction: '退回货款',
      attributes: expect.arrayContaining([
        expect.objectContaining({
          timeRole: 'deadline',
          meaning: '两天内退回货款',
        }),
      ]),
    });
    expect(after.entities).toContainEqual(
      expect.objectContaining({
        name: 'Refund Confirmation',
        label: '退款确认',
      }),
    );
    expect(after.relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'breach_compensation',
        sourceRef: refund.id,
        targetRef: idOf('request.payment'),
        notes: '逾期未到账',
      }),
    );
    expect(after.rules.filter(({ kind }) => kind === 'breach')).toEqual(
      beforeBreach.rules.filter(({ kind }) => kind === 'breach'),
    );
    expect(after.stories).toEqual([
      ...beforeBreach.stories,
      expect.objectContaining({
        kind: 'breach_branch',
        forkedFrom: expect.objectContaining({
          storyId: flowId,
          stepId: 'request',
          asOf: breachAsOf,
        }),
        steps: [
          expect.objectContaining({
            asOf: breachAsOf,
            values: { expired_at: refundDeadline },
          }),
        ],
      }),
    ]);
    expect(
      canvas.getByRole('button', { name: '分支 · 退款请求' }),
    ).toBeEnabled();
    fireEvent.click(
      await story.findByRole('button', { name: '查看分支「退款请求」' }),
    );
    await waitFor(() =>
      expect(
        story.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('退款请求'),
    );
    fireEvent.click(
      story.getByRole('button', { name: '流程上下文与走查历史' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '返回《买卖付款》' }),
    );
    await waitFor(() =>
      expect(
        story.getByRole('article', { name: '业务单据' }),
      ).toHaveTextContent('付款申请'),
    );
    expect(api.calls.prompt).toHaveLength(6);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    await waitFor(() =>
      expect(api.calls.persistence.at(-1)?.document).toEqual(beforeBreach),
    );
    expect(
      await story.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('付款申请');
    expect(
      story.queryByRole('button', { name: '查看分支「退款请求」' }),
    ).toBeNull();
    expect(dock).toHaveTextContent(exceptionStory);
  });
});
