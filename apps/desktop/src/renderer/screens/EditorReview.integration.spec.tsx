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
import {
  aiConfigStatus,
  healthyReport,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import {
  commandPatch,
  deferred,
  readyProject,
  selectStoryTool,
} from '../../../tests/editorScreenFixture';
import { pendingAssumptionsOf } from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import { previewDelivery } from '@evidence/runtime';
import {
  procurementReviewRoot,
  directOrderId,
  directOrderStep,
  deliveryDecisionId,
  loadStoryLensScenario,
  paymentDecisionId,
  paymentDisputeId,
  storyLensPreviewDraft,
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
    prepare?: (document: DomainModelDocument) => void;
    readOnly?: boolean;
    projectGap?: boolean;
    scenario?: Parameters<typeof loadStoryLensScenario>[0];
    waitForStory?: Promise<void>;
  } = {},
) {
  const scenario = await loadStoryLensScenario(options.scenario ?? 'decisions');
  const document = options.prepare
    ? structuredClone(scenario.document)
    : scenario.document;
  options.prepare?.(document);
  const api = readyProject(document);
  if (options.waitForStory) {
    const read = api.story.read;
    api.story.read = async (input) => {
      await options.waitForStory;
      return read(input);
    };
  }
  if (options.projectGap) {
    api.projects.deliveryLivePreview = async (input) => ({
      success: true,
      analysis: await previewDelivery({
        ...api.agentMock.liveModel()!,
        ...input,
        rootPath: procurementReviewRoot,
        document: storyLensPreviewDraft(
          scenario.scenario,
          api.agentMock.liveModel()!.document,
        ),
      }),
    });
  }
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
  fireEvent.change(input, { target: { value: twoDays } });
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledWith({
    rootPath,
    persistenceId: 'editor',
    previewId,
  });
  send(input, twoDays);
  await screen.findByRole('button', { name: '确认这项修订' });
  const deny = screen.getByRole('button', { name: '不采纳' });
  deny.focus();
  act(() => {
    fireEvent.click(deny);
    fireEvent.click(deny);
  });
  const denied = await screen.findByText('已拒绝这项建议');
  expect(denied).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: '取回原话' }));
  expect(input).toHaveValue(twoDays);
  expect(input).toHaveFocus();
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledTimes(2);
  expect(api.calls.prompt).toHaveLength(2);
  expect(api.calls.persistence).toHaveLength(0);
});

it('keeps a valid review proposal when the runtime completes before stop', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  const abort = vi.spyOn(api.agent, 'abort');
  const { promise: pending, resolve: finish } = deferred<void>();
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    await pending;
    return { ...result, reviewProposal: paymentProposal(input) };
  };
  send(await discuss(), twoDays);
  const dock = within(screen.getByRole('region', { name: '画布 AI 对话' }));
  fireEvent.click(await dock.findByRole('button', { name: '停止' }));
  await waitFor(() => expect(abort).toHaveBeenCalledOnce());
  await act(async () => finish());
  expect(
    await screen.findByRole('button', { name: '确认这项修订' }),
  ).toBeEnabled();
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
  await selectStoryTool('核对本步');
  await screen.findAllByText(/^核对本步 · 第/);
  send(screen.getByRole('textbox', { name: '业务场景' }), '还有特殊情况');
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
  const reading = within(screen.getByRole('region', { name: '业务故事' }));
  const originalStep = await reading.findByRole('button', {
    name: /采购方.*《商品订单合同》/,
  });
  if (originalStep.getAttribute('aria-expanded') !== 'true')
    fireEvent.click(originalStep);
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
  expect(discard).toHaveBeenCalledWith({
    rootPath,
    persistenceId: 'editor',
    previewId,
  });
  expect(await screen.findByText(/建议已失效/)).toBeVisible();
  await discuss();
  expect(input).toHaveValue('付款补充草稿');
  await discuss(delivery);
  expect(input).toHaveValue('交付草稿');
  fireEvent.click(screen.getByRole('button', { name: '退出审阅讨论' }));
  expect(input).toHaveValue('');
  fireEvent.click(originalStep);
  await waitFor(() => expect(input).toHaveValue('普通未发草稿'));
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(0);
});

