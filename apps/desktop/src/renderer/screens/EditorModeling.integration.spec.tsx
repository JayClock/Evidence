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
import type { OperatorCommand } from '@evidence/model-session';
import { projectModelStories, resolveStoryTraces } from '@evidence/model-core';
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
  readyCanvas,
  readyProject,
  startCanvasSimulation,
} from '../../../tests/editorScreenFixture';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import { livePreviewOf } from '@evidence/desktop-services';
import type { AgentSessionState } from '@evidence/desktop-contracts/agentIpc';

const exampleCli = {
  id: 'example-acp',
  name: 'Example CLI',
  kind: 'external',
  source: 'registry',
  installStatus: 'runnable',
  canInstall: false,
  canUninstall: false,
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
  it('starts a blank canvas from a business flow description or imported material', async () => {
    const api = readyProject(createEmptyDomainModel());
    render(<EditorScreen rootPath="/models/procurement" />);
    const suggestions = within(
      await screen.findByRole('group', { name: 'AI 意图' }),
    );
    const flow = suggestions.getByRole('button', { name: '描述业务流程起草' });
    expect(suggestions.getAllByRole('button')[0]).toBe(flow);
    expect(
      suggestions.getByRole('button', { name: '导入业务文档自动成图与故事' }),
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

  it('regenerates a suggestion with its original focus and keeps the current draft across ledger visits', async () => {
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
    fireEvent.change(input, { target: { value: '留待下轮的问题' } });
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '澄清权责与时限' }));
    await screen.findByRole('button', { name: '重新生成' });
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    fireEvent.keyDown(window, { key: 'k', metaKey: true, shiftKey: true });
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      '留待下轮的问题',
    );
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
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
    expect(await screen.findAllByText('已核对')).toHaveLength(2);
  });

  it.each(['keep', 'revert'] as const)(
    'starts the imported modeling turn once and can %s its first batch of stubs',
    async (decision) => {
      const document = createEmptyDomainModel();
      const source =
        '双方签署云服务采购协议。甲方提交银行转账凭证；乙方确认到账后开通服务并出具开通确认函。';
      const patch = commandPatch(document, {
        operator: 'batch_add_evidence_stubs',
        input: {
          evidences: [
            {
              key: 'contract.cloud-service',
              name: 'Cloud Service Agreement',
              label: '云服务采购协议',
              stage: 'contract',
            },
            {
              key: 'evidence.bank-transfer',
              name: 'Bank Transfer Voucher',
              label: '银行转账凭证',
              stage: 'fulfillment',
            },
            {
              key: 'evidence.activation',
              name: 'Activation Confirmation',
              label: '开通确认函',
              stage: 'fulfillment',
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
      const draft = '已铺设三张凭证。以什么记录认定到账？';
      const submit = api.agent.prompt;
      api.agent.prompt = async (input) => {
        const response = await submit(input);
        api.agentMock.commitPatch(patch);
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: draft }],
          done: true,
        });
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
      const review = await dock.findByRole('region', { name: 'AI 修改复核' });
      const keep = within(review).getByRole('button', { name: '保留修改' });
      await waitFor(() => expect(keep).toBeEnabled());
      expect(api.calls.persistence).toHaveLength(0);
      fireEvent.keyDown(keep, {
        key: decision === 'keep' ? 'Enter' : 'Backspace',
        ctrlKey: true,
      });
      await waitFor(() => expect(review).not.toBeInTheDocument());
      const saved = api.calls.persistence.at(-1)?.document;
      if (decision === 'keep') {
        expect(saved?.entities.map(({ label }) => label)).toEqual(
          expect.arrayContaining([
            '云服务采购协议',
            '银行转账凭证',
            '开通确认函',
          ]),
        );
        expect(saved?.stories).toEqual([]);
      } else {
        expect(api.calls.persistence).toHaveLength(0);
        expect(
          screen.queryByRole('button', { name: /开通确认函/ }),
        ).not.toBeInTheDocument();
      }
      expect(api.calls.prompt).toHaveLength(1);
    },
  );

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
            screen.getByRole('form', { name: '画布意图' }),
          ).findByRole('alert'),
        ).toHaveTextContent('模型服务请求失败。');
      expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
        source,
      );
      expect(api.calls.prompt).toHaveLength(configured ? 1 : 0);
      expect(api.calls.persistence).toHaveLength(0);
    },
  );

  it('projects a generated acceptance story in delivery after the canvas review', async () => {
    const document = createProcurementModel();
    const api = readyProject(document);
    const storyTitle = '端到端付款验收';
    const steps = createPaymentStory().steps.map((step) => ({
      ...step,
      narration: `在本次付款场景中，经办方按流程${step.activity}单据。`,
    }));
    const patch = commandPatch(document, {
      operator: 'create_story',
      input: {
        story: {
          type: 'story',
          kind: 'primary',
          id: 'end-to-end-payment',
          title: storyTitle,
          primaryContextRef: createPaymentStory().primaryContextRef,
          steps,
        },
      },
    });
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input),
      }),
    );
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const response = await submit(input);
      api.agentMock.commitPatch(patch);
      return response;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const openDelivery = () =>
      fireEvent.click(screen.getByRole('button', { name: '打开交付中心' }));
    openDelivery();
    fireEvent.click(screen.getByRole('button', { name: 'AI 生成验收场景' }));
    expect(screen.queryByRole('dialog', { name: '交付中枢' })).toBeNull();
    const canvas = within(
      await screen.findByRole('region', { name: '画布 AI 对话' }),
    );
    const review = await canvas.findByRole('region', { name: 'AI 修改复核' });
    const keep = within(review).getByRole('button', { name: '保留修改' });
    expect(api.calls.prompt[0]).toMatchObject({
      focus: { kind: 'canvas' },
      text: expect.stringContaining('create_story'),
    });
    expect(api.calls.persistence).toHaveLength(0);
    await waitFor(() => expect(keep).toBeEnabled());
    fireEvent.click(keep);
    expect(api.calls.persistence.at(-1)?.document.stories).toContainEqual(
      expect.objectContaining({
        id: 'end-to-end-payment',
        title: storyTitle,
        steps,
      }),
    );
    openDelivery();
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中枢' }),
    );
    const storyId = api.calls.persistence
      .at(-1)!
      .document.stories.find((story) => story.title === storyTitle)!.id;
    fireEvent.click(
      await delivery.findByRole('button', {
        name: `${storyId}#${steps[0]!.id}`,
      }),
    );
    expect(
      delivery.getByRole('list', { name: `${storyTitle}的 API 步骤` }),
    ).toBeVisible();
  });

  it('keeps the accepted field when the separate story sync turn is reverted', async () => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories.push(story);
    const sign = story.steps[0];
    const index = model.entities.findIndex(
      (entity) => entity.id === sign.workObjectRef,
    );
    const field = {
      name: 'currency',
      label: '币种',
      meaning: '结算币种',
      valueType: 'string' as const,
      required: true,
    };
    const edit = '给采购合同新增必填字段 currency';
    const api = readyProject(model);
    const execute = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const response = await execute(input);
      if (input.text === edit) {
        api.agentMock.commitPatch(
          commandPatch(
            model,
            {
              operator: 'add_attribute',
              input: { entityId: sign.workObjectRef, attribute: field },
            },
            edit,
          ),
        );
      } else {
        const accepted = api.calls.persistence.at(-1)!.document;
        expect(accepted.entities[index].attributes).toContainEqual(field);
        expect(accepted.stories).toEqual([story]);
        api.agentMock.commitPatch(
          commandPatch(accepted, {
            operator: 'upsert_story_step',
            input: {
              storyId: story.id,
              step: {
                ...sign,
                values: { ...sign.values, currency: 'CNY' },
                narration: '双方约定使用人民币结算。',
              },
            },
          }),
        );
      }
      return response;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByRole('textbox', { name: '业务场景' });
    fireEvent.change(input, { target: { value: edit } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(
      await screen.findByRole('button', { name: '保留并同步故事' }),
    );
    const secondReview = await screen.findByText('更新故事步骤', {
      selector: 'p',
    });
    expect(api.calls.prompt).toHaveLength(2);
    const [first, second] = api.calls.prompt;
    expect(second.turnId).not.toBe(first.turnId);
    expect(second.focus).toEqual({ kind: 'canvas' });
    for (const token of [story.id, sign.id, 'currency', 'narration'])
      expect(second.text).toContain(token);
    const revert = within(secondReview.closest('section')!).getByRole(
      'button',
      { name: '撤销修改' },
    );
    await waitFor(() => expect(revert).toBeEnabled());
    fireEvent.keyDown(revert, { key: 'Backspace', metaKey: true });
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'AI 修改复核' })).toBeNull(),
    );
    const current = api.agentMock.liveModel()!.document;
    expect(current.entities[index].attributes).toContainEqual(field);
    expect(current.stories).toEqual([story]);
  });

  it('stages multiple writes for one review after the turn settles', async () => {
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
    const review = await screen.findByRole('region', { name: 'AI 修改复核' });
    const keep = within(review).getByRole('button', { name: '保留修改' });
    expect(keep).toBeDisabled();
    expect(
      within(review).getByRole('button', { name: '撤销修改' }),
    ).toBeDisabled();
    fireEvent.keyDown(keep, { key: 'Enter', ctrlKey: true });
    expect(api.calls.persistence).toHaveLength(0);

    finish();
    expect(await screen.findByText('已修改模型名称。')).toBeVisible();
    await waitFor(() => expect(keep).toBeEnabled());
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.keyDown(keep, { key: 'Enter', ctrlKey: true });
    expect(screen.queryByRole('region', { name: 'AI 修改复核' })).toBeNull();
    expect(api.calls.persistence).toHaveLength(1);
    expect(api.calls.persistence[0].document.manifest.name).toBe('最终名称');
  });

  it('submits directly from the populated canvas and streams a global reply above the same input', async () => {
    const api = readyProject();
    let finish!: () => void;
    api.agent.prompt = async (input) => {
      api.calls.prompt.push(input);
      api.agentMock.emitEvent({
        type: 'assistant-message',
        parts: [{ type: 'text', text: '正在核对付款期限' }],
        done: false,
      });
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { success: true };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByPlaceholderText(
      '描述业务变化或提问，AI 将辅助建模…',
    );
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
        focus: { kind: 'canvas' },
      }),
    ]);
    expect(within(panel).queryByRole('textbox')).toBeNull();
    expect(within(panel).getByRole('button', { name: '停止' })).toBeEnabled();
    expect(
      within(screen.getByRole('form', { name: '画布意图' })).getByRole(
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
    const model = await screen.findByRole('button', {
      name: '切换对话引擎 · deepseek-chat · 低思考',
    });
    expect(model).toHaveTextContent('deepseek-chat · 低思考');
    fireEvent.keyDown(model, { key: 'Enter' });
    expect(screen.getByRole('menuitem', { name: '配置模型…' })).toBeVisible();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Example CLI' }));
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
    expect(input).toHaveAttribute(
      'placeholder',
      '围绕「交付请求」提问或描述修改…',
    );
    expect(api.calls.persistence).toHaveLength(0);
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
    await within(screen.getByRole('form', { name: '画布意图' })).findByRole(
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

  it('stops a turn with the dock collapsed and keeps the draft available', async () => {
    const api = readyProject();
    let finish!: () => void;
    api.agent.prompt = async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { success: true };
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const input = screen.getByLabelText('业务场景');
    fireEvent.change(input, { target: { value: '核对付款期限' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('button', { name: '收起对话' }));
    const form = within(screen.getByRole('form', { name: '画布意图' }));
    fireEvent.click(form.getByRole('button', { name: '停止' }));
    expect(api.calls.abort).toEqual(['/models/procurement']);
    await act(async () => finish());
    expect(input).toHaveValue('核对付款期限');
    expect(form.getByRole('button', { name: '发送' })).toBeEnabled();
  });

  it('returns from the ledger and focuses the canvas input with Cmd+Shift+K', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    expect(screen.getByLabelText('业务总台账')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'k', metaKey: true, shiftKey: true });
    const input = screen.getByLabelText('业务场景');
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(
      container.querySelector('[data-region="canvas-stage"]'),
    ).toHaveFocus();
    expect(input).toBeVisible();
  });

  it('keeps a failed global draft for retry and blurs it before dismissing the conversation', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: '发送' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('form', { name: '画布意图' })).getByRole(
          'alert',
        ),
      ).toHaveTextContent('模型暂时不可用'),
    );
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).not.toHaveFocus();
    expect(input).toHaveValue('追补一份交接记录');
    expect(screen.getByRole('region', { name: '画布 AI 对话' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
  });

  it('sends the selected evidence directly and steps out of draft, conversation and selection with Escape', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const request = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(request);
    fireEvent.keyDown(request, { key: '/' });
    const input =
      screen.getByPlaceholderText('围绕「交付请求」提问或描述修改…');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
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
    expect(dock).toBeVisible();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(dock).not.toBeVisible();
    expect(request).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(request, { key: 'Escape' });
    expect(request).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('region', { name: '画布意图栏' })).toBeVisible();
  });

  it('preserves global and selected turns through focus changes and visits to other surfaces', async () => {
    const api = readyProject();
    const prompt = api.agent.prompt;
    api.agent.prompt = (input) => {
      api.agentMock.emitEvent({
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
      });
      return prompt(input);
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
      { kind: 'canvas' },
      {
        kind: 'entities',
        nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
        inquiry: 'trace',
      },
    ]);

    fireEvent.click(screen.getByRole('button', { name: '收起对话' }));
    expect(dock).not.toBeVisible();
    expect(request).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    fireEvent.keyDown(window, { key: 'K', metaKey: true, shiftKey: true });
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
    const reopened = screen.getByRole('region', { name: '画布 AI 对话' });
    expect(reopened).toHaveTextContent('核对业务全景');
    expect(reopened).toHaveTextContent('已核对业务全景');
    expect(reopened).toHaveTextContent('谁应交付？');
    expect(reopened).toHaveTextContent('供货方负责交付');

    fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
    const delivery = await screen.findByRole('dialog', {
      name: '交付中枢',
    });
    expect(reopened).not.toBeVisible();
    fireEvent.keyDown(delivery, { key: 'Escape' });
    await waitFor(() => expect(delivery).not.toBeInTheDocument());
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
    await startCanvasSimulation();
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
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const radar = async () => {
      fireEvent.click(screen.getByRole('button', { name: /^体检 \d+ 分/ }));
      return within(
        await screen.findByRole('dialog', { name: '履约建模法体检' }),
      );
    };
    let drawer = await radar();
    fireEvent.click(
      drawer.getByRole('button', { name: /在画布中推演.*交付请求.*异常处置/ }),
    );
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await story.findByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toHaveFocus();
    expect(story.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(story.getByRole('button', { name: /未收到履约确认/ })).toBeVisible();
    expect(api.calls.prompt).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '返回单据' }));
    drawer = await radar();
    fireEvent.click(
      drawer.getByRole('button', { name: /引导澄清.*交付请求.*责任角色/ }),
    );
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    expect(
      within(dock).getByRole('button', { name: '只读体检 · 交付请求' }),
    ).toBeVisible();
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
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('reopens the dock for a completed patch and can resume and revert its in-thread review', async () => {
    const api = readyProject();
    const submit = api.agent.prompt;
    let releaseTurn!: () => void;
    const beforePatch = new Promise<void>((resolve) => {
      releaseTurn = resolve;
    });
    api.agent.prompt = async (input) => {
      const result = submit(input);
      await beforePatch;
      if (input.text === '请补记复核通知') {
        api.agentMock.commitPatch(
          commandPatch(
            api.agentMock.liveModel()!.document,
            {
              operator: 'create_entities',
              input: {
                entities: [
                  {
                    type: 'entity',
                    category: 'evidence',
                    kind: 'other_evidence',
                    key: 'evidence.notice',
                    name: 'Review Notice',
                    label: '复核通知',
                  },
                ],
              },
            },
            '补记复核通知',
          ),
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
          input.turnId,
        );
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '已补记复核通知。' }],
          done: true,
        });
      }
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    const prompt = screen.getByLabelText('业务场景');
    fireEvent.change(prompt, { target: { value: '请补记复核通知' } });
    fireEvent.keyDown(prompt, { key: 'Enter' });
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    const close = within(dock).getByRole('button', { name: '收起' });
    fireEvent.click(close);
    expect(dock).not.toBeVisible();
    await act(async () => releaseTurn());

    const review = await within(dock).findByRole('region', {
      name: 'AI 修改复核',
    });
    expect(review.closest('[data-role="assistant"]')).toHaveTextContent(
      '已补记复核通知。',
    );
    expect(
      document.querySelector('[data-region="patch-review-bar"]'),
    ).toBeNull();
    expect(
      within(dock).getByRole('button', { name: '清空会话' }),
    ).toBeDisabled();
    expect(prompt).toBeVisible();
    expect(prompt).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /^复核通知（/ }),
    ).toBeInTheDocument();
    review.focus();
    fireEvent.keyDown(review, { key: 'Escape' });
    expect(dock).not.toBeVisible();
    const resume = screen.getByRole('button', {
      name: '有待复核的 AI 修改 · 展开对话',
    });
    expect(resume).toHaveFocus();
    expect(prompt).toBeVisible();
    fireEvent.click(resume);
    expect(
      within(dock).getByRole('region', { name: 'AI 修改复核' }),
    ).toBeVisible();
    const reopenedChip = within(dock).getByRole('button', { name: '交付确认' });
    reopenedChip.focus();
    fireEvent.keyDown(reopenedChip, { key: 'Escape', isComposing: true });
    expect(dock).toBeVisible();
    await within(dock).findByRole('button', { name: '定位变更' });
    fireEvent.keyDown(reopenedChip, { key: 'Backspace', metaKey: true });
    expect(dock).toBeInTheDocument();
    expect(screen.queryByLabelText('AI 修改复核')).toBeNull();
    expect(within(dock).queryByRole('button', { name: '定位变更' })).toBeNull();
    expect(prompt).not.toHaveAttribute('readonly');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^复核通知（/ })).toBeNull(),
    );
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
                operator: 'rename_entity',
                input: {
                  entityId,
                  label:
                    '已修订' +
                    model.entities.find(({ id }) => id === entityId)!.label,
                },
              }))
            : [
                {
                  operator: 'rename_relationship',
                  input: { relationshipId: edgeId, label: '交付复核关系' },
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
    const keep = async () => {
      const button = await screen.findByRole('button', { name: '保留修改' });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
    };
    const thread = await send('修订两个对象');
    await keep();
    await send('修订连线');
    await keep();
    await send('核对无误');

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
    let document = createDesktopFixture();
    document.manifest.entryContextRefs = [];
    document.entities = [];
    document.relationships = [];
    document.rules = [];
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
    expect(screen.getByText('权责履约 0')).toBeInTheDocument();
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
    api.story.load = vi.fn(async ({ document: model, preferredFlowId }) => ({
      snapshotId: crypto.randomUUID(),
      ...projectModelStories(model!, { preferredFlowId }),
    }));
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
          entityId: idOf('request.payment'),
          triggerKind: 'missing_confirmation',
          targetedRuleId: 'rule.payment-late',
        });
        apply(
          '记录已确认的退款处置',
          {
            operator: 'record_breach_outcome',
            input: {
              requestRef: input.focus.entityId,
              forkSource: {
                storyId: input.focus.storyId,
                stepId: input.focus.stepId,
                asOf: breachAsOf,
                values: { expired_at: refundDeadline },
              },
              condition: '逾期未到账',
              outcome: {
                kind: 'compensation_pair',
                request: {
                  name: 'Refund Request',
                  label: '退款请求',
                  responsibleRoleRef: idOf('role.seller'),
                  deadlineMeaning: '两天内退回货款',
                  fulfillmentAction: '退回货款',
                },
                confirmation: {
                  name: 'Refund Confirmation',
                  label: '退款确认',
                },
              },
            },
          },
          input.focus.entityId,
        );
      } else if (input.focus?.kind === 'canvas') {
        if (input.text === example) {
          api.agentMock.emitEvent({
            type: 'assistant-message',
            parts: [
              { type: 'text', text: '请复核询价、报价、签约、付款四步。' },
            ],
            done: true,
          });
          return result;
        }
        expect(input.text).toBe(confirmation);
        apply('头脑风暴', {
          operator: 'batch_add_evidence_stubs',
          input: {
            evidences: [
              {
                key: 'evidence.enquiry',
                name: 'Inquiry',
                label: '询价',
                stage: 'rfp',
              },
              {
                key: 'evidence.quotation',
                name: 'Quotation',
                label: '报价',
                stage: 'proposal',
              },
              {
                key: 'evidence.sale',
                name: 'Oral Agreement',
                label: '口头合同',
                stage: 'contract',
              },
              {
                key: 'evidence.payment',
                name: 'Payment Voucher',
                label: '付款凭证',
                stage: 'fulfillment',
                times: [
                  {
                    name: 'created_at',
                    label: '付款时间',
                    meaning: '到账时刻',
                    timeRole: 'occurrence',
                  },
                ],
                keyData: [
                  {
                    name: 'amount',
                    label: '实付金额',
                    meaning: '实际付款金额',
                    valueType: 'decimal',
                  },
                ],
              },
            ],
          },
        });
      } else if (input.text === scenarioFacts) {
        const saleRef = idOf('evidence.sale');
        apply('建立买卖合约', {
          operator: 'create_entities',
          input: {
            entities: [
              {
                type: 'entity',
                category: 'context',
                kind: 'contract',
                key: 'context.sale',
                name: 'Oral Sales Agreement',
                label: '口头买卖合同',
              },
            ],
          },
        });
        apply('建立卖方角色', {
          operator: 'create_entities',
          input: {
            entities: [
              {
                type: 'entity',
                category: 'role',
                kind: 'party',
                key: 'role.seller',
                name: 'Seller',
                label: '卖方',
                contextRef: idOf('context.sale'),
              },
            ],
          },
        });
        apply('登记入口上下文', {
          operator: 'update_model_manifest',
          input: { entryContextRefs: [idOf('context.sale')] },
        });
        apply('关联口头合同', {
          operator: 'update_entity',
          input: {
            entityId: saleRef,
            patch: { contextRef: idOf('context.sale') },
          },
        });
        apply('关联付款合同', {
          operator: 'assign_fulfillment_context',
          input: {
            requestRef: idOf('request.payment'),
            contextRef: idOf('context.sale'),
          },
        });
        apply('记录付款违约条件', {
          operator: 'create_rule',
          input: {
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
        });
        apply(
          '记录已确认的付款示例',
          {
            operator: 'create_story',
            input: {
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
                    values: { started_at: asOf, expired_at: deadline },
                    basedOn: ['sign'],
                  },
                ],
              },
            },
          },
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
        );
      } else if (
        input.focus?.kind === 'entities' &&
        input.focus.inquiry === 'trace' &&
        input.text !== confirmedPayment
      ) {
        expect(input.text).toContain('split_evidence_to_pair');
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text: '**谁向谁主张付款**？' }],
          done: true,
        });
      } else if (input.text === confirmedPayment) {
        apply(
          '已确认业务事实',
          {
            operator: 'split_evidence_to_pair',
            input: {
              evidenceRef: idOf('evidence.payment'),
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
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
        );
      }
      return result;
    };

    const emptyInspector = screen.getByRole('region', { name: '模型总览' });
    const scenario = screen.getByLabelText('业务场景');
    fireEvent.keyDown(window, { key: '/' });
    expect(scenario).toHaveFocus();
    expect(scenario.closest('[data-region="canvas-viewport"]')).not.toBeNull();
    expect(emptyInspector).not.toContainElement(scenario);
    fireEvent.change(scenario, { target: { value: example } });
    fireEvent.keyDown(scenario, { key: 'Enter' });
    expect(
      await screen.findByText('请复核询价、报价、签约、付款四步。'),
    ).toBeVisible();
    await waitFor(() => expect(scenario).toHaveValue(''));
    expect(api.agentMock.liveModel()?.document.entities).toEqual([]);
    fireEvent.change(scenario, { target: { value: confirmation } });
    fireEvent.keyDown(scenario, { key: 'Enter' });
    const trace = await screen.findByRole('button', {
      name: /^付款凭证（/,
    });
    expect(screen.queryByRole('button', { name: /推演异常/ })).toBeNull();
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.calls.persistence).toHaveLength(0);
    const globalConversation = await screen.findByRole('region', {
      name: '画布 AI 对话',
    });
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveAttribute(
      'readonly',
    );
    expect(globalConversation).toHaveTextContent(example);
    expect(within(globalConversation).queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '保留修改' }));
    fireEvent.click(
      within(globalConversation).getByRole('button', { name: '收起' }),
    );
    expect(api.calls.persistence).toHaveLength(1);
    expect(await screen.findByText('结构走查 · 只读投影')).toBeVisible();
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
    fireEvent.click(screen.getByRole('button', { name: '拆分为履约对' }));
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
    const answer = async (text: string) => {
      const form = within(screen.getByRole('form', { name: '画布意图' }));
      fireEvent.change(form.getByRole('textbox', { name: '业务场景' }), {
        target: { value: text },
      });
      const send = form.getByRole('button', { name: '发送' });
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
    expect(screen.getByRole('region', { name: '选区意图' })).toBeVisible();
    expect(sourcing).toBeInTheDocument();
    expect(screen.getByText('权责履约 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^付款凭证（/ }));
    if (!screen.queryByRole('region', { name: '付款凭证' }))
      fireEvent.mouseDown(screen.getByRole('tab', { name: '对象属性' }), {
        button: 0,
      });
    const inspector = screen.getByRole('region', { name: '付款凭证' });
    expect(
      within(inspector).getByRole('region', { name: '对象摘要' }),
    ).toBeVisible();
    fireEvent.click(
      within(inspector).getByRole('button', { name: 'confirmed_at 字段详情' }),
    );
    expect(within(inspector).getByText(/发生时刻/)).toBeVisible();
    expect(
      within(inspector).queryByRole('textbox', { name: '业务场景' }),
    ).toBeNull();
    expect(screen.getByLabelText('AI 修改复核')).toHaveTextContent(
      '关联履约请求与确认',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '保留修改' })).toBeEnabled(),
    );
    const reply = within(sourcing).getAllByRole('button', {
      name: '付款凭证',
    })[0];
    reply.focus();
    fireEvent.keyDown(reply, {
      key: 'Enter',
      metaKey: true,
      isComposing: true,
    });
    expect(screen.getByLabelText('AI 修改复核')).toBeInTheDocument();
    fireEvent.keyDown(reply, { key: 'Enter', metaKey: true });
    expect(screen.queryByLabelText('AI 修改复核')).toBeNull();
    await answer(scenarioFacts);
    const keep = await screen.findByRole('button', { name: '保留修改' });
    await waitFor(() => expect(keep).toBeEnabled());
    fireEvent.click(keep);
    fireEvent.click(within(sourcing).getByRole('button', { name: '收起' }));
    await startCanvasSimulation();
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    const canvas = within(
      container.querySelector<HTMLElement>('[data-region="canvas-viewport"]')!,
    );
    const card = await story.findByRole('article', { name: '业务单据' });
    expect(card).toBeVisible();
    expect(within(card).getAllByRole('definition')).toHaveLength(2);
    expect(within(card).getByText('2026年4月1日 10:00 UTC')).toBeVisible();
    expect(within(card).getByText('2026年4月1日 12:00 UTC')).toBeVisible();
    expect(card.querySelector('details')).toBeNull();
    fireEvent.click(story.getByRole('button', { name: /^到期仍未/ }));
    expect(
      story.getByRole('region', { name: '后续故事中断' }),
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
    await answer(exceptionStory);
    const review = within(
      await screen.findByRole('region', { name: 'AI 修改复核' }),
    );
    expect(review.getByText('挂载违约补偿')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(persistedBefore);
    await canvas.findByRole('button', { name: '分支 · 退款请求' });
    const after = vi.mocked(api.story.load).mock.lastCall![0].document!;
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
    expect(after.rules).toEqual(beforeBreach.rules);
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
            values: { started_at: breachAsOf, expired_at: refundDeadline },
          }),
        ],
      }),
    ]);
    expect(await screen.findByText('第 2 / 2 步')).toBeVisible();
    expect(
      canvas.getByRole('button', { name: '分支 · 退款请求' }),
    ).toBeEnabled();
    expect(
      container.querySelector('[data-region="canvas-viewport"]'),
    ).toBeVisible();
    expect(
      story.queryByRole('button', { name: '放映「退款请求」' }),
    ).toBeNull();
    expect(screen.getByRole('region', { name: 'AI 修改复核' })).toBeVisible();
    fireEvent.click(review.getByRole('button', { name: '保留修改' }));
    expect(screen.queryByRole('region', { name: 'AI 修改复核' })).toBeNull();
    expect(
      await canvas.findByRole('button', { name: '分支 · 退款请求' }),
    ).toHaveAttribute('title', '逾期未到账');
    const branch = await story.findByRole('button', {
      name: '放映「退款请求」',
    });
    fireEvent.click(branch);
    expect(
      await story.findByRole('heading', { name: '退款请求' }),
    ).toBeVisible();
    fireEvent.click(
      await screen.findByRole('button', { name: '返回《买卖付款》' }),
    );
    expect(
      await story.findByRole('article', { name: '业务单据' }),
    ).toHaveTextContent('付款申请');
    expect(api.calls.prompt).toHaveLength(6);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    await waitFor(() =>
      expect(api.calls.persistence.at(-1)?.document).toEqual(beforeBreach),
    );
    expect(await screen.findByText('第 2 / 2 步')).toBeVisible();
    expect(
      story.queryByRole('button', { name: '放映「退款请求」' }),
    ).toBeNull();
    expect(dock).toHaveTextContent(exceptionStory);
  }, 15_000);
});
