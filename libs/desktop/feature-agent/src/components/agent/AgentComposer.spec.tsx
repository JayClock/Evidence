import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import { createRef, StrictMode, type ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import { AgentComposer } from './AgentComposer';

function sketch(
  ready: boolean,
  start: (text: string) => Promise<boolean>,
  overrides?: Partial<ComponentProps<typeof AgentComposer>>,
) {
  return (
    <StrictMode>
      <AgentComposer
        agent={{
          messages: [],
          running: false,
          stop: vi.fn(),
          stopError: null,
          focusByMessageId: new Map(),
        }}
        modelActionsBlocked={false}
        activeFocus={{ kind: 'canvas' }}
        suggestions={[]}
        dispatchIntent={vi.fn()}
        retryLastTurn={vi.fn()}
        commandBarRef={createRef()}
        renderDock={(_, content) => content}
        label="全局画布"
        emptyModel
        threadOpen={false}
        openCanvasAi={vi.fn()}
        expandConversation={vi.fn()}
        closeCanvasAi={vi.fn()}
        focusComposer={vi.fn()}
        error={null}
        checkpoints={{
          history: [],
          latest: undefined,
          canRevert: false,
          revert: vi.fn(),
          restore: vi.fn(),
        }}
        onOpenStory={vi.fn()}
        initialPrompt="导入材料"
        ready={ready}
        startImportedSketch={start}
        {...overrides}
      />
    </StrictMode>
  );
}

it('edits only questions from the active subject and restores its draft without sending', () => {
  const sendReview = vi.fn();
  const onReviewDraftEdit = vi.fn();
  const view = (reviewScope: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      reviewScope,
      sendReview,
      onReviewDraftEdit,
      agent: {
        running: false,
        stop: vi.fn(),
        stopError: null,
        focusByMessageId: new Map(),
        messages: [
          {
            id: 't:user',
            role: 'user',
            content: '原来的问题',
            metadata: { custom: { composerScope: '付款' } },
          },
          { id: 't', role: 'assistant', content: '原来的回复' },
        ],
      },
    });
  const { rerender } = render(view('付款'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '我的草稿' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑问题' }));
  expect(input).toHaveValue('原来的问题');
  expect(onReviewDraftEdit).toHaveBeenLastCalledWith('原来的问题');
  expect(screen.getByText('原来的回复')).toBeVisible();
  rerender(view('交付'));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
  expect(screen.queryByRole('button', { name: '恢复原草稿' })).toBeNull();
  rerender(view('付款'));
  fireEvent.click(screen.getByRole('button', { name: '恢复原草稿' }));
  expect(input).toHaveValue('我的草稿');
  expect(sendReview).not.toHaveBeenCalled();
});

it('keeps receipt actions tied to the original revision across collapse and hides glossary tool data', async () => {
  const expandConversation = vi.fn();
  const onReview = vi.fn();
  const onLocate = vi.fn();
  const view = (threadOpen: boolean, revision: number, glossary = false) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen,
      expandConversation,
      modelingContext: { revision, onReview, onLocate },
      agent: {
        running: false,
        stop: vi.fn(),
        stopError: null,
        focusByMessageId: new Map(),
        messages: [
          {
            id: 'draft',
            role: 'assistant',
            status: { type: 'complete', reason: 'stop' },
            metadata: glossary
              ? { custom: { readOnlyContextId: 'term' } }
              : undefined,
            content: [
              {
                type: 'tool-call',
                toolCallId: 'facts',
                toolName: 'get_modeling_bootstrap_context',
                args: {},
                result: { matches: [] },
              },
              {
                type: 'tool-call',
                toolCallId: 'write',
                toolName: 'upsert_stories',
                args: {
                  stories: [
                    {
                      kind: 'fulfillment',
                      story: { id: 'sale', title: '签约' },
                    },
                  ],
                },
                result: {
                  revision: 2,
                  saveStatus: 'saved',
                  checkStatus: 'no-blockers',
                  rehearsals: [
                    {
                      storyId: 'sale',
                      kind: 'offline-replay',
                      documentRevision: 2,
                      totalSteps: 2,
                    },
                  ],
                  pendingReview: {
                    assumptions: [
                      {
                        id: 'deadline',
                        topic: '确认交货期限',
                        currentChoice: '周五',
                      },
                    ],
                    disputes: [],
                  },
                },
              },
              { type: 'text', text: '请核对交付日期。' },
            ],
          },
        ],
      },
    });
  const { rerender } = render(view(false, 2));
  fireEvent.click(
    screen.getByRole('button', { name: /1 项待确认.*展开建模进展/ }),
  );
  expect(expandConversation).toHaveBeenCalledOnce();
  rerender(view(true, 2));
  expect(
    await screen.findByRole('button', { name: /技术详情/, expanded: false }),
  ).toBeVisible();
  const receipt = screen.getByRole('list', { name: '本轮执行结果' });
  expect(receipt).toHaveTextContent('模型已保存');
  expect(receipt).toHaveTextContent('1 个故事已完成离线回放');
  expect(receipt).toHaveTextContent('静态检查 · 未发现阻塞');
  fireEvent.click(screen.getByRole('button', { name: '去审阅' }));
  expect(onReview).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'assumption', id: 'deadline' }),
  );
  const history = screen.getByText(/建模过程 ·/);
  fireEvent.click(history);
  expect(history.closest('details')).toHaveAttribute('open');
  rerender(view(true, 3));
  expect(screen.queryByRole('button', { name: '去审阅' })).toBeNull();
  expect(screen.queryByRole('button', { name: '查看故事' })).toBeNull();
  expect(
    screen.getByRole('region', { name: '建模进展' }),
  ).not.toHaveTextContent('确认交货期限');
  rerender(view(true, 3, true));
  expect(screen.queryByRole('region', { name: '建模进展' })).toBeNull();
  expect(screen.queryByText(/技术详情/)).toBeNull();
});