it.each(['rejected', 'stopped', 'mismatched'] as const)(
  'I5 W4 keeps authorization consumed or unavailable when %s',
  async (outcome) => {
    const { api, document } = await setup();
    const abort = vi.spyOn(api.agent, 'abort');
    let finish!: () => void;
    const prompt = api.agent.prompt;
    api.agent.prompt = async (input) => {
      await prompt(input);
      if (input.focus?.kind === 'canvas' && input.focus.reviewExecution) {
        if (outcome === 'stopped') {
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
          return { success: false, cancelled: true, error: '访谈已取消。' };
        }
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
        await waitFor(() =>
          expect(abort).toHaveBeenCalledExactlyOnceWith({
            rootPath,
            persistenceId: 'editor',
            turnId: api.calls.prompt[1]?.turnId,
          }),
        );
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

it.each(['edit', 'discard', 'switch'] as const)(
  'invalidates an active preview on %s before a late execution reply',
  async (action) => {
    const { api, document } = await setup();
    const discard = vi.spyOn(api.agent, 'discardReviewPreview');
    const prompt = api.agent.prompt;
    const pending = deferred<void>();
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      if (input.focus?.kind === 'canvas' && input.focus.reviewExecution) {
        await pending.promise;
        return result;
      }
      return { ...result, reviewProposal: paymentProposal(input) };
    };
    const input = await discuss();
    send(input, twoDays);
    fireEvent.click(
      await screen.findByRole('button', { name: '确认这项修订' }),
    );
    await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
    if (action === 'edit')
      fireEvent.change(input, { target: { value: '新的期限' } });
    else if (action === 'discard')
      fireEvent.click(screen.getByRole('button', { name: '丢弃原话' }));
    else await card(delivery);
    await waitFor(() =>
      expect(discard).toHaveBeenCalledExactlyOnceWith({
        rootPath,
        persistenceId: 'editor',
        previewId,
      }),
    );
    await act(async () => pending.resolve());
    expect(confirmation()).toBeNull();
    expect(screen.queryByText('本次审阅已提交')).toBeNull();
    expect(discard).toHaveBeenCalledOnce();
    expect(api.calls.prompt).toHaveLength(2);
    expect(api.agentMock.liveModel()?.document).toEqual(document);
    expect(api.calls.persistence).toHaveLength(0);
  },
);

it('retains the original question when a review request fails and only retries on send', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    return api.calls.prompt.length === 1
      ? { success: false, error: '本轮核对失败' }
      : { ...result, reviewProposal: paymentProposal(input) };
  };
  const input = await discuss();
  send(input, twoDays);
  await screen.findAllByText('本轮核对失败');
  const restore = screen.getByRole('button', { name: '取回原话' });
  expect(confirmation()).toBeNull();
  fireEvent.click(restore);
  expect(input).toHaveValue(twoDays);
  expect(input).toHaveFocus();
  expect(api.calls.prompt).toHaveLength(1);
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(
    await screen.findByRole('button', { name: '确认这项修订' }),
  ).toBeEnabled();
  expect(api.calls.prompt).toHaveLength(2);
  expect(api.calls.persistence).toHaveLength(0);
});

it('sends once, requires a fresh proposal after a failed confirmation, and writes the retried choice once', async () => {
  const { api } = await setup();
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  const prompt = api.agent.prompt;
  const firstAuthorization = deferred<void>();
  const retryAuthorization = deferred<void>();
  const retryPreviewId = '11111111-1111-4111-8111-111111111113';
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    const focus = input.focus;
    assert(focus?.kind === 'canvas');
    if (!focus.reviewExecution) {
      const draft = paymentProposal(input);
      assert(draft.preview);
      if (api.calls.prompt.length > 1) draft.preview.id = retryPreviewId;
      return { ...result, reviewProposal: draft };
    }
    assert(focus.reviewExecution.kind === 'assumption');
    if (focus.reviewExecution.previewId === previewId) {
      await firstAuthorization.promise;
      return { success: false, error: '当前修订未提交' };
    }
    await retryAuthorization.promise;
    assert(focus.reviewRequest?.kind === 'assumption');
    const { document } = api.agentMock.liveModel()!;
    api.agentMock.commitPatch(
      commandPatch(document, {
        operator: 'resolve_assumptions',
        input: { resolutions: [focus.reviewRequest.resolution] },
      }),
    );
    return result;
  };

  const input = await discuss();
  fireEvent.change(input, { target: { value: twoDays } });
  act(() => {
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'Enter' });
  });
  const first = await screen.findByRole('button', { name: '确认这项修订' });
  expect(api.calls.prompt).toHaveLength(1);
  act(() => {
    fireEvent.click(first);
    fireEvent.click(first);
  });
  await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
  expect(confirmation()).toBeNull();
  expect(api.calls.persistence).toHaveLength(0);

  await act(async () => firstAuthorization.resolve());
  const failed = within(screen.getByRole('region', { name: '核对修订建议' }));
  expect(await failed.findByRole('alert')).toHaveTextContent('当前修订未提交');
  expect(discard).toHaveBeenCalledExactlyOnceWith({
    rootPath,
    persistenceId: 'editor',
    previewId,
  });
  expect(confirmation()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '取回原话' }));
  expect(input).toHaveValue(twoDays);
  expect(confirmation()).toBeNull();
  fireEvent.keyDown(input, { key: 'Enter' });
  const retry = await screen.findByRole('button', { name: '确认这项修订' });
  act(() => {
    fireEvent.click(retry);
    fireEvent.click(retry);
  });
  await waitFor(() => expect(api.calls.prompt).toHaveLength(4));
  expect(api.calls.prompt.at(-1)?.focus).toMatchObject({
    reviewExecution: { previewId: retryPreviewId },
  });
  await act(async () => retryAuthorization.resolve());
  expect(await screen.findByText('本次审阅已提交')).toBeVisible();
  expect(confirmation()).toBeNull();
  expect(api.calls.prompt).toHaveLength(4);
  expect(api.calls.persistence).toHaveLength(1);
  expect(
    api.agentMock
      .liveModel()
      ?.document.assumptions?.find(({ id }) => id === paymentDecisionId),
  ).toMatchObject({ status: 'user_overridden', currentChoice: proposedChoice });
  expect(discard).toHaveBeenCalledOnce();
});

it('confirms a keep receipt with one local write despite repeated clicks', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => ({
    ...(await prompt(input)),
    reviewProposal: proposal(input, {
      kind: 'keep',
      conditions: ['付款由采购方发起'],
      evidence: [bill],
    }),
  });
  send(await discuss(), '核对后沿用原口径');
  const receipt = await screen.findByRole('region', { name: '核对当前口径' });
  const approve = within(receipt).getByRole('button', { name: '沿用当前口径' });
  act(() => {
    fireEvent.click(approve);
    fireEvent.click(approve);
  });
  expect(await within(receipt).findByText('本次审阅已提交')).toBeVisible();
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(1);
  expect(
    api.agentMock
      .liveModel()
      ?.document.assumptions?.find(({ id }) => id === paymentDecisionId),
  ).toMatchObject({ status: 'user_confirmed', currentChoice });
});

it.each(['reply', 'confirmation'] as const)(
  'ignores a late %s from the earlier workspace handle after reopening the same path',
  async (late) => {
    const { api, document } = await setup();
    const discard = vi.spyOn(api.agent, 'discardReviewPreview');
    const prompt = api.agent.prompt;
    const pending = deferred<void>();
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      const focus = input.focus;
      assert(focus?.kind === 'canvas');
      if (
        input.persistenceId === 'editor' &&
        (late === 'reply' || focus.reviewExecution)
      )
        await pending.promise;
      return focus.reviewExecution
        ? result
        : { ...result, reviewProposal: paymentProposal(input) };
    };
    send(await discuss(), twoDays);
    if (late === 'confirmation')
      fireEvent.click(
        await screen.findByRole('button', { name: '确认这项修订' }),
      );
    await waitFor(() =>
      expect(api.calls.prompt).toHaveLength(late === 'reply' ? 1 : 2),
    );
    act(() => api.disconnectRuntime());
    api.setReloadResult({
      success: true,
      project: projectSummary({ rootPath }),
      document,
      persistenceId: 'reopened',
      issues: [],
    });
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(
      await screen.findByRole('button', { name: '放弃修改并重新加载' }),
    );
    await waitFor(() =>
      expect(api.agentMock.liveModel()?.editorId).toBe('reopened'),
    );
    await waitFor(() =>
      expect(screen.queryByText('CLI 连接中断')).not.toBeInTheDocument(),
    );

    send(await discuss(), twoDays);
    const current = await screen.findByRole('button', { name: '确认这项修订' });
    expect(api.calls.prompt.at(-1)?.persistenceId).toBe('reopened');
    await act(async () => pending.resolve());
    expect(current).toBeEnabled();
    expect(confirmation()).toBe(current);
    expect(discard).toHaveBeenCalledExactlyOnceWith({
      rootPath,
      persistenceId: 'editor',
      previewId,
    });
    expect(api.calls.prompt).toHaveLength(late === 'reply' ? 2 : 3);
    expect(api.calls.persistence).toHaveLength(0);
  },
);

