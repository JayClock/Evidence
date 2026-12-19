import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { assert, expect, it, vi } from 'vitest';
import {
  ReviewProposalSchema,
  type AgentPromptInput,
  type ReviewProposal,
} from '@evidence/desktop-contracts/agentIpc';
import { EditorScreen } from './EditorScreen';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import { aiConfigStatus } from '@evidence/desktop-testing/desktopApi';
import { readyProject } from '../../../tests/editorScreenFixture';
import { loadStorySnapshot } from '@evidence/runtime';
import {
  commodityRfpRoot,
  directOrderId,
  loadStoryLensScenario,
  paymentDecisionId,
  paymentDisputeId,
} from '../../../tests/fixtures/storyLensCutover';

const rootPath = '/models/procurement';
const payment = '付款申请多久有效？';
const delivery = '交付申请多久有效？';
const twoDays = '希望采购方在两天内付款';
const currentChoice = '自发出起 24 小时';
const proposedChoice = '自付款申请发出起连续 48 小时';
const bill = { storyId: directOrderId, stepId: 'bill' };
const previewId = '11111111-1111-4111-8111-111111111111';

function proposal(
  input: AgentPromptInput,
  suggestion: ReviewProposal['suggestion'],
): ReviewProposal {
  const scope = input.focus?.kind === 'canvas' && input.focus.reviewDiscussion;
  assert(scope && input.turnId);
  const { target, flowId, step, sequence, revision } = scope;
  return {
    target,
    flowId,
    step,
    sequence,
    revision,
    requestId: input.turnId,
    rootPath: input.rootPath,
    original: input.text,
    suggestion,
    sources: [],
    currentChoice,
  };
}

function paymentProposal(input: AgentPromptInput): ReviewProposal {
  return ReviewProposalSchema.parse({
    ...proposal(input, {
      kind: 'revise',
      choice: proposedChoice,
      unresolved: [],
      rules: [],
      evidence: [bill],
    }),
    sources: [{ ...bill, label: '直接签约 · 发起付款申请' }],
    preview: {
      id: previewId,
      resolution: {
        id: paymentDecisionId,
        action: 'override',
        choice: proposedChoice,
      },
      beforeChoice: currentChoice,
      choice: proposedChoice,
      rules: [
        {
          id: 'rule.request.payment-deadline',
          label: '付款申请截止时间',
          before: 'self.started_at + duration("24h")',
          after: 'self.started_at + duration("48h")',
        },
      ],
      flows: [
        { id: directOrderId, label: '直接签约' },
        { id: 'order-from-quotation', label: '从报价单生成订单' },
      ],
      steps: [{ ...bill, label: '发起付款申请' }],
      entities: [
        { id: '11111111-1111-4111-8111-111111111112', label: '付款申请' },
      ],
      facts: [
        {
          ...bill,
          fieldName: 'expired_at',
          flowId: directOrderId,
          sequence: 2,
          asOf: '2026-07-05T13:00:00Z',
          before: '2026-07-06T13:00:00Z',
          after: '2026-07-07T13:00:00Z',
        },
      ],
    },
  });
}

async function setup(
  options: {
    configured?: boolean;
    readOnly?: boolean;
    scenario?: Parameters<typeof loadStoryLensScenario>[0];
  } = {},
) {
  const { document } = await loadStoryLensScenario(
    options.scenario ?? 'decisions',
  );
  const api = readyProject(document);
  api.story.load = async ({ document: live, preferredFlowId }) => ({
    ...(await loadStorySnapshot({
      rootPath: commodityRfpRoot,
      document: live ?? document,
      preferredFlowId: preferredFlowId ?? directOrderId,
    })),
    snapshotId: crypto.randomUUID(),
  });
  if (options.readOnly) {
    const request = api.projects.request;
    vi.spyOn(api.projects, 'request').mockImplementation(
      async (sessionId, method, params) => {
        if (method === 'model.apply') throw Error('READ_ONLY');
        return request(sessionId, method, params);
      },
    );
  }
  const editor = <EditorScreen rootPath={rootPath} />;
  if (options.configured === false)
    api.aiConfig.getStatus = async () =>
      aiConfigStatus({ isConfigured: false });
  const view = render(
    options.configured === false ? (
      <AiConfigurationProvider>{editor}</AiConfigurationProvider>
    ) : (
      editor
    ),
  );
  await screen.findByRole('region', { name: '待确认收件箱' });
  return { api, document, view };
}

async function card(title = payment) {
  const inbox = within(screen.getByRole('region', { name: '待确认收件箱' }));
  fireEvent.click(
    inbox.getByRole('button', { name: new RegExp(title.replace('？', '')) }),
  );
  return within(
    (await screen.findByRole('heading', { name: title })).closest('article')!,
  );
}

async function discuss(title = payment) {
  fireEvent.click(
    (await card(title)).getByRole('button', { name: '补充意图' }),
  );
  const input = screen.getByRole('textbox', { name: '业务场景' });
  expect(input).toHaveFocus();
  return input;
}