it('preserves the reading viewport and counts uncapped modeling text across collapse', () => {
  const start = vi.fn();
  const view = (threadOpen: boolean) => sketch(false, start, { threadOpen });
  const { container, rerender } = render(view(true));
  const viewport = container.querySelector<HTMLElement>(
    '[data-slot="aui_thread-viewport"]',
  )!;
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '稿'.repeat(701) } });
  expect(screen.getByText('701 字')).toBeVisible();
  expect(screen.getByRole('button', { name: '发送' })).toBeEnabled();
  viewport.scrollTop = 40;
  fireEvent.scroll(viewport);
  rerender(view(false));
  rerender(view(true));
  expect(container.querySelector('[data-slot="aui_thread-viewport"]')).toBe(
    viewport,
  );
  expect(viewport.scrollTop).toBe(40);
  expect(input).toHaveValue('稿'.repeat(701));
});

const proposal = {
  messageId: 'discuss',
  changes: ['为每批收货增加验收凭证'],
  impact: '仅涉及收货环节。\n保留现有对账规则。',
};

function guidedAgent(running = false) {
  const messages: ThreadMessageLike[] = [
    { id: 'discuss:user', role: 'user', content: '补充验收条件' },
    {
      id: 'discuss',
      role: 'assistant',
      status: running
        ? { type: 'running' }
        : { type: 'complete', reason: 'stop' },
      content: [
        { type: 'text', text: '我建议按批次验收。\n' },
        { type: 'text', text: '```evidence-' },
        {
          type: 'text',
          text: 'guidance\n{"changes":["隐藏原始变更"],"impact":"隐藏原始影响"}\n```',
        },
      ],
    },
  ];
  return {
    messages,
    running,
    stop: vi.fn(),
    stopError: null,
    focusByMessageId: new Map<string, AgentTurnFocus>([
      ['discuss:user', { kind: 'canvas', guidedModeling: 'discuss' }],
    ]),
  };
}