it.each([false, true])(
  'releases the workspace preview on unmount (pending=%s)',
  async (inFlight) => {
    const { api, view } = await setup();
    const discard = vi.spyOn(api.agent, 'discardReviewPreview');
    const prompt = api.agent.prompt;
    const pending = deferred<void>();
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      if (inFlight) await pending.promise;
      return { ...result, reviewProposal: paymentProposal(input) };
    };
    send(await discuss(), twoDays);
    if (inFlight) await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    else await screen.findByRole('button', { name: '确认这项修订' });
    view.unmount();
    if (inFlight) await act(async () => pending.resolve());
    expect(discard).toHaveBeenCalledExactlyOnceWith({
      rootPath,
      persistenceId: 'editor',
      previewId,
    });
    expect(api.calls.prompt).toHaveLength(1);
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

function removePaymentProof(document: DomainModelDocument) {
  const step = directOrderStep(document, 'pay');
  const proof = document.entities
    .find(({ id }) => id === step.workObjectRef)
    ?.attributes?.find(({ name }) => name === 'payment_proof_id');
  assert(proof);
  proof.required = false;
  delete step.values.payment_proof_id;
}

it('D1 keeps an evidence question on the existing dispute and shows the verified missing field', async () => {
  const { api, document } = await setup({
    scenario: 'combined',
    prepare: removePaymentProof,
  });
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
  expect(item.getByText('凭证缺失')).toBeVisible();
  expect(item.queryByRole('button', { name: '确认举证' })).toBeNull();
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
  expect(item.queryByRole('button', { name: '确认举证' })).toBeNull();
});

it('keeps a pending reply as history after the input changes and returns to the original text', async () => {
  const { api } = await setup();
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  const prompt = api.agent.prompt;
  const pending = deferred<void>();
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    await pending.promise;
    return { ...result, reviewProposal: paymentProposal(input) };
  };
  const input = await discuss();
  send(input, twoDays);
  await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
  fireEvent.change(input, { target: { value: '改为三个工作日' } });
  fireEvent.change(input, { target: { value: twoDays } });
  await act(async () => pending.resolve());
  expect(await screen.findByText(/建议已失效/)).toBeVisible();
  expect(confirmation()).toBeNull();
  expect(input).toHaveValue(twoDays);
  expect(discard).toHaveBeenCalledExactlyOnceWith({
    rootPath,
    persistenceId: 'editor',
    previewId,
  });
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(0);
});

it.each([false, true])(
  'W3 invalidates a receipt after another client changes the revision (pending=%s)',
  async (inFlight) => {
    const { api } = await setup();
    const discard = vi.spyOn(api.agent, 'discardReviewPreview');
    const prompt = api.agent.prompt;
    const pending = deferred<void>();
    api.agent.prompt = async (input) => {
      const result = await prompt(input);
      if (inFlight) await pending.promise;
      return { ...result, reviewProposal: paymentProposal(input) };
    };
    send(await discuss(), twoDays);
    if (inFlight) await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    else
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
    if (inFlight) await act(async () => pending.resolve());
    expect(await screen.findByText(/建议已失效/)).toBeVisible();
    expect(confirmation()).toBeNull();
    expect(discard).toHaveBeenCalledWith({
      rootPath,
      persistenceId: 'editor',
      previewId,
    });
    fireEvent.click(screen.getByRole('button', { name: '取回原话' }));
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      twoDays,
    );
    expect(api.calls.prompt).toHaveLength(1);
    expect(api.calls.persistence).toHaveLength(1);
  },
);

const openStoryReviewList = async () => {
  await selectStoryTool('审阅记录');
  return within(await screen.findByRole('dialog', { name: '本故事审阅清单' }));
};

it('N2 keeps same-step disputes separate through the journey and filters the next discussion', async () => {
  const secondTitle = '渠道流水是否一致？';
  const journey = 'payment-review-journey';
  const { api } = await setup({
    scenario: 'combined',
    prepare(document) {
      const first = document.disputes![0]!;
      document.disputes!.push({
        ...structuredClone(first),
        id: 'dispute.second-proof',
        title: secondTitle,
        fieldTarget: {
          targetStepRef: first.fieldTarget!.targetStepRef,
          fieldName: 'payment_proof_id',
        },
      });
      document.journeys = [
        ...(document.journeys ?? []),
        {
          type: 'journey',
          id: journey,
          title: '付款审阅旅程',
          rootStoryId: directOrderId,
          prerequisiteBindings: [],
          roleBindings: [],
        },
      ];
    },
  });
  const inbox = within(screen.getByRole('region', { name: '待确认收件箱' }));
  fireEvent.click(inbox.getByRole('radio', { name: '争议' }));
  expect(inbox.getAllByRole('button', { name: /实付金额与合同/ })).toHaveLength(
    1,
  );
  expect(
    inbox.getAllByRole('button', { name: /渠道流水是否一致/ }),
  ).toHaveLength(1);
  fireEvent.click(inbox.getByRole('button', { name: '和 AI 审阅' }));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  await waitFor(() => expect(input).toHaveFocus());
  expect(api.calls.prompt).toHaveLength(0);
  expect(inbox.getByRole('button', { name: /实付金额与合同/ })).toHaveAttribute(
    'aria-current',
    'step',
  );
  fireEvent.click(inbox.getByRole('button', { name: '下一项' }));
  const second = await screen.findByRole('article', { name: secondTitle });
  await waitFor(() => expect(second).toHaveFocus());
  expect(
    inbox.getByRole('button', { name: /实付金额与合同/ }),
  ).not.toHaveAttribute('aria-current');
  fireEvent.click(within(second).getByRole('button', { name: '和 AI 核对' }));
  send(input, '请核对渠道流水。');
  await waitFor(() =>
    expect(api.calls.prompt[0]?.focus).toMatchObject({
      readOnly: true,
      reviewDiscussion: {
        target: { kind: 'dispute', id: 'dispute.second-proof' },
      },
    }),
  );
  expect(api.calls.persistence).toHaveLength(0);
  const journeyRow = await screen.findByRole('button', {
    name: /付款审阅旅程.*幕/,
    pressed: false,
  });
  fireEvent.click(journeyRow);
  const list = await openStoryReviewList();
  expect(list.getByText(secondTitle)).toBeVisible();
  expect(list.getByText(/实付金额与合同/)).toBeVisible();
});

