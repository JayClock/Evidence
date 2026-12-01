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
  projectStoryFacts,
  extractExceptionStory,
} from '@evidence-poc/evidence-agent';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import {
  applyModelPatches,
  executeOperator,
  type OperatorCommand,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import type { JsonPatchOperation } from '@evidence-poc/evidence-schema';
import { EditorScreen } from './EditorScreen';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import {
  readyCanvas,
  readyProject,
  startCanvasSimulation,
} from '../../../tests/editorScreenFixture';

describe('Editor modeling and patch review', () => {
  it('keeps a populated canvas quiet until the global AI shortcut is used', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    expect(screen.queryByLabelText('业务场景')).toBeNull();
    expect(screen.queryByRole('region', { name: '选区意图' })).toBeNull();
    expect(screen.queryByRole('button', { name: '铺设凭证' })).toBeNull();
    fireEvent.keyDown(window, { key: 'k', metaKey: true, shiftKey: true });
    expect(await screen.findByLabelText('业务场景')).toHaveValue('');
    expect(screen.getByRole('form', { name: '画布 AI 命令' })).toBeVisible();
    expect(api.calls.prompt).toEqual([]);
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('opens storming from the ledger with Cmd+Shift+K and restores canvas focus on Escape', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '总台账' }));
    expect(screen.getByLabelText('业务总台账')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'k', metaKey: true, shiftKey: true });
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    const input = screen.getByLabelText('业务场景');
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('业务场景')).toBeNull();
    expect(
      container.querySelector('[data-region="canvas-stage"]'),
    ).toHaveFocus();
    expect(api.calls.prompt).toEqual([]);
  });

  it('keeps a failed global draft and leaves the inspected selection untouched', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const contract = container.querySelector<HTMLElement>(
      '[data-node-id="evidence.contract"]',
    )!;
    fireEvent.click(contract);
    contract.focus();
    api.agent.prompt = async (input) => {
      api.calls.prompt.push(input);
      return { success: false, error: '模型暂时不可用' };
    };
    fireEvent.keyDown(contract, { key: 'k', ctrlKey: true });
    fireEvent.click(
      await screen.findByRole('option', { name: /画布 AI 命令/ }),
    );
    const input = screen.getByLabelText('业务场景');
    const inspector = screen.getByRole('region', { name: '对象详情' });
    expect(within(inspector).getByText('采购协议')).toBeVisible();
    expect(inspector).not.toHaveTextContent('Procurement Contract');
    fireEvent.change(input, { target: { value: '追补一份交接记录' } });
    fireEvent.click(screen.getByRole('button', { name: '提交画布指令' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '模型暂时不可用',
    );
    expect(input).toHaveValue('追补一份交接记录');
    expect(api.calls.prompt[0]?.focus).toEqual({ kind: 'canvas' });
    expect(api.calls.prompt[0]?.text).toBe('追补一份交接记录');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(contract).toHaveFocus();
    expect(contract).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens a clarification question beside the exact evidence card', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    const trace = screen.getByRole('button', {
      name: '问 AI… 交付请求',
    });
    fireEvent.click(screen.getByRole('button', { name: '澄清权责与时限' }));
    const dialog = await screen.findByRole('dialog', {
      name: /^选区问询：交付请求/,
    });
    expect(trace).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByLabelText('访谈内容')).toHaveFocus();
    await waitFor(() =>
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: {
            kind: 'entities',
            nodeIds: ['evidence.request'],
            inquiry: 'trace',
          },
          text: expect.stringContaining('谁向谁主张什么'),
        }),
      ]),
    );
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('uses the same selection capsule for / and the AI shortcut and closes it on selection change', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const request = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(request);
    fireEvent.keyDown(request, { key: '/' });
    const dialog = await screen.findByRole('dialog', {
      name: '选区问询：交付请求',
    });
    const input = within(dialog).getByRole('textbox', { name: '访谈内容' });
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'K', metaKey: true, shiftKey: true });
    expect(screen.getByRole('dialog', { name: '选区问询：交付请求' })).toBe(
      dialog,
    );
    expect(screen.queryByRole('form', { name: '画布 AI 命令' })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    expect(dialog).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '问 AI… 交付确认' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(api.calls.prompt).toHaveLength(0);
  });

  it('leaves story playback in place until the AI shortcut returns to the static canvas', async () => {
    const api = readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await startCanvasSimulation();
    expect(
      await screen.findByRole('region', { name: '业务故事' }),
    ).toBeVisible();
    fireEvent.keyDown(window, { key: 'K', metaKey: true, shiftKey: true });
    expect(screen.queryByRole('region', { name: '业务故事' })).toBeNull();
    expect(screen.getByRole('form', { name: '画布 AI 命令' })).toBeVisible();
    expect(api.calls.prompt).toHaveLength(0);
  });

  it('opens the affected playback step from a breach finding and keeps ordinary clarification read-only', async () => {
    const document = createDesktopStoryFixture();
    const request = document.entities.find(
      ({ id }) => id === 'evidence.request',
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
        await screen.findByRole('dialog', { name: '8X Flow 模型体检' }),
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
      await story.findByRole('heading', { name: '异常推演' }),
    ).toBeVisible();
    expect(
      story.getByRole('tab', { name: '推演与分支', selected: true }),
    ).toBeVisible();
    expect(
      screen.getByRole('region', { name: '当前步叙事' }),
    ).toHaveTextContent('交付请求');
    expect(story.getByText(/可直接描述异常后的处置故事/)).toBeVisible();
    expect(api.calls.prompt).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '退出业务流高亮' }));
    drawer = await radar();
    fireEvent.click(
      drawer.getByRole('button', { name: /引导澄清.*交付请求.*责任角色/ }),
    );
    await screen.findByRole('dialog', { name: /选区问询：交付请求/ });
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: {
          kind: 'entities',
          nodeIds: ['evidence.request'],
          inquiry: 'trace',
          readOnly: true,
        },
        text: expect.stringContaining('vacant_responsibility:evidence.request'),
      }),
    );
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('reverts an already committed inquiry patch in place without closing the dialog', async () => {
    const api = readyProject();
    const submit = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = submit(input);
      if (input.text === '请补记复核通知') {
        api.agentMock.commitPatch(
          {
            operator: 'apply_model_patch',
            rationale: '补记复核通知',
            patches: [
              {
                op: 'add',
                path: '/entities/-',
                value: {
                  type: 'entity',
                  category: 'evidence',
                  kind: 'other_evidence',
                  id: 'evidence.notice',
                  name: 'Review Notice',
                  label: '复核通知',
                },
              },
            ],
          },
          input.focus?.kind === 'entities' ? input.focus.nodeIds[0] : undefined,
        );
      }
      return result;
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认（履约确认）' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '问 AI… 交付确认' }));
    const dialog = await screen.findByRole('dialog', {
      name: /^选区问询：交付确认/,
    });
    const input = within(dialog).getByLabelText('访谈内容');
    fireEvent.change(input, { target: { value: '请补记复核通知' } });
    const send = within(dialog).getByRole('button', { name: '发送' });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    const revert = await screen.findByRole('button', {
      name: '撤销修改',
    });
    await waitFor(() => expect(revert).toBeEnabled());
    expect(
      screen.getByRole('button', { name: /^复核通知（/ }),
    ).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    expect(revert.closest('[data-region="patch-review-bar"]')).not.toBeNull();
    fireEvent.keyDown(revert, { key: 'Backspace', metaKey: true });
    expect(dialog).toBeInTheDocument();
    expect(screen.queryByLabelText('AI 修改复核')).toBeNull();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^复核通知（/ })).toBeNull(),
    );
    expect(api.calls.persistence).toHaveLength(0);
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
      edit: OperatorCommand | readonly JsonPatchOperation[],
      focusNodeId?: string,
    ) => {
      const request =
        'operator' in edit
          ? {
              operator: edit.operator,
              rationale,
              patches: [
                { op: 'test' as const, path: '', value: document },
                ...executeOperator(document, edit, { source: 'agent' }).patches,
              ],
            }
          : {
              operator: 'apply_model_patch' as const,
              rationale,
              patches: edit,
            };
      act(() => api.agentMock.commitPatch(request, focusNodeId));
      document = applyModelPatches(document, request.patches);
    };
    const example =
      '买家发出询价，摊主报价 20 元，双方订立口头合同，买家完成付款。';
    const confirmedPayment =
      '卖方向买方发起付款主张，到账回执确认完成。截止时刻前须到账，确认金额沿用请求上的金额，请补齐这项履约。';
    const scenarioFacts =
      '请为口头买卖合同记录示例。卖方 09:00 签约，10:00 发起付款请求，12:00 截止，逾期仍未收到付款凭证即视为违约。';
    const flowId = 'sale-payment';
    const asOf = '2026-04-01T10:00:00Z';
    const deadline = '2026-04-01T12:00:00Z';
    api.story.load = vi.fn(async ({ document: model, preferredFlowId }) => {
      const flows = resolveStoryTraces(model!);
      const flow =
        flows.find((flow) => flow.flowId === preferredFlowId) ?? flows[0]!;
      return {
        flows,
        snapshotId: crypto.randomUUID(),
        selected: { flow, projection: projectStoryFacts(flow, model) },
      };
    });
    const exceptionStory =
      '逾期未到账时，卖方提出退款请求，买方两天内退回货款，以退款确认收尾。';
    api.story.extractExceptionStory = vi.fn(async (input) =>
      extractExceptionStory(
        {
          model: input.document!,
          flow: resolveStoryTraces(input.document!)[0]!,
          currentStep: input.currentStep,
          triggerSummary: input.triggerSummary,
          triggerKind: input.triggerKind,
          expectedItems: input.expectedItems,
          targetedRuleId: input.targetedRuleId,
          exceptionStory: input.exceptionStory,
        },
        {
          agent: {
            generate: async ({ userPrompt }) => {
              expect(JSON.parse(userPrompt)).toMatchObject({
                exceptionStory,
                triggerKind: 'missing_confirmation',
                targetedRuleId: 'rule.payment-late',
              });
              return {
                kind: 'compensation_pair',
                condition: '逾期未到账',
                storySummary: '卖方提出退款请求，买方退回货款并出具退款确认。',
                request: {
                  name: 'Refund Request',
                  label: '退款申请书',
                  responsibleRoleRef: 'role.seller',
                  deadlineMeaning: '两天内退回货款',
                  fulfillmentAction: '退回货款',
                },
                confirmation: {
                  name: 'Refund Confirmation',
                  label: '退款确认',
                },
              };
            },
          },
        },
      ),
    );
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      const result = prompt(input);
      if (input.focus?.kind === 'canvas') {
        expect(input.text).toContain('batch_add_evidence_stubs');
        expect(input.text).toContain('不记录资料出处和摘录');
        expect(input.text).toContain(example);
        apply('头脑风暴', {
          operator: 'batch_add_evidence_stubs',
          input: {
            evidences: [
              {
                id: 'evidence.enquiry',
                name: 'Inquiry',
                label: '询价',
                stage: 'rfp',
              },
              {
                id: 'evidence.quotation',
                name: 'Quotation',
                label: '报价',
                stage: 'proposal',
              },
              {
                id: 'evidence.sale',
                name: 'Oral Agreement',
                label: '口头合同',
                stage: 'contract',
              },
              {
                id: 'evidence.payment',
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
        const authored = structuredClone(document);
        authored.entities.push(
          {
            type: 'entity',
            category: 'context',
            kind: 'contract',
            id: 'context.sale',
            name: 'Oral Sales Agreement',
            label: '口头买卖合同',
            rootRefs: ['evidence.sale'],
          },
          {
            type: 'entity',
            category: 'role',
            kind: 'party',
            id: 'role.seller',
            name: 'Seller',
            label: '卖方',
            contextRef: 'context.sale',
          },
        );
        authored.manifest.entryContextRefs = ['context.sale'];
        const sale = authored.entities.find(
          ({ id }) => id === 'evidence.sale',
        )!;
        if (sale.category === 'evidence') sale.contextRef = 'context.sale';
        const assigned = structuredClone(
          executeOperator(
            authored,
            {
              operator: 'assign_fulfillment_context',
              input: {
                requestRef: 'request.payment',
                contextRef: 'context.sale',
              },
            },
            { source: 'agent' },
          ).document,
        );
        assigned.rules.push({
          type: 'rule',
          kind: 'breach',
          contextRef: 'context.sale',
          id: 'rule.payment-late',
          label: '逾期未到账',
          description: '截止后仍未收到付款凭证。',
          resultType: 'bool',
          bindings: {
            now: { type: 'timestamp' },
            request: { ref: 'request.payment' },
            confirmations: {
              ref: 'evidence.payment',
              cardinality: 'many',
            },
          },
          expression: 'now > request.expired_at && size(confirmations) == 0',
        });
        const story = executeOperator(
          assigned,
          {
            operator: 'create_story',
            input: {
              story: {
                type: 'story',
                id: flowId,
                title: '买卖付款',
                kind: 'primary',
                steps: [
                  {
                    id: 'sign',
                    sequence: 1,
                    actorRef: 'role.seller',
                    activity: '签署',
                    workObjectRef: sale.id,
                    asOf: '2026-04-01T09:00:00Z',
                    values: {},
                    basedOn: [],
                  },
                  {
                    id: 'request',
                    sequence: 2,
                    actorRef: 'role.seller',
                    activity: '请款',
                    workObjectRef: 'request.payment',
                    asOf,
                    values: { started_at: asOf, expired_at: deadline },
                    basedOn: ['sign'],
                  },
                ],
              },
            },
          },
          { source: 'agent' },
        ).document;
        apply(
          '记录已确认的付款示例',
          [{ op: 'replace', path: '', value: story }],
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
              evidenceRef: 'evidence.payment',
              request: {
                mode: 'create',
                id: 'request.payment',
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

    const inspector = screen.getByRole('region', { name: '对象详情' });
    const scenario = screen.getByLabelText('业务场景');
    expect(scenario.closest('[data-region="canvas-viewport"]')).not.toBeNull();
    expect(inspector).not.toContainElement(scenario);
    fireEvent.change(scenario, { target: { value: example } });
    fireEvent.keyDown(scenario, { key: 'Enter' });
    const trace = await screen.findByRole('button', {
      name: /^付款凭证（/,
    });
    expect(screen.queryByRole('button', { name: /推演异常/ })).toBeNull();
    expect(api.calls.prompt).toHaveLength(1);
    expect(api.calls.persistence).toHaveLength(0);
    const globalConversation = await screen.findByRole('region', {
      name: '画布 AI 对话',
    });
    expect(
      within(globalConversation).getByRole('button', { name: '发送' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '保留' }));
    fireEvent.click(
      within(globalConversation).getByRole('button', { name: '关闭' }),
    );
    expect(api.calls.persistence).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    expect(
      within(inspector).getByRole('region', { name: '核心要素台账' }),
    ).toHaveTextContent('依据待确认');
    const positionedX = (id: string) =>
      Number(
        (
          container.querySelector(`[data-id="${id}"]`) as HTMLElement
        ).style.transform.match(/translate\(([-.\d]+)px,/)?.[1],
      );
    for (const id of [
      'evidence.enquiry',
      'evidence.quotation',
      'evidence.sale',
      'evidence.payment',
    ]) {
      expect(
        container.querySelector(`[data-node-id="${id}"]`),
      ).toBeInTheDocument();
    }

    fireEvent.click(trace);
    fireEvent.click(screen.getByRole('button', { name: '拆分为履约对' }));
    const sourcing = await screen.findByRole('dialog', {
      name: '选区问询：付款凭证',
    });
    expect(
      await within(sourcing).findByText('谁向谁主张付款', {
        selector: 'strong',
      }),
    ).toBeVisible();
    const answer = async (dialog: HTMLElement, text: string) => {
      const panel = within(dialog);
      fireEvent.change(panel.getByLabelText('访谈内容'), {
        target: { value: text },
      });
      const send = panel.getByRole('button', { name: '发送' });
      await waitFor(() => expect(send).toBeEnabled());
      fireEvent.click(send);
    };
    await answer(sourcing, confirmedPayment);

    const request = await screen.findByRole('button', {
      name: /^付款申请（/,
    });
    expect(request).toBeInTheDocument();
    expect(positionedX('request.payment')).toBeLessThan(
      positionedX('evidence.payment'),
    );
    expect(screen.queryByRole('region', { name: '选区意图' })).toBeNull();
    expect(sourcing).toBeInTheDocument();
    expect(screen.getByText('权责履约 1')).toBeInTheDocument();
    expect(
      within(inspector).getByText('付款凭证', { selector: 'dd' }),
    ).toBeVisible();
    expect(within(inspector).getByText('发生时刻')).toBeVisible();
    expect(within(inspector).queryByLabelText('访谈内容')).toBeNull();
    expect(screen.getByLabelText('AI 修改复核')).toHaveTextContent(
      '关联履约请求与确认',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '保留' })).toBeEnabled(),
    );
    const reply = within(sourcing).getByLabelText('访谈内容');
    fireEvent.keyDown(reply, {
      key: 'Enter',
      metaKey: true,
      isComposing: true,
    });
    expect(screen.getByLabelText('AI 修改复核')).toBeInTheDocument();
    fireEvent.keyDown(reply, { key: 'Enter', metaKey: true });
    expect(screen.queryByLabelText('AI 修改复核')).toBeNull();
    await answer(sourcing, scenarioFacts);
    const keep = await screen.findByRole('button', { name: '保留' });
    await waitFor(() => expect(keep).toBeEnabled());
    fireEvent.click(keep);
    fireEvent.click(within(sourcing).getByRole('button', { name: '关闭' }));
    await startCanvasSimulation();
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await story.findByRole('region', { name: '本步注解' });
    const callout = () =>
      within(screen.getByRole('region', { name: '当前步叙事' }));
    expect(story.getByRole('region', { name: '本步注解' })).toHaveTextContent(
      '合同归属：口头买卖合同',
    );
    const card = story.getByRole('article', { name: '业务单据' });
    fireEvent.click(within(card).getByText('单据归档与字段依据'));
    expect(within(card).getAllByText(/请求形成事实/)[0]).toBeVisible();
    expect(card).toHaveTextContent('示例未提供');
    fireEvent.click(story.getByRole('button', { name: '推演此步' }));
    fireEvent.click(story.getByRole('button', { name: /^逾期未交/ }));
    expect(story.getByText('逾期未到账 · 触发违约')).toBeVisible();
    expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
    const persistedBefore = api.calls.persistence.length;
    fireEvent.change(
      story.getByRole('textbox', { name: '讲出接下来的异常故事' }),
      { target: { value: exceptionStory } },
    );
    fireEvent.click(story.getByRole('button', { name: '提取履约结构' }));
    const form = within(
      await story.findByRole('form', { name: '固化违约分支' }),
    );
    expect(form.getByLabelText('补救请求名称')).toHaveValue('退款申请书');
    expect(form.getByLabelText('补救确认名称')).toHaveValue('退款确认');
    expect(api.calls.persistence).toHaveLength(persistedBefore);
    fireEvent.change(form.getByLabelText('补救请求名称'), {
      target: { value: '退款请求' },
    });
    fireEvent.click(form.getByRole('button', { name: '确认并固化分支' }));
    const review = within(
      await screen.findByRole('region', { name: '违约分支复核' }),
    );
    expect(review.getByText('挂载违约补偿')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(persistedBefore);
    await callout().findByRole('button', { name: '分支 · 退款请求' });
    const after = vi.mocked(api.story.load).mock.lastCall![0].document!;
    const refund = after.entities.find(({ label }) => label === '退款请求')!;
    expect(refund).toMatchObject({
      name: 'Refund Request',
      responsibleRoleRef: 'role.seller',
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
        targetRef: 'request.payment',
        notes: '逾期未到账',
      }),
    );
    expect(after.rules).toEqual(document.rules);
    expect(after.stories).toEqual([
      ...document.stories,
      expect.objectContaining({
        kind: 'breach_branch',
        forkedFrom: expect.objectContaining({
          storyId: flowId,
          stepId: 'request',
        }),
      }),
    ]);
    expect(await screen.findByText('第 2/2 步')).toBeVisible();
    expect(
      await callout().findByRole('button', { name: '分支 · 退款请求' }),
    ).toBeEnabled();
    expect(
      container.querySelector('[data-region="canvas-viewport"]'),
    ).toBeVisible();
    expect(
      story.queryByRole('button', { name: '在画布查看「退款请求」' }),
    ).toBeNull();
    fireEvent.mouseDown(story.getByRole('tab', { name: '故事剧本' }), {
      button: 0,
    });
    expect(screen.getByRole('region', { name: '违约分支复核' })).toBeVisible();
    fireEvent.click(review.getByRole('button', { name: '保留' }));
    expect(screen.queryByRole('region', { name: '违约分支复核' })).toBeNull();
    expect(
      await callout().findByRole('button', { name: '分支 · 退款请求' }),
    ).toHaveAttribute('title', '逾期未到账');
    fireEvent.mouseDown(story.getByRole('tab', { name: '推演与分支' }), {
      button: 0,
    });
    fireEvent.click(
      story.getByRole('button', { name: '在画布查看「退款请求」' }),
    );
    expect(
      screen.getByRole('tab', { name: '对象详情', selected: true }),
    ).toBeVisible();
    expect(
      container.querySelector(`[data-node-id="${refund.id}"]`),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.prompt).toHaveLength(4);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    await waitFor(() =>
      expect(api.calls.persistence.at(-1)?.document).toEqual(document),
    );
    expect(await screen.findByText('第 2/2 步')).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '推演与分支' }), {
      button: 0,
    });
    expect(
      screen.queryByRole('button', { name: '在画布查看「退款请求」' }),
    ).toBeNull();
  });
});