it('confirms only from the settled reply with an idle, empty composer and copies only its prose', async () => {
  const onConfirm = vi.fn();
  const writeText = vi.fn(async () => undefined);
  const agent = guidedAgent();
  const view = (overrides?: Partial<ComponentProps<typeof AgentComposer>>) =>
    sketch(false, vi.fn(), {
      agent,
      guided: { proposal, onConfirm, onDecline: vi.fn() },
      initialPrompt: undefined,
      threadOpen: true,
      renderDock: (_, content, { modeling }) => (
        <>
          {content}
          {modeling}
        </>
      ),
      renderModeling: (hasDraft, prefill) => (
        <button
          type="button"
          disabled={hasDraft}
          onClick={() => prefill('起草范围：')}
        >
          起草范围
        </button>
      ),
      ...overrides,
    });
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  try {
    const { rerender } = render(view());
    const input = screen.getByPlaceholderText('回答问题，或补充业务细节…');
    const answer = screen
      .getByText('我建议按批次验收。')
      .closest<HTMLElement>('[data-role="assistant"]')!;
    const confirm = within(answer).getByRole('button', { name: '确认并更新' });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(answer).not.toHaveTextContent(/evidence-guidance|隐藏原始/);
    fireEvent.click(within(answer).getByRole('button', { name: '复制' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('我建议按批次验收。'),
    );
    expect(within(answer).getByText('需要确认 · 尚未修改')).toBeVisible();
    expect(
      within(answer).getByRole('button', { name: '保留原约定' }),
    ).toBeEnabled();
    const change = within(answer).getByText(proposal.changes[0]);
    expect(change).toBeVisible();
    expect(within(answer).getByText(/仅涉及收货环节/)).toBeVisible();
    expect(within(answer).getByText(/仅涉及收货环节/).textContent).toContain(
      proposal.impact,
    );

    fireEvent.click(screen.getByRole('button', { name: '起草范围' }));
    expect(input).toHaveValue('起草范围：');
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.compositionStart(input);
    expect(confirm).toBeDisabled();
    fireEvent.compositionEnd(input);
    rerender(view({ modelActionsBlocked: true }));
    expect(confirm).toBeDisabled();
    rerender(view({ agent: { ...agent, running: true } }));
    expect(confirm).toBeDisabled();
    rerender(view());
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(
      '确认并更新：\n为每批收货增加验收凭证\n影响范围：仅涉及收货环节。\n保留现有对账规则。',
    );

    rerender(
      view({
        agent: {
          ...agent,
          messages: [
            ...agent.messages,
            { id: 'next:user', role: 'user', content: '继续讨论' },
            {
              id: 'next',
              role: 'assistant',
              content: '本轮未完成。',
              status: { type: 'incomplete', reason: 'cancelled' },
            },
          ],
        },
      }),
    );
    expect(screen.queryByRole('button', { name: '确认并更新' })).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  { top: 100, expected: 160 },
  { top: 40, expected: 40 },
])(
  'reveals the settled proposal while respecting a viewport initially at $top',
  async ({ top, expected }) => {
    const onConfirm = vi.fn();
    const view = (running: boolean) =>
      sketch(false, vi.fn(), {
        agent: guidedAgent(running),
        initialPrompt: undefined,
        threadOpen: true,
        guided: {
          onConfirm,
          onDecline: vi.fn(),
          proposal: running ? undefined : proposal,
        },
      });
    const { container, rerender } = render(view(true));
    const viewport = container.querySelector<HTMLElement>(
      '[data-slot="aui_thread-viewport"]',
    )!;
    Object.defineProperties(viewport, {
      clientHeight: { value: 200 },
      scrollHeight: {
        get: () => (viewport.textContent?.includes('尚未修改') ? 360 : 300),
      },
      scrollTo: {
        value: ({ top }: ScrollToOptions) => {
          viewport.scrollTop = Math.min(
            top ?? 0,
            viewport.scrollHeight - viewport.clientHeight,
          );
        },
      },
    });
    await act(async () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      requestAnimationFrame(() => resolve());
      await promise;
    });
    viewport.scrollTop = 100;
    fireEvent.scroll(viewport);
    viewport.scrollTop = top;
    fireEvent.scroll(viewport);

    rerender(view(false));
    expect(screen.getByRole('button', { name: '确认并更新' })).toBeVisible();
    await act(async () => {
      await Promise.resolve();
    });
    expect(viewport.scrollTop).toBe(expected);
  },
);

it('does not overwrite a draft edited before the model becomes ready', async () => {
  const start = vi.fn(async () => true);
  const { rerender } = render(sketch(false, start));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  expect(input).toHaveValue('导入材料');
  fireEvent.change(input, { target: { value: '新材料' } });
  rerender(sketch(true, start));
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  expect(start).not.toHaveBeenCalled();
  expect(input).toHaveValue('新材料');
});

it('submits the imported draft once and preserves input typed during the request', async () => {
  let finish!: (submitted: boolean) => void;
  const pending = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const start = vi.fn(() => pending);
  const { rerender } = render(sketch(true, start));
  await waitFor(() => expect(start).toHaveBeenCalledWith('导入材料'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '下一问' } });
  rerender(sketch(false, start));
  await act(async () => finish(true));
  rerender(sketch(true, start));
  expect(input).toHaveValue('下一问');
  expect(start).toHaveBeenCalledTimes(1);
});

it('keeps identical handwritten text separate from a controlled selection', async () => {
  const dispatchIntent = vi.fn(async () => true);
  const onQuestion = vi.fn(async () => undefined);
  render(
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      dispatchIntent,
      onQuestion,
      suggestions: [{ id: 'once', question: '核对合同？' }],
    }),
  );
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.compositionStart(input);
  expect(screen.queryByRole('group', { name: '建议问题' })).toBeNull();
  fireEvent.compositionEnd(input);
  fireEvent.change(input, { target: { value: '核对合同？' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() =>
    expect(dispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: { kind: 'canvas' },
      prompt: '核对合同？',
    }),
  );
  expect(onQuestion).not.toHaveBeenCalled();
  const button = await screen.findByRole('button', { name: '核对合同？' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(onQuestion).toHaveBeenCalledExactlyOnceWith('once');
  expect(dispatchIntent).toHaveBeenCalledTimes(1);
});

it('A01 restores each glossary draft after cancelling and returns to the previous composer', async () => {
  const dispatchIntent = vi.fn(async () => true);
  const send = vi.fn(async () => true);
  const focus = {
    kind: 'entities',
    nodeIds: ['purchaser', 'buyer'],
    readOnly: true,
  } as const;
  const readOnlyQuestion = { focus, enabled: true, send };
  const dismiss = vi.fn();
  const start = vi.fn(async () => true);
  const editor = (draftScope?: string, seed?: { text: string }) =>
    sketch(true, start, {
      initialPrompt: undefined,
      threadOpen: true,
      dispatchIntent,
      draftScope,
      ...(draftScope && {
        activeFocus: focus,
        composerDraft: seed,
        readOnlyQuestion,
        onDismissFocus: dismiss,
      }),
    });
  const { rerender } = render(editor());
  const ordinaryInput = () => screen.getByRole('textbox', { name: '业务场景' });
  const glossaryInput = () => screen.getByRole('textbox', { name: '词典提问' });
  fireEvent.change(ordinaryInput(), { target: { value: '普通建模草稿' } });
  rerender(editor('enterprise', { text: '解释采购企业' }));
  expect(glossaryInput()).toHaveValue('解释采购企业');
  fireEvent.change(glossaryInput(), { target: { value: '修改后的解释问题' } });
  fireEvent.click(screen.getByRole('button', { name: '取消词典提问' }));
  expect(dismiss).toHaveBeenCalledOnce();
  rerender(editor());
  expect(ordinaryInput()).toHaveValue('普通建模草稿');
  rerender(editor('enterprise-and-buyer', { text: '辨析采购企业和采购方' }));
  expect(glossaryInput()).toHaveValue('辨析采购企业和采购方');
  rerender(editor('enterprise', { text: '解释采购企业' }));
  expect(glossaryInput()).toHaveValue('修改后的解释问题');
  expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(glossaryInput(), { key: 'Enter' });
  await waitFor(() =>
    expect(send).toHaveBeenCalledExactlyOnceWith('修改后的解释问题'),
  );
  expect(dispatchIntent).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
});

it('preserves a deliberately emptied glossary draft when revisiting the term', () => {
  const focus = {
    kind: 'entities',
    nodeIds: ['order'],
    readOnly: true,
  } as const;
  const view = (draftScope?: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      draftScope,
      ...(draftScope && {
        activeFocus: focus,
        composerDraft: { text: '请解释订单' },
        readOnlyQuestion: { focus, enabled: true, send: vi.fn() },
      }),
    });
  const { rerender } = render(view('order'));
  fireEvent.change(screen.getByRole('textbox', { name: '词典提问' }), {
    target: { value: '' },
  });
  rerender(view());
  rerender(view('order'));
  expect(screen.getByRole('textbox', { name: '词典提问' })).toHaveValue('');
  expect(screen.getByRole('button', { name: '发送' })).toBeDisabled();
});

it('keeps edited read-only history out of the modeling composer', () => {
  const dispatchIntent = vi.fn(async () => true);
  const retryLastTurn = vi.fn();
  const agent = {
    running: false,
    stop: vi.fn(),
    stopError: null,
    focusByMessageId: new Map([
      [
        'reply:user',
        {
          kind: 'canvas',
          readOnly: true,
          storyQuestion: {
            origin: { sequence: 2, storyId: 'order', stepId: 'bill' },
            flowId: 'journey',
            revision: 4,
          },
        } as const,
      ],
    ]),
    messages: [
      {
        id: 'reply:user',
        role: 'user' as const,
        content: '查一下付款依据',
        metadata: { custom: { composerScope: 'payment' } },
      },
      { id: 'reply', role: 'assistant' as const, content: '付款依据已找到' },
    ],
  };
  const view = (draftScope: string, readOnlyStoryScope?: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      agent,
      dispatchIntent,
      retryLastTurn,
      draftScope,
      readOnlyStoryScope,
    });
  const { rerender } = render(view('payment'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '修改付款方式的建模草稿' } });
  expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
  rerender(view('payment-read-only', 'payment'));
  expect(input).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: '编辑问题' }));
  expect(input).toHaveValue('查一下付款依据');
  fireEvent.change(input, { target: { value: '补充付款核对问题' } });
  rerender(view('delivery'));
  expect(input).toHaveValue('');
  rerender(view('payment'));
  expect(input).toHaveValue('修改付款方式的建模草稿');
  expect(screen.getByText('付款依据已找到')).toBeVisible();
  expect(screen.queryByRole('button', { name: '编辑问题' })).toBeNull();
  expect(screen.queryByRole('button', { name: '重新生成' })).toBeNull();
  expect(dispatchIntent).not.toHaveBeenCalled();
  expect(retryLastTurn).not.toHaveBeenCalled();
  rerender(view('payment-read-only', 'payment'));
  expect(input).toHaveValue('补充付款核对问题');
});