it('N4 counts unlocatable assumptions in the model gate and recovers an exhausted filter', async () => {
  const { document } = await setup({
    scenario: 'combined',
    prepare(document) {
      const first = document.assumptions![0]!;
      document.assumptions!.push({
        ...structuredClone(first),
        id: 'assumption.other-target',
        summary: '未定位的业务口径',
        targetRefs: [
          {
            storyId: directOrderId,
            entityIds: ['ffffffff-ffff-4fff-8fff-ffffffffffff'],
          },
        ],
      });
    },
  });
  expect(pendingAssumptionsOf(document)).toHaveLength(3);
  expect(screen.getByRole('button', { name: '待确认 2' })).toBeVisible();
  const inbox = within(screen.getByRole('region', { name: '待确认收件箱' }));
  expect(inbox.queryByText('未定位的业务口径')).toBeNull();
  fireEvent.click(inbox.getByRole('radio', { name: '争议' }));
  const item = inbox.getByRole('button', { name: /实付金额与合同/ });
  fireEvent.click(item);
  expect(inbox.queryByRole('button', { name: '下一项' })).toBeNull();
  await screen.findByText('其余类别 2 项');
});

it.each([false, true])(
  'W6 confirms a selected subset or stops on selected changes (stale=%s)',
  async (stale) => {
    const { api } = await setup({ scenario: 'combined' });
    await card();
    const list = await openStoryReviewList();
    expect(list.getAllByRole('checkbox')).toHaveLength(2);
    expect(list.getByRole('button', { name: '确认所选 0 项' })).toBeDisabled();
    fireEvent.click(list.getByRole('checkbox', { name: `勾选 ${payment}` }));
    const editedId = stale ? paymentDecisionId : deliveryDecisionId;
    const live = api.agentMock.liveModel()!;
    await act(async () => {
      await api.projects.request(live.editorId, 'model.apply', {
        operationId: crypto.randomUUID(),
        expectedRevision: live.revision,
        operator: 'record_assumptions',
        input: {
          assumptions: [
            {
              ...live.document.assumptions!.find(({ id }) => id === editedId)!,
              currentChoice: '双方另行约定',
            },
          ],
        },
      });
    });
    await list.findByText('当前口径 · 双方另行约定');
    fireEvent.click(list.getByRole('button', { name: '确认所选 1 项' }));
    if (stale) {
      expect(await list.findByRole('alert')).toHaveTextContent('重新勾选');
      expect(
        list.getByRole('checkbox', { name: `勾选 ${payment}` }),
      ).toBeChecked();
    } else {
      expect(
        await list.findByRole('heading', { name: '审阅记录' }),
      ).toBeVisible();
    }
    expect(
      api.agentMock
        .liveModel()!
        .document.assumptions!.map(({ status }) => status),
    ).toEqual([stale ? 'ai_assumed' : 'user_confirmed', 'ai_assumed']);
    expect(api.agentMock.liveModel()!.document.disputes?.[0]?.status).toBe(
      'pending_review',
    );
    expect(api.calls.prompt).toHaveLength(0);
  },
);

it('D2 shows the observed and asserted proof values with source and blocks confirmation', async () => {
  const { document } = await setup({
    scenario: 'combined',
    prepare(document) {
      const dispute = document.disputes![0]!;
      dispute.evidenceChain = [
        {
          ...dispute.evidenceChain[0]!,
          proofField: 'paid_minor',
          proofValue: 3200,
        },
      ];
    },
  });
  const pane = await card(document.disputes![0]!.title);
  expect(pane.getByRole('button', { name: '渠道支付凭证' })).toBeVisible();
  expect(pane.getByText('4500')).toBeVisible();
  expect(pane.getByText('主张引用值 3200 与凭证不符')).toBeVisible();
  expect(pane.queryByRole('button', { name: '确认举证' })).toBeNull();
});

it('D3 requires a successful report and reauthorizes supplementation against its new revision', async () => {
  const { api, document } = await setup({
    scenario: 'combined',
    prepare: removePaymentProof,
  });
  const request = api.projects.request;
  let failReport = true;
  vi.spyOn(api.projects, 'request').mockImplementation(
    async (id, method, params) => {
      if (method === 'model.apply' && failReport) throw Error('无法报告缺口');
      return request(id, method, params);
    },
  );
  const prompt = api.agent.prompt;
  let failProof = true;
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    return failProof
      ? { success: false, error: '补证连接中断' }
      : { ...result, proofOutcome: 'unchanged' };
  };
  const pane = await card(document.disputes![0]!.title);
  expect(pane.queryByRole('button', { name: '确认举证' })).toBeNull();
  fireEvent.click(pane.getByRole('button', { name: '报告缺口' }));
  expect(await pane.findByRole('alert')).toHaveTextContent('无法报告缺口');
  expect(api.calls.prompt).toHaveLength(0);
  failReport = false;
  fireEvent.click(pane.getByRole('button', { name: '报告缺口' }));
  const authorize = await pane.findByRole('button', { name: '授权 AI 补证' });
  expect(api.calls.prompt).toHaveLength(0);
  const live = api.agentMock.liveModel()!;
  expect(live.document.disputes![0]!.status).toBe('gap_reported');
  await waitFor(() => expect(authorize).toBeEnabled());
  fireEvent.click(authorize);
  expect(await pane.findByRole('alert')).toHaveTextContent('补证连接中断');
  expect(api.calls.prompt[0]?.focus).toMatchObject({
    reviewRequest: { kind: 'dispute', disputeId: paymentDisputeId },
    reviewExecution: { kind: 'dispute', revision: live.revision },
  });
  failProof = false;
  fireEvent.click(pane.getByRole('button', { name: '授权 AI 补证' }));
  expect(await pane.findByText(/暂未找到新增可核实凭证/)).toBeVisible();
  expect(api.agentMock.liveModel()!.document.disputes![0]!.status).toBe(
    'gap_reported',
  );
  expect(pane.queryByRole('button', { name: '确认举证' })).toBeNull();
});