function send(input: HTMLElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

const confirmation = () =>
  screen.queryByRole('button', { name: '确认这项修订' });

it('I1 W3 previews the verified 48-hour change, then invalidates on edit or rejection', async () => {
  const { api, document } = await setup();
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => ({
    ...(await prompt(input)),
    reviewProposal: paymentProposal(input),
  });
  const input = await discuss();
  send(input, twoDays);
  const approval = await screen.findByRole('region', { name: '核对修订建议' });
  expect(approval).toHaveTextContent(proposedChoice);
  expect(approval).toHaveTextContent('起算时间 · 2026-07-05T13:00:00Z');
  expect(approval).toHaveTextContent(
    '2026-07-06T13:00:00Z → 2026-07-07T13:00:00Z',
  );
  expect(approval).toHaveTextContent('从报价单生成订单');
  expect(approval).toHaveTextContent('付款申请截止时间');
  fireEvent.click(within(approval).getByRole('button', { name: /核实依据/ }));
  expect(
    within(approval).getByRole('button', { name: /直接签约 · 发起付款申请/ }),
  ).toBeVisible();
  expect(confirmation()).toBeEnabled();
  expect(api.agentMock.liveModel()?.document).toEqual(document);
  fireEvent.change(input, { target: { value: '增加适用条件' } });
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledWith({ rootPath, previewId });
  send(input, twoDays);
  await screen.findByRole('button', { name: '确认这项修订' });
  fireEvent.click(screen.getByRole('button', { name: '不采纳' }));
  expect(await screen.findByText('已拒绝这项建议')).toBeVisible();
  expect(confirmation()).toBeNull();
  expect(api.calls.prompt).toHaveLength(2);
  expect(api.calls.persistence).toHaveLength(0);
});

it('I2–I4 retains complex conditions and a separate-step question in read-only context', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => ({
    ...(await prompt(input)),
    reviewProposal: proposal(
      input,
      input.text.startsWith('只让')
        ? {
            kind: 'clarify',
            known: ['老客户', '两个工作日', '节假日顺延'],
            unresolved: ['工作日历', '起算方式', '其他客户规则'],
            question: '怎样认定老客户？',
          }
        : { kind: 'note' },
    ),
  });
  const question = '只让老客户两个工作日内付款，节假日顺延';
  const input = await discuss();
  send(input, question);
  const clarification = (await screen.findByText('怎样认定老客户？')).closest(
    'section',
  )!;
  expect(clarification).toHaveTextContent('节假日顺延');
  expect(clarification).toHaveTextContent('待核实 · 工作日历');
  expect(confirmation()).toBeNull();
  send(input, '交付再多给一天');
  expect(await screen.findByText('原话已保留在本次工作区会话。')).toBeVisible();
  send(input, '不要改付款');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(3));
  expect(api.calls.prompt.at(-1)?.focus).toMatchObject({
    readOnly: true,
    reviewDiscussion: {
      target: { kind: 'assumption', id: paymentDecisionId },
      context: [question, '交付再多给一天'],
    },
  });
  await waitFor(() =>
    expect(screen.getAllByText('原话已保留在本次工作区会话。')).toHaveLength(2),
  );
  expect(confirmation()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '核对本步' }));
  send(input, '还有特殊情况');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(4));
  expect(api.calls.prompt.at(-1)?.focus).toMatchObject({
    readOnly: true,
    reviewDiscussion: { target: { kind: 'step' } },
  });
  expect(
    api.calls.prompt.every(
      ({ focus }) => focus?.kind === 'canvas' && !focus.reviewRequest,
    ),
  ).toBe(true);
  expect(api.calls.persistence).toHaveLength(0);
});

it('I5 I6 W3 keeps IME, ordinary and target drafts isolated and treats late replies as history', async () => {
  const { api } = await setup();
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  let finish!: () => void;
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => {
    await prompt(input);
    return new Promise((resolve) => {
      finish = () =>
        resolve({ success: true, reviewProposal: paymentProposal(input) });
    });
  };
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '普通未发草稿' } });
  await discuss();
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: twoDays } });
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
  expect(api.calls.prompt).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: '收起对话' }));
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  expect(input).toHaveValue(twoDays);
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(finish).toBeDefined());
  expect(confirmation()).toBeNull();
  fireEvent.change(input, { target: { value: '付款补充草稿' } });
  await discuss(delivery);
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: '交付草稿' } });
  await act(async () => finish());
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledWith({ rootPath, previewId });
  expect(await screen.findByText(/建议已失效/)).toBeVisible();
  await discuss();
  expect(input).toHaveValue('付款补充草稿');
  await discuss(delivery);
  expect(input).toHaveValue('交付草稿');
  fireEvent.click(screen.getByRole('button', { name: '退出审阅讨论' }));
  expect(input).toHaveValue('普通未发草稿');
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(0);
});