it('A01 preserves a review draft while the glossary owns the composer', () => {
  const sendReview = vi.fn();
  const focus = {
    kind: 'entities',
    nodeIds: ['purchaser'],
    readOnly: true,
  } as const;
  const common = { initialPrompt: undefined, threadOpen: true };
  const review = () =>
    sketch(false, vi.fn(), {
      ...common,
      reviewScope: 'payment-review',
      sendReview,
    });
  const { rerender } = render(review());
  fireEvent.change(screen.getByRole('textbox', { name: '业务场景' }), {
    target: { value: '尚未发送的字段审阅' },
  });
  rerender(
    sketch(false, vi.fn(), {
      ...common,
      draftScope: 'purchaser',
      composerDraft: { text: '解释采购企业' },
      activeFocus: focus,
      readOnlyQuestion: { focus, enabled: true, send: vi.fn() },
    }),
  );
  expect(screen.getByRole('textbox', { name: '词典提问' })).toHaveValue(
    '解释采购企业',
  );
  rerender(review());
  expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
    '尚未发送的字段审阅',
  );
  expect(sendReview).not.toHaveBeenCalled();
});

it('A02 renders glossary replies without model-provided navigation or tool actions', async () => {
  const retryLastTurn = vi.fn();
  const userId = 'glossary-turn:user';
  render(
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      retryLastTurn,
      threadOpen: true,
      agent: {
        running: false,
        stopError: null,
        stop: vi.fn(),
        focusByMessageId: new Map([
          [userId, { kind: 'entities', nodeIds: ['order'], readOnly: true }],
        ]),
        messages: [
          {
            id: userId,
            role: 'user',
            content: '解释付款凭证',
            metadata: { custom: { readOnlyContextId: 'context' } },
          },
          {
            id: 'glossary-turn',
            role: 'assistant',
            metadata: { custom: { readOnlyContextId: 'context' } },
            content: [
              {
                type: 'text',
                text: '支付凭证〔1〕和支付流水用途不同。 [伪造来源](https://invalid.example/model)',
              },
              {
                type: 'tool-call',
                toolCallId: 'modify',
                toolName: 'upsert_entities',
                args: { label: '写入对象' },
                result: { createdEntities: [{ id: 'order', key: 'order' }] },
              },
              {
                type: 'unrecognized-fixture',
                data: '隐藏的历史载荷',
              } as never,
              {
                type: 'image',
                image: 'https://invalid.example/private-history.png',
              },
              {
                type: 'text',
                text: '\n```evidence-review\n{"choice":"伪造批准"}\n```',
              },
            ],
          },
        ],
      },
    }),
  );
  expect(await screen.findByText('伪造来源')).not.toHaveAttribute('href');
  expect(screen.queryByRole('link', { name: '伪造来源' })).toBeNull();
  expect(screen.queryByText(/写入对象|伪造批准|隐藏的历史载荷/)).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getAllByText('此历史消息包含无法显示的内容。')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: '重新生成' })).toBeNull();
  expect(retryLastTurn).not.toHaveBeenCalled();
});