it('I4 records the entire draft after appending the original question', async () => {
  const { api } = await setup();
  await card();
  await selectStoryTool('核对本步');
  await screen.findAllByText(/^核对本步 · 第/);
  const input = screen.getByRole('textbox', { name: '业务场景' });
  send(input, '原问题');
  const restore = await screen.findByRole('button', { name: '取回原话' });
  await waitFor(() => expect(input).toHaveValue(''));
  fireEvent.change(input, { target: { value: '新草稿' } });
  fireEvent.click(restore);
  expect(input).toHaveValue('新草稿\n\n原问题');
  fireEvent.click(screen.getByRole('button', { name: '记录为待核实问题' }));
  const list = await openStoryReviewList();
  expect(list.getByText('新草稿 原问题')).toBeVisible();
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(0);
});
it('I4 records a step question locally and verifies it without writing or sending', async () => {
  const { api } = await setup();
  await card();
  await selectStoryTool('核对本步');
  await screen.findAllByText(/^核对本步 · 第/);
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '还有特殊情况吗？' } });
  fireEvent.click(
    await screen.findByRole('button', { name: '记录为待核实问题' }),
  );
  const list = await openStoryReviewList();
  expect(list.getByText('还有特殊情况吗？')).toBeVisible();
  fireEvent.click(list.getByRole('button', { name: '标为已核实' }));
  expect(list.getByText(/第 2 步 · 已核实/)).toBeVisible();
  expect(api.calls.prompt).toHaveLength(0);
  expect(api.calls.persistence).toHaveLength(0);
});

it.each([
  ['missing', '示例 6/7', '流程验收前沿在第 7 步', '本步模型检查无阻断。'],
  ['rule', '示例 7/7', '流程验收前沿在第 1 步', '本步未通过规则校验。'],
] as const)(
  'D02 distinguishes the %s blocker from example completeness in the direct order',
  async (scenario, count, frontier, status) => {
    const { api } = await setup({
      scenario: scenario === 'rule' ? 'normal' : scenario,
      projectGap: true,
      prepare(document) {
        if (scenario === 'rule') {
          const sign = directOrderStep(document, 'sign');
          sign.expect = { ...sign.expect, '$["total_amount_minor"]': 4400 };
        }
      },
    });
    act(() => api.agentMock.emitReport(healthyReport({ documentRevision: 0 })));
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    const sign = await story.findByRole('button', {
      name: /采购方.*《商品订单合同》/,
    });
    if (sign.getAttribute('aria-expanded') !== 'true') fireEvent.click(sign);
    await selectStoryTool('交付诊断');
    const context = within(
      await screen.findByRole('region', { name: '当前流程交付诊断' }),
    );
    expect(await context.findByText(count)).toBeVisible();
    expect(context.getByText(frontier)).toBeVisible();
    expect(await context.findByText(status)).toBeVisible();
    expect(context.getByText(/本步示例完整/)).toBeVisible();
    expect(api.calls.prompt).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  },
);

it('projects the combined invoice gap and only submits its scoped draft on user action', async () => {
  const { api, document } = await setup({
    scenario: 'combined',
    projectGap: true,
  });
  const preview = vi.spyOn(api.projects, 'deliveryLivePreview');
  fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
  const delivery = () =>
    within(screen.getByRole('dialog', { name: '交付中心' }));
  await screen.findByRole('dialog', { name: '交付中心' });
  expect(
    delivery().getByRole('button', { name: '交付前检查', expanded: true }),
  ).toHaveFocus();
  const gap = async () => {
    const action = await delivery().findByRole('button', {
      name: 'AI 补全示例单据',
    });
    const row = action.closest('li')!;
    expect(row).toHaveTextContent('「直接签约」第 7 步的「电子发票号码」');
    return within(row);
  };
  const row = await gap();
  fireEvent.click(row.getByRole('button', { name: 'AI 补全示例单据' }));
  const composer = screen.getByRole('textbox', { name: '业务场景' });
  await waitFor(() =>
    expect(composer).toHaveDisplayValue(/direct-order#issued/),
  );
  expect(api.calls.prompt).toHaveLength(0);
  expect(api.agentMock.liveModel()?.document).toEqual(document);

  fireEvent.keyDown(composer, { key: 'Enter' });
  await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
  expect(api.calls.prompt[0]).toMatchObject({
    text: expect.stringContaining('电子发票号码'),
    focus: { rehearsal: { flowId: directOrderId, fromStep: 7, toStep: 7 } },
  });
  expect(api.agentMock.liveModel()?.document).toEqual(document);
  expect(api.calls.persistence).toHaveLength(0);

  fireEvent.keyDown(window, { code: 'KeyD', altKey: true });
  const recheck = await screen.findByRole('button', { name: '重新检查' });
  await waitFor(() => expect(recheck).toBeEnabled());
  const checked = preview.mock.calls.length;
  const sensorChecks = api.calls.triggerSensors.length;
  const { revision } = api.agentMock.liveModel()!;
  fireEvent.click(recheck);
  expect(api.calls.triggerSensors.slice(sensorChecks)).toEqual([rootPath]);
  await waitFor(() =>
    expect(preview.mock.calls.length).toBeGreaterThan(checked),
  );
  expect(preview).toHaveBeenLastCalledWith({ rootPath, revision });
  expect(
    (await gap()).getByRole('button', { name: 'AI 补全示例单据' }),
  ).toBeVisible();
});

it('I4 binds a field question only when the user opens that explicit field', async () => {
  const { api } = await setup();
  await card();
  fireEvent.click(screen.getByRole('button', { name: '字段审阅' }));
  const fieldMenu = screen.getByRole('button', { name: '审阅字段 演练时点' });
  fireEvent.keyDown(fieldMenu, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('menuitem', { name: '询问此字段' }));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  await waitFor(() => expect(input).toHaveFocus());
  send(input, '此时点按哪个时区计算？');
  await waitFor(() =>
    expect(api.calls.prompt[0]?.focus).toMatchObject({
      readOnly: true,
      reviewDiscussion: {
        target: { kind: 'step', ...bill, fieldName: 'asOf' },
      },
    }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: '记录为待核实问题' }),
  );
  const list = await openStoryReviewList();
  expect(list.getByText(/第 2 步 · asOf · 待核实/)).toBeVisible();
  expect(api.calls.persistence).toHaveLength(0);
});

it('N4 restores an empty category filter to the complete inbox', async () => {
  await setup();
  const inbox = within(screen.getByRole('region', { name: '待确认收件箱' }));
  fireEvent.click(inbox.getByRole('radio', { name: '争议' }));
  expect(inbox.queryByRole('button', { name: /付款申请多久有效/ })).toBeNull();
  fireEvent.click(inbox.getByRole('button', { name: '恢复全部' }));
  expect(inbox.getByRole('button', { name: /付款申请多久有效/ })).toBeVisible();
});

async function openConversationMenu(label: '选择讨论对象' | '最近对话') {
  const trigger = screen.getByRole('button', { name: label });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  return screen.findByRole('menu', { name: label });
}