it.each(['rejected', 'stopped', 'mismatched'] as const)(
  'I5 W4 keeps authorization consumed or unavailable when %s',
  async (outcome) => {
    const { api, document } = await setup();
    let finish!: () => void;
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      await prompt(input);
      if (input.focus?.kind === 'canvas' && input.focus.reviewExecution) {
        if (outcome === 'stopped')
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
        return { success: false, error: '未读到已完成的修订' };
      }
      const value = paymentProposal(input);
      return {
        success: true,
        reviewProposal:
          outcome === 'mismatched'
            ? { ...value, original: '另一条原话' }
            : value,
      };
    };
    const input = await discuss();
    send(input, twoDays);
    if (outcome === 'mismatched') {
      expect(await screen.findByText(/没有可核对的结构化建议/)).toBeVisible();
      expect(confirmation()).toBeNull();
      expect(api.calls.prompt).toHaveLength(1);
    } else {
      fireEvent.click(
        await screen.findByRole('button', { name: '确认这项修订' }),
      );
      if (outcome === 'stopped') {
        await waitFor(() => expect(finish).toBeDefined());
        fireEvent.click(
          within(
            screen.getByRole('region', { name: '画布 AI 对话' }),
          ).getByRole('button', { name: '停止' }),
        );
        await waitFor(() => expect(api.calls.abort).toEqual([rootPath]));
        await act(async () => finish());
      }
      const approval = screen.getByRole('region', { name: '核对修订建议' });
      expect(await within(approval).findByRole('alert')).toHaveTextContent(
        outcome === 'stopped' ? '本轮已取消' : '未读到已完成的修订',
      );
      expect(confirmation()).toBeNull();
      expect(api.calls.prompt).toHaveLength(2);
    }
    expect(api.agentMock.liveModel()?.document).toEqual(document);
    expect(api.calls.persistence).toHaveLength(0);
  },
);

it.each([false, true])(
  'W1 confirms locally without AI when writable (readOnly=%s)',
  async (readOnly) => {
    const { api } = await setup({ configured: false, readOnly });
    const item = await card();
    fireEvent.click(item.getByRole('button', { name: '沿用当前口径' }));
    if (readOnly) {
      expect(await screen.findByText('READ_ONLY')).toBeVisible();
      expect(api.calls.persistence).toHaveLength(0);
    } else {
      expect(await item.findByText(/已拍板/)).toBeVisible();
      fireEvent.click(item.getByRole('button', { name: '重新审阅' }));
      expect(
        await item.findByRole('button', { name: '沿用当前口径' }),
      ).toBeEnabled();
      expect(
        api.calls.persistence
          .at(-1)
          ?.document.assumptions?.find(({ id }) => id === paymentDecisionId),
      ).toMatchObject({ status: 'ai_assumed', currentChoice });
    }
    expect(api.calls.prompt).toHaveLength(0);
  },
);

it('keeps an evidence question on the existing dispute and shows the verified missing field', async () => {
  const { api, document } = await setup({ scenario: 'combined' });
  const dispute = document.disputes!.find(({ id }) => id === paymentDisputeId)!;
  const { stepRef, proofField } = dispute.evidenceChain[0]!;
  const evidence = { ...stepRef, fieldName: proofField };
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => ({
    ...(await prompt(input)),
    reviewProposal: {
      ...proposal(input, {
        kind: 'proof',
        evidence: [evidence],
        missing: ['渠道流水号'],
      }),
      sources: [{ ...evidence, label: '渠道支付凭证', status: 'missing' }],
    },
  });
  const inbox = within(screen.getByRole('region', { name: '待确认收件箱' }));
  fireEvent.click(inbox.getByRole('button', { name: /实付金额与合同一致吗/ }));
  const item = within(
    await screen.findByRole('article', { name: dispute.title }),
  );
  fireEvent.click(item.getByRole('button', { name: '和 AI 核对' }));
  send(screen.getByRole('textbox', { name: '业务场景' }), '流水在哪里？');
  expect(await screen.findByText('待补证 · 渠道流水号')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /核实依据/ }));
  expect(await screen.findByText(`${proofField} · 缺值`)).toBeVisible();
  expect(api.calls.prompt[0]?.focus).toMatchObject({
    readOnly: true,
    reviewDiscussion: { target: { kind: 'dispute', id: paymentDisputeId } },
  });
  expect(confirmation()).toBeNull();
  expect(api.calls.persistence).toHaveLength(0);
});

it('W3 invalidates a displayed receipt after another client changes the revision', async () => {
  const { api } = await setup();
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => ({
    ...(await prompt(input)),
    reviewProposal: paymentProposal(input),
  });
  send(await discuss(), twoDays);
  expect(
    await screen.findByRole('button', { name: '确认这项修订' }),
  ).toBeEnabled();
  const live = api.agentMock.liveModel()!;
  await act(async () => {
    await api.projects.request(live.editorId, 'model.apply', {
      operationId: crypto.randomUUID(),
      expectedRevision: live.revision,
      operator: 'update_model_manifest',
      input: { name: 'another client' },
    });
  });
  expect(await screen.findByText(/建议已失效/)).toBeVisible();
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledWith({ rootPath, previewId });
  fireEvent.click(screen.getByRole('button', { name: '取回原话' }));
  expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
    twoDays,
  );
  expect(api.calls.prompt).toHaveLength(1);
});