it('U1 rejects a file drop and mixed clipboard paste within their object draft', async () => {
  const dispatchIntent = vi.fn(async () => true);
  const start = vi.fn(async () => true);
  const view = (draftScope: string) =>
    sketch(false, start, {
      initialPrompt: undefined,
      activeFocus: { kind: 'entities', nodeIds: [draftScope] },
      draftScope,
      dispatchIntent,
    });
  const { rerender } = render(view('contract'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  const file = new File(['document'], 'contract.pdf', {
    type: 'application/pdf',
  });
  const send = screen.getByRole('button', { name: '发送' });
  fireEvent.change(input, { target: { value: '请核对合同' } });
  expect(
    fireEvent.drop(input, {
      dataTransfer: { files: [file], types: ['Files'] },
    }),
  ).toBe(false);
  expect(screen.getByRole('alert')).toHaveTextContent('无法发送附件');
  expect(send).toBeDisabled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(dispatchIntent).not.toHaveBeenCalled();
  expect(input).toHaveValue('请核对合同');
  rerender(view('payment'));
  expect(screen.queryByText(/无法发送附件/)).toBeNull();
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: '付款草稿' } });
  fireEvent.drop(input, {
    dataTransfer: {
      files: [file],
      types: ['Files'],
    },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('无法发送附件');
  expect(send).toBeDisabled();
  rerender(view('contract'));
  expect(input).toHaveValue('请核对合同');
  expect(screen.getByRole('alert')).toHaveTextContent('无法发送附件');
  expect(send).toBeDisabled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(dispatchIntent).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '忽略附件' }));
  expect(
    fireEvent.paste(input, {
      clipboardData: {
        files: [],
        items: [{ kind: 'file' }, { kind: 'string' }],
      },
    }),
  ).toBe(false);
  expect(send).toBeDisabled();
  expect(input).toHaveValue('请核对合同');
  fireEvent.click(screen.getByRole('button', { name: '忽略附件' }));
  fireEvent.click(send);
  await waitFor(() =>
    expect(dispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: { kind: 'entities', nodeIds: ['contract'] },
      prompt: '请核对合同',
    }),
  );
  rerender(view('payment'));
  expect(input).toHaveValue('付款草稿');
  expect(send).toBeDisabled();
});