async function selectConversation(
  label: '选择讨论对象' | '最近对话',
  name: RegExp,
) {
  const menu = await openConversationMenu(label);
  const item = within(menu).getByRole('menuitem', { name });
  act(() => item.focus());
  fireEvent.keyDown(item, { key: 'Enter' });
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveFocus(),
  );
}

it.each(['loaded', 'unavailable'])(
  'explains deferred field options and updates the open menu when the projection is %s',
  async (outcome) => {
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const waitForStory = new Promise<void>((done, fail) => {
      resolve = done;
      reject = fail;
    });
    await setup({ waitForStory });
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
    const menu = await openConversationMenu('选择讨论对象');
    expect(within(menu).getByRole('status')).toHaveTextContent(
      '正在加载字段选项',
    );
    expect(
      within(menu).getByRole('menuitem', { name: '本步凭证' }),
    ).toBeVisible();
    expect(
      within(menu).queryByRole('menuitem', { name: '演练时点' }),
    ).toBeNull();
    if (outcome === 'loaded') {
      resolve();
      expect(
        await within(menu).findByRole('menuitem', { name: '演练时点' }),
      ).toBeVisible();
      expect(within(menu).queryByRole('status')).toBeNull();
    } else {
      reject(Error('故事投影不可读'));
      await waitFor(() =>
        expect(within(menu).getByRole('status')).toHaveTextContent(
          '暂无法读取本步字段选项',
        ),
      );
      expect(
        within(menu).getByRole('menuitem', { name: '本步凭证' }),
      ).toBeVisible();
    }
  },
);

it('keeps the draft when sending a follow-up on the active review item', async () => {
  const { api } = await setup();
  const input = await discuss();
  expect(screen.queryByText(/当前焦点 · 口径/)).toBeNull();
  fireEvent.change(input, { target: { value: '尚未发出的业务条件' } });
  expect(screen.queryByRole('group', { name: '建议问题' })).toBeNull();
  expect(input).toHaveValue('尚未发出的业务条件');
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.click(
    await screen.findByRole('button', { name: '为什么需要确认？' }),
  );
  await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
  expect(api.calls.prompt[0]?.focus).toMatchObject({
    kind: 'canvas',
    readOnly: true,
    reviewDiscussion: { target: { kind: 'assumption', id: paymentDecisionId } },
  });
  expect(api.calls.prompt[0]?.text).toBe('为什么需要确认？');
  expect(api.calls.persistence).toHaveLength(0);
});

it('returns a read-only answer to its cited field, contract and checks, then retires its old source', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  let resolve!: () => void;
  const pending = new Promise<void>((done) => {
    resolve = done;
  });
  api.agent.prompt = async (request) => {
    const result = await prompt(request);
    const question =
      request.focus?.kind === 'canvas' && request.focus.storyQuestion;
    if (question) await pending;
    return {
      ...result,
      events: [
        {
          type: 'assistant-message',
          done: true,
          parts: [
            {
              type: 'text',
              text: question ? '请核对付款申请的演练时点。' : '普通建模答复。',
            },
          ],
        },
      ],
      storyAnswerSource: {
        ...(question || {
          flowId: directOrderId,
          revision: request.revision ?? 0,
          origin: { ...bill, sequence: 2 },
        }),
        source: { ...bill, sequence: 2, fieldName: 'asOf' },
      },
    };
  };
  await card(delivery);
  const input = screen.getByRole('textbox', { name: '业务场景' });
  const expand = () =>
    fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  const dock = () =>
    within(screen.getByRole('region', { name: '画布 AI 对话' }));
  const cite = () => screen.getByRole('button', { name: '第 2 步 · 演练时点' });
  expand();
  send(input, '修改当前步骤的旁白');
  await screen.findByText('普通建模答复。');
  expect(api.calls.prompt[0]?.focus).not.toHaveProperty('storyQuestion');
  expect(api.calls.prompt[0]?.focus).not.toHaveProperty('readOnly');
  expect(dock().queryByRole('button', { name: '查看契约' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '只读提问' }));
  send(input, '付款申请什么时候发出？');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
  expect(api.calls.prompt[1]?.focus).toMatchObject({
    kind: 'canvas',
    readOnly: true,
    storyQuestion: {
      flowId: directOrderId,
      origin: { storyId: directOrderId },
    },
  });
  expect(api.calls.prompt[1]?.focus).not.toMatchObject({
    storyQuestion: { origin: bill },
  });
  await card(payment);
  await card(delivery);
  resolve();
  await screen.findByRole('button', { name: '第 2 步 · 演练时点' });
  fireEvent.click(cite());
  expect(screen.getByRole('button', { name: '展开对话' })).toBeVisible();
  await waitFor(() =>
    expect(
      document.querySelector(
        '[data-story-step="2"] [data-story-lens="business"] [data-story-field-alias="asOf"][aria-current="true"]',
      ),
    ).toHaveFocus(),
  );
  expand();
  fireEvent.click(dock().getByRole('button', { name: '查看契约' }));
  await waitFor(() =>
    expect(
      document.querySelector(
        '[data-story-step="2"] [data-engineering-contract]',
      ),
    ).toHaveFocus(),
  );
  expand();
  fireEvent.click(screen.getByRole('button', { name: '交付检查' }));
  const sheet = await screen.findByRole('dialog', { name: '交付中心' });
  expect(
    within(sheet).getByRole('button', { name: '交付前检查', expanded: true }),
  ).toHaveFocus();
  expect(api.calls.prompt).toHaveLength(2);
  expect(api.calls.persistence).toHaveLength(0);
  fireEvent.keyDown(sheet, { key: 'Escape' });
  await waitFor(() => expect(sheet).not.toBeInTheDocument());
  const assumption = await card();
  fireEvent.click(assumption.getByRole('button', { name: '沿用当前口径' }));
  await assumption.findByText(/已拍板/);
  expand();
  expect(screen.getByText('请核对付款申请的演练时点。')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: '第 2 步 · 演练时点' }),
  ).toBeNull();
  expect(dock().queryByRole('button', { name: '查看契约' })).toBeNull();
  expect(screen.queryByRole('button', { name: '交付检查' })).toBeNull();
});