it('U1 blocks imported material auto-send for the canvas draft, even after dismissing its rejection', async () => {
  const start = vi.fn(async () => true);
  const { rerender } = render(sketch(false, start));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  expect(input).toHaveValue('导入材料');
  fireEvent.drop(input, {
    dataTransfer: {
      files: [new File(['pdf'], 'contract.pdf', { type: 'application/pdf' })],
      types: ['Files'],
    },
  });
  vi.useFakeTimers();
  try {
    rerender(sketch(true, start));
    await act(() => vi.runOnlyPendingTimersAsync());
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '忽略附件' }));
    await act(() => vi.runOnlyPendingTimersAsync());
    expect(start).not.toHaveBeenCalled();
    expect(input).toHaveValue('导入材料');
    expect(screen.getByRole('button', { name: '发送' })).toBeEnabled();
  } finally {
    vi.useRealTimers();
  }
});

it('U1 clears rejected materials and text in every scope with the conversation', async () => {
  const dispatchIntent = vi.fn(async () => true);
  const view = (draftScope: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      threadOpen: true,
      draftScope,
      activeFocus: { kind: 'entities', nodeIds: [draftScope] },
      dispatchIntent,
      renderDock: (_id, content, { clearDrafts }) => (
        <>
          <button type="button" onClick={clearDrafts}>
            清空会话
          </button>
          {content}
        </>
      ),
    });
  const { rerender } = render(view('contract'));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  for (const scope of ['contract', 'payment']) {
    rerender(view(scope));
    fireEvent.change(input, { target: { value: scope } });
    fireEvent.drop(input, {
      dataTransfer: {
        files: [new File(['pdf'], 'contract.pdf', { type: 'application/pdf' })],
        types: ['Files'],
      },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('无法发送附件');
  }
  fireEvent.click(screen.getByRole('button', { name: '清空会话' }));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('alert')).toBeNull();
  rerender(view('contract'));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.change(input, { target: { value: '新合同问题' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() =>
    expect(dispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: { kind: 'entities', nodeIds: ['contract'] },
      prompt: '新合同问题',
    }),
  );
});

it('U1 restores a failed global draft after switching to a new transient draft', async () => {
  let finish: (sent: boolean) => void = () => undefined;
  const pending = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const dispatchIntent = vi.fn(() => pending);
  const view = (transientDraftScope?: string) =>
    sketch(false, vi.fn(), {
      initialPrompt: undefined,
      draftScope: transientDraftScope,
      transientDraftScope,
      dispatchIntent,
    });
  const { rerender } = render(view());
  const input = screen.getByRole('textbox', { name: '业务场景' });
  fireEvent.change(input, { target: { value: '全局待重试内容' } });
  fireEvent.click(screen.getByRole('button', { name: '发送' }));
  await waitFor(() => expect(dispatchIntent).toHaveBeenCalledOnce());
  rerender(view('story-comments'));
  fireEvent.change(input, { target: { value: '暂存审阅内容' } });
  await act(async () => finish(false));
  expect(input).toHaveValue('暂存审阅内容');
  rerender(view());
  expect(input).toHaveValue('全局待重试内容');
});

it('U1 never starts imported material in another object draft with identical text', async () => {
  const start = vi.fn(async () => true);
  const { rerender } = render(sketch(false, start));
  const input = screen.getByRole('textbox', { name: '业务场景' });
  rerender(
    sketch(true, start, {
      draftScope: 'contract',
      activeFocus: { kind: 'entities', nodeIds: ['contract'] },
    }),
  );
  fireEvent.change(input, { target: { value: '导入材料' } });
  await act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }),
  );
  expect(start).not.toHaveBeenCalled();
  rerender(sketch(true, start));
  await waitFor(() =>
    expect(start).toHaveBeenCalledExactlyOnceWith('导入材料'),
  );
  rerender(
    sketch(true, start, {
      draftScope: 'contract',
      activeFocus: { kind: 'entities', nodeIds: ['contract'] },
    }),
  );
  expect(input).toHaveValue('导入材料');
});