it('switches story conversation targets and returns to the right receipt, field and drafts from recents', async () => {
  const { api } = await setup({ scenario: 'combined' });
  const discard = vi.spyOn(api.agent, 'discardReviewPreview');
  const prompt = api.agent.prompt;
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    const binding =
      input.focus?.kind === 'canvas' && input.focus.reviewDiscussion;
    return binding &&
      binding.target.kind === 'assumption' &&
      binding.target.id === paymentDecisionId
      ? { ...result, reviewProposal: paymentProposal(input) }
      : result;
  };
  await card();
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  const context = () => screen.getByRole('button', { name: '选择讨论对象' });
  expect(context()).toHaveTextContent(/直接签约.*第 2 步.*货款支付申请/);
  send(input, '这一步的凭证是什么？');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
  await waitFor(() => expect(input).toBeEnabled());
  await selectConversation('选择讨论对象', /口径 · 付款申请多久有效/);
  send(input, twoDays);
  await screen.findByRole('button', { name: '确认这项修订' });
  await selectConversation('选择讨论对象', /^演练时点$/);
  expect(confirmation()).toBeNull();
  expect(discard).toHaveBeenCalledWith({
    rootPath,
    persistenceId: 'editor',
    previewId,
  });
  expect(context()).toHaveTextContent(/第 2 步.*演练时点/);
  fireEvent.change(input, { target: { value: '时点字段草稿' } });
  await card(delivery);
  expect(input).toHaveValue('');
  await selectConversation('选择讨论对象', /口径 · 交付申请多久有效/);
  fireEvent.change(input, { target: { value: '交付口径草稿' } });

  const history = await openConversationMenu('最近对话');
  expect(
    within(history).getByRole('menuitem', {
      name: /交付申请多久有效.*交付口径草稿/,
    }),
  ).toHaveAttribute('aria-current', 'true');
  expect(
    within(history).getByRole('menuitem', {
      name: /第 2 步.*演练时点.*时点字段草稿/,
    }),
  ).toBeVisible();
  expect(
    within(history).getByRole('menuitem', {
      name: /第 2 步.*这一步的凭证是什么/,
    }),
  ).toBeVisible();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(history).not.toBeInTheDocument());
  const recent = screen.getByRole('button', { name: '最近对话' });
  await waitFor(() => expect(recent).toHaveFocus());
  fireEvent.keyDown(recent, { key: 'Escape' });
  expect(screen.getByRole('button', { name: '展开对话' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));

  await selectConversation('最近对话', /第 2 步.*演练时点.*时点字段草稿/);
  expect(input).toHaveValue('时点字段草稿');
  await waitFor(() =>
    expect(
      document.querySelector(
        '[data-story-step="2"] [data-story-field="asOf"][aria-current="true"]',
      ),
    ).toBeInTheDocument(),
  );
  await selectConversation('最近对话', /第 2 步.*口径 · 付款申请多久有效/);
  expect(input).toHaveValue('');
  expect(confirmation()).toBeNull();
  expect(screen.getByText('建议已失效', { exact: false })).toBeVisible();
  await selectConversation('最近对话', /交付口径草稿/);
  expect(input).toHaveValue('交付口径草稿');
  expect(context()).toHaveTextContent(/直接签约.*交付申请多久有效/);
  expect(api.calls.prompt).toHaveLength(2);
  expect(api.calls.persistence).toHaveLength(0);
});

it('opens the exact receipt draft from recents even when its other mode is empty', async () => {
  const { api } = await setup();
  await card(payment);
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  const mode = () => screen.getByRole('radio', { name: '只读提问' });
  const changeMode = () =>
    screen.getByRole('radio', { name: '分析 / 修改模型' });
  fireEvent.change(input, { target: { value: '付款建模草稿' } });
  fireEvent.click(mode());
  expect(input).toHaveValue('');
  await card(delivery);
  await selectConversation('最近对话', /付款建模草稿/);
  expect(mode()).not.toBeChecked();
  expect(input).toHaveValue('付款建模草稿');

  await card(delivery);
  fireEvent.click(mode());
  fireEvent.change(input, { target: { value: '交付只读草稿' } });
  fireEvent.click(changeMode());
  expect(input).toHaveValue('');
  await card(payment);
  await selectConversation('最近对话', /只读提问.*交付只读草稿/);
  expect(mode()).toBeChecked();
  expect(input).toHaveValue('交付只读草稿');

  fireEvent.click(changeMode());
  fireEvent.change(input, { target: { value: '交付建模草稿' } });
  await selectConversation('最近对话', /只读提问.*交付只读草稿/);
  expect(mode()).toBeChecked();
  expect(input).toHaveValue('交付只读草稿');
  await selectConversation('最近对话', /交付建模草稿/);
  expect(mode()).not.toBeChecked();
  expect(input).toHaveValue('交付建模草稿');
  expect(api.calls.prompt).toHaveLength(0);
});

it('keeps explicit writes out of read-only canvas questions until the user switches and sends', async () => {
  const { api } = await setup();
  const composer = within(screen.getByRole('region', { name: 'AI 指令' }));
  const input = composer.getByRole('textbox', { name: '业务场景' });
  const question = composer.getByRole('radio', { name: '只读提问' });
  const modeling = composer.getByRole('radio', { name: '分析 / 修改模型' });
  const write = '请把付款期限改为 30 天';

  expect(modeling).toBeChecked();
  fireEvent.click(question);
  send(input, write);
  expect(composer.getByRole('button', { name: '发送问题' })).toBeDisabled();
  expect(api.calls.prompt).toHaveLength(0);
  expect(input).toHaveValue(write);
  fireEvent.click(composer.getByRole('button', { name: '切换到修改模型' }));
  expect(modeling).toBeChecked();
  expect(input).toHaveValue(write);
  expect(api.calls.prompt).toHaveLength(0);
  fireEvent.click(composer.getByRole('button', { name: '发送建模请求' }));
  await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
  expect(api.calls.prompt[0]?.focus).not.toHaveProperty('readOnly');
  expect(api.calls.prompt[0]?.text).toBe(write);
  await waitFor(() => expect(question).toBeEnabled());

  fireEvent.click(question);
  expect(input).toHaveValue(write);
  send(input, '付款期限从什么时候起算？');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
  expect(api.calls.prompt[1]?.focus).toMatchObject({
    kind: 'canvas',
    readOnly: true,
  });
  expect(api.calls.persistence).toHaveLength(0);
});

it('clears draft-only recents and isolates workspaces with no configured model', async () => {
  const { api, document, view } = await setup({
    configured: false,
    scenario: 'combined',
  });
  const title = document.disputes!.find(
    ({ id }) => id === paymentDisputeId,
  )!.title;
  await card(title);
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  await selectConversation('选择讨论对象', /争议 · 实付金额与合同/);
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '不应跨工作区保留的草稿' } });
  expect(screen.getByRole('button', { name: '清空会话' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '清空会话' }));
  expect(input).toHaveValue('');
  const history = await openConversationMenu('最近对话');
  expect(history).toHaveTextContent('还没有对话或草稿');
  fireEvent.keyDown(history, { key: 'Escape' });
  await waitFor(() => expect(history).not.toBeInTheDocument());
  await selectConversation('选择讨论对象', /争议 · 实付金额与合同/);
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: '另一个本地草稿' } });
  view.rerender(
    <AiConfigurationProvider>
      <EditorScreen rootPath="/models/other" />
    </AiConfigurationProvider>,
  );
  const next = await screen.findByRole('textbox', { name: '业务场景' });
  expect(next).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: '展开对话' }));
  expect(await openConversationMenu('最近对话')).toHaveTextContent(
    '还没有对话或草稿',
  );
  expect(api.calls.prompt).toHaveLength(0);
  expect(api.calls.persistence).toHaveLength(0);
});

it('returns an unsuccessful ordinary turn to its own draft after switching flows', async () => {
  const { api } = await setup({
    scenario: 'combined',
    prepare(document) {
      document.journeys = [
        ...(document.journeys ?? []),
        {
          type: 'journey',
          id: 'conversation-target-journey',
          title: '对话回访旅程',
          rootStoryId: directOrderId,
          prerequisiteBindings: [],
          roleBindings: [],
        },
      ];
    },
  });
  const prompt = api.agent.prompt;
  let fail!: () => void;
  api.agent.prompt = async (input) => {
    await prompt(input);
    return new Promise((resolve) => {
      fail = () => resolve({ success: false, error: '访谈连接中断' });
    });
  };
  await card();
  const input = screen.getByRole('textbox', { name: '业务场景' });
  send(input, '请解释付款申请凭证');
  await waitFor(() => expect(fail).toBeDefined());
  const otherFlow = await screen.findByRole('button', {
    name: /对话回访旅程.*幕/,
    pressed: false,
  });
  fireEvent.click(otherFlow);
  fireEvent.change(input, { target: { value: '旅程草稿' } });
  await act(async () => fail());
  expect(input).toHaveValue('旅程草稿');
  await selectConversation(
    '最近对话',
    /直接签约.*第 2 步.*草稿 · 请解释付款申请凭证/,
  );
  expect(input).toHaveValue('请解释付款申请凭证');
  await selectConversation('最近对话', /对话回访旅程.*旅程草稿/);
  expect(input).toHaveValue('旅程草稿');
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.persistence).toHaveLength(0);
});

it('Q02 Q03 Q05 Q07 replaces questions once, scopes read-only mode and never falls back after silence', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  const next = '如果延后一天，何时截止？';
  api.agent.prompt = async (request) => {
    const result = await prompt(request);
    const question =
      request.focus?.kind === 'canvas' && request.focus.storyQuestion;
    assert(question && request.turnId);
    return {
      ...result,
      events: [
        {
          type: 'assistant-message',
          done: true,
          parts: [{ type: 'text', text: '本次核对完成。' }],
        },
      ],
      storyAnswerSource: { ...question, source: question.origin },
      ...(api.calls.prompt.length === 1 && {
        followUps: {
          requestId: request.turnId,
          revision: question.revision,
          items: [
            { topic: 'source', question: request.text },
            { topic: 'what_if', question: next },
          ],
        },
      }),
    };
  };
  await card(payment);
  fireEvent.keyDown(window, { key: 'l', metaKey: true });
  const input = screen.getByRole('textbox', { name: '业务场景' });
  const group = () => screen.queryByRole('group', { name: '建议问题' });
  const mode = () => screen.getByRole('radio', { name: '只读提问' });
  const initial = await screen.findByRole('group', { name: '建议问题' });
  expect(within(initial).getAllByRole('button').length).toBeLessThanOrEqual(3);
  expect(api.calls.prompt).toHaveLength(0);
  const first = within(initial).getByRole('button', {
    name: '这些字段来自哪里？',
  });
  fireEvent.click(first);
  fireEvent.click(first);
  const follow = await screen.findByRole('button', { name: next });
  expect(api.calls.prompt).toHaveLength(1);
  expect(api.calls.prompt[0]?.text).toBe('这些字段来自哪里？');
  expect(mode()).toBeChecked();
  expect(within(group()!).getAllByRole('button')).toHaveLength(1);
  fireEvent.change(input, { target: { value: '保留这句话' } });
  expect(group()).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '分析 / 修改模型' }));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
  fireEvent.change(input, { target: { value: '独立的建模草稿' } });
  fireEvent.click(mode());
  expect(input).toHaveValue('保留这句话');
  await card(delivery);
  expect(mode()).not.toBeChecked();
  fireEvent.click(follow);
  expect(api.calls.prompt).toHaveLength(1);
  await card(payment);
  expect(mode()).toBeChecked();
  expect(input).toHaveValue('保留这句话');
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.click(await screen.findByRole('button', { name: next }));
  await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
  expect(api.calls.prompt[1]).toMatchObject({
    text: next,
    focus: {
      kind: 'canvas',
      readOnly: true,
      previousStoryTurnId: api.calls.prompt[0]?.turnId,
    },
  });
  await waitFor(() =>
    expect(screen.getAllByText('本次核对完成。')).toHaveLength(2),
  );
  expect(group()).toBeNull();
  send(input, '继续核对');
  await waitFor(() => expect(api.calls.prompt).toHaveLength(3));
  expect(api.calls.prompt[2]?.focus).toMatchObject({
    kind: 'canvas',
    readOnly: true,
  });
  expect(api.calls.persistence).toHaveLength(0);
});

it('Q11 shows only validated clarification questions and leaves approval to the user', async () => {
  const { api } = await setup();
  const prompt = api.agent.prompt;
  const question = '起算时间有什么依据？';
  api.agent.prompt = async (input) => {
    const result = await prompt(input);
    const reviewProposal = proposal(input, {
      kind: 'clarify',
      known: ['36'],
      unresolved: ['单位', '工作日历'],
      question: '36 的单位是什么？',
    });
    return {
      ...result,
      reviewProposal,
      followUps: {
        requestId: reviewProposal.requestId,
        revision: reviewProposal.revision,
        items: [{ topic: 'evidence', question }],
      },
    };
  };
  const input = await discuss();
  send(input, '改成 36');
  const action = await screen.findByRole('button', { name: question });
  expect(confirmation()).toBeNull();
  expect(input).toHaveValue('');
  fireEvent.click(action);
  await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
  expect(api.calls.prompt[1]).toMatchObject({
    text: question,
    focus: { readOnly: true, reviewDiscussion: { context: ['改成 36'] } },
  });
  expect(screen.queryByRole('button', { name: question })).toBeNull();
  expect(api.calls.persistence).toHaveLength(0);
});