it.each([
  [
    'submitted review',
    {
      kind: 'canvas',
      reviewRequest: { kind: 'dispute', disputeId: 'mismatch' },
    },
  ],
  [
    'direct field review without a submission revision',
    {
      kind: 'canvas',
      storyReviewFocus: {
        flowId: 'journey',
        comments: [
          {
            storyId: 'order',
            stepId: 'bill',
            stepSequence: 2,
            workObjectRef: 'payment',
            fieldName: 'total',
            comment: '核对付款金额',
          },
        ],
      },
    },
  ],
  [
    'read-only story question',
    {
      kind: 'canvas',
      readOnly: true,
      storyQuestion: {
        origin: { sequence: 2, storyId: 'order', stepId: 'bill' },
        flowId: 'journey',
        revision: 4,
      },
    },
  ],
] as const)(
  'U1 preserves errors and hides all recovery actions for a %s',
  (_label, focus) => {
    const retryLastTurn = vi.fn();
    render(
      sketch(false, vi.fn(), {
        initialPrompt: undefined,
        threadOpen: true,
        retryLastTurn,
        agent: {
          running: false,
          stopError: null,
          stop: vi.fn(),
          focusByMessageId: new Map([['review:user', focus]]),
          messages: [
            { id: 'review:user', role: 'user', content: '已提交的修改意见' },
            {
              id: 'review',
              role: 'assistant',
              content: '已收到意见',
              status: {
                type: 'incomplete',
                reason: 'error',
                error: '意见回执中断',
              },
            },
          ],
        },
      }),
    );
    expect(screen.getByText('意见回执中断')).toBeVisible();
    for (const label of ['继续', '重试', '重新生成', '继续生成', '编辑问题']) {
      expect(screen.queryByText(label, { exact: true })).toBeNull();
    }
    expect(retryLastTurn).not.toHaveBeenCalled();
  },
);

it('A02 keeps offline glossary drafts editable while preventing send', () => {
  const send = vi.fn();
  const focus = {
    kind: 'entities',
    nodeIds: ['purchaser'],
    readOnly: true,
  } as const;
  render(
    sketch(false, vi.fn(), {
      activeFocus: focus,
      aiConfigured: false,
      composerDraft: { text: '解释采购企业' },
      draftScope: 'enterprise',
      initialPrompt: undefined,
      readOnlyQuestion: { focus, enabled: true, send },
      threadOpen: true,
    }),
  );
  const input = screen.getByRole('textbox', { name: '词典提问' });
  fireEvent.change(input, { target: { value: '确认修改' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(input).toHaveValue('确认修改');
  expect(screen.getByRole('button', { name: '发送' })).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
});
