import { renderHook } from '@testing-library/react';
import {
  MessageNotSentError,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import { assert, expect, it, vi } from 'vitest';
import {
  convertMessage,
  useAgentThreadAdapter,
  type AgentThreadOptions,
} from './useAgentThreadAdapter';

const outgoing: Parameters<ExternalThreadAdapter['onNew']>[0] = {
  role: 'user',
  createdAt: new Date(0),
  metadata: { custom: {} },
  attachments: [],
  parentId: null,
  sourceId: null,
  runConfig: undefined,
  content: [{ type: 'text', text: '确认修改' }],
};

it('Q09 hides split, duplicate and unfinished trailers in the same visible message used for copy', () => {
  const fence = '```evidence-story\n{"followUps":[{}]}\n```';
  for (let offset = 1; offset <= fence.length; offset++) {
    const partial = fence.slice(0, offset);
    expect(
      convertMessage({ role: 'assistant', content: '正文\n' + partial }, true)
        .content,
    ).toBe('正文');
    const message = convertMessage(
      {
        role: 'assistant',
        content: [
          { type: 'text', text: '正文\n' + partial },
          { type: 'text', text: fence.slice(offset) + fence },
        ],
      },
      true,
    );
    expect(message.content).toEqual([
      { type: 'text', text: '正文\n' },
      { type: 'text', text: '' },
    ]);
  }
  expect(convertMessage({ role: 'user', content: fence }, true).content).toBe(
    fence,
  );
  expect(
    convertMessage(
      { role: 'assistant', content: '正文\n```story-suggestions\n[]\n```' },
      false,
    ).content,
  ).toBe('正文');
});

it('hides proposed metadata at every streamed split and omits repeated blocks on settlement', () => {
  const fence =
    '```evidence-guidance\n{"changes":["增加验收凭证"],"impact":"只调整收货"}\n```';
  const prose = '先核对凭证。';
  for (let offset = 1; offset <= fence.length; offset++) {
    const partial = fence.slice(0, offset);
    const streaming = convertMessage(
      {
        role: 'assistant',
        status: { type: 'running' },
        content: `${prose}\n${partial}`,
      },
      false,
      true,
    );
    expect(streaming.content).toBe(prose);
    const settled = convertMessage(
      {
        role: 'assistant',
        status: { type: 'complete', reason: 'stop' },
        content: [
          { type: 'text', text: `${prose}\n${partial}` },
          { type: 'text', text: `${fence.slice(offset)}\n${fence}` },
        ],
      },
      false,
      true,
    );
    expect(settled.content).toEqual([{ type: 'text', text: prose }]);
  }
  const literalCode = '返回格式\n```json\n{}\n```';
  expect(
    convertMessage({ role: 'assistant', content: literalCode }, false, true)
      .content,
  ).toBe(literalCode);
  expect(
    convertMessage({ role: 'assistant', content: fence }, false).content,
  ).toBe(fence);
});

it('A02 fails closed if glossary focus is replaced by a story or a review', async () => {
  const focus = {
    kind: 'entities',
    nodeIds: ['payment'],
    readOnly: true,
  } as const;
  const send = vi.fn(async () => true);
  const sendReview = vi.fn(async () => true);
  const dispatchIntent = vi.fn(async () => true);
  const retryLastTurn = vi.fn(async () => undefined);
  const options: AgentThreadOptions = {
    agent: {
      running: false,
      stop: vi.fn(),
      stopError: null,
      messages: [],
      focusByMessageId: new Map(),
    },
    activeFocus: { kind: 'canvas', readOnly: true },
    modelActionsBlocked: false,
    dispatchIntent,
    retryLastTurn,
    readOnlyQuestion: { focus, enabled: true, send },
  };
  const { result, rerender } = renderHook(useAgentThreadAdapter, {
    initialProps: options,
  });
  await expect(result.current.onNew(outgoing)).rejects.toBeInstanceOf(
    MessageNotSentError,
  );
  rerender({ ...options, activeFocus: focus, sendReview });
  await expect(result.current.onNew(outgoing)).rejects.toBeInstanceOf(
    MessageNotSentError,
  );
  expect(result.current.onReload).toBeUndefined();
  expect(send).not.toHaveBeenCalled();
  expect(sendReview).not.toHaveBeenCalled();
  expect(dispatchIntent).not.toHaveBeenCalled();
});

const glossyFocus = {
  kind: 'entities',
  nodeIds: ['payment'],
  readOnly: true,
} as const;
const reviewFocus = {
  kind: 'canvas',
  reviewRequest: { kind: 'dispute', disputeId: 'mismatch' },
} as const;

function materialOptions(): AgentThreadOptions {
  return {
    agent: {
      running: false,
      stop: vi.fn(),
      stopError: null,
      messages: [],
      focusByMessageId: new Map(),
    },
    modelActionsBlocked: false,
    activeFocus: { kind: 'canvas' },
    dispatchIntent: vi.fn(async () => true),
    retryLastTurn: vi.fn(async () => undefined),
  };
}

it('routes questions with read-only permissions and requires a mode change for a write', async () => {
  const options = { ...materialOptions(), readOnlyMode: true };
  const { result, rerender } = renderHook(useAgentThreadAdapter, {
    initialProps: options,
  });
  const write = {
    ...outgoing,
    content: [{ type: 'text' as const, text: '请把交付时限改为两天' }],
  };
  await expect(result.current.onNew(write)).rejects.toBeInstanceOf(
    MessageNotSentError,
  );
  expect(options.dispatchIntent).not.toHaveBeenCalled();
  expect(result.current.onReload).toBeUndefined();

  const prompt = '修改交付期限会影响哪些凭证？';
  await result.current.onNew({
    ...outgoing,
    content: [{ type: 'text', text: prompt }],
  });
  expect(options.dispatchIntent).toHaveBeenLastCalledWith({
    prompt,
    focus: options.activeFocus,
    readOnly: true,
    sketch: false,
  });

  rerender({ ...options, readOnlyMode: false });
  await result.current.onNew(write);
  expect(options.dispatchIntent).toHaveBeenLastCalledWith({
    prompt: '请把交付时限改为两天',
    focus: options.activeFocus,
  });
});

it.each(['modeling', 'review', 'glossary'] as const)(
  'U1 rejects mixed material and attachment-only sends before dispatch in %s',
  async (mode) => {
    const options = materialOptions();
    const send = vi.fn(async () => true);
    const sendReview = vi.fn(async () => true);
    if (mode === 'review') options.sendReview = sendReview;
    if (mode === 'glossary') {
      options.activeFocus = glossyFocus;
      options.readOnlyQuestion = { enabled: true, focus: glossyFocus, send };
    }
    const { result } = renderHook(() => useAgentThreadAdapter(options));
    const image = {
      type: 'image',
      image: 'data:image/png;base64,AA==',
    } as const;
    const attachment = {
      id: 'contract',
      type: 'document',
      name: 'contract.pdf',
      contentType: 'application/pdf',
      status: { type: 'complete' },
      content: [],
    } as const;
    const badMessages: Array<Parameters<ExternalThreadAdapter['onNew']>[0]> = [
      { ...outgoing, content: [...outgoing.content, image] as never },
      { ...outgoing, attachments: [attachment] as never },
      { ...outgoing, content: [], attachments: [attachment] as never },
    ];
    for (const message of badMessages) {
      await expect(result.current.onNew(message)).rejects.toThrow('材料未发送');
    }
    expect(options.dispatchIntent).not.toHaveBeenCalled();
    expect(sendReview).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    await result.current.onNew(outgoing);
    expect(
      mode === 'review'
        ? sendReview
        : mode === 'glossary'
          ? send
          : options.dispatchIntent,
    ).toHaveBeenCalledOnce();
  },
);

it('U1 turns unknown read-only history into a safe visible marker', () => {
  const options = materialOptions();
  const userId = 'glossary:user';
  const assistant: ThreadMessageLike = {
    id: 'glossary',
    role: 'assistant' as const,
    metadata: { custom: { readOnlyContextId: 'term' } },
    content: [
      { type: 'text' as const, text: '付款依据' },
      { type: 'unrecognized-fixture', data: 'private-tool-payload' } as never,
      {
        type: 'tool-call' as const,
        toolCallId: 'private-tool',
        toolName: 'upsert_entities',
        args: { secret: 'private-tool-payload' },
      },
    ],
  };
  options.agent = {
    ...options.agent,
    messages: [
      {
        id: userId,
        role: 'user',
        content: '付款依据？',
        metadata: { custom: { readOnlyContextId: 'term' } },
      },
      assistant,
    ],
    focusByMessageId: new Map([[userId, glossyFocus]]),
  };
  const { result } = renderHook(() => useAgentThreadAdapter(options));
  const converted = result.current.convertMessage?.(assistant, 0);
  expect(converted?.content).toEqual([
    { type: 'text', text: '付款依据' },
    { type: 'data-evidence-unsupported-content', data: null },
  ]);
});

it('U1 rejects direct replay of glossary and story questions and a submitted review from an ordinary composer', async () => {
  const options = materialOptions();
  options.agent = {
    ...options.agent,
    messages: [
      { role: 'user', id: 'ordinary:user', content: '原建模问题' },
      { role: 'assistant', id: 'ordinary', content: '回答' },
      {
        role: 'user',
        id: 'glossary:user',
        content: '原词条',
        metadata: { custom: { readOnlyContextId: 'term' } },
      },
      { role: 'assistant', id: 'glossary', content: '解释' },
      { role: 'user', id: 'story:user', content: '付款依据？' },
      { role: 'assistant', id: 'story', content: '付款凭证' },
      { role: 'user', id: 'review:user', content: '已提交的审阅意见' },
      { role: 'assistant', id: 'review', content: '回执' },
      { role: 'user', id: 'direct:user', content: '字段修订原话' },
      { role: 'assistant', id: 'direct', content: '字段修订回执' },
    ],
    focusByMessageId: new Map<string, AgentThreadOptions['activeFocus']>([
      ['glossary:user', glossyFocus],
      [
        'story:user',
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
      ['review:user', reviewFocus],
      [
        'direct:user',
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
                comment: '字段修订原话',
              },
            ],
          },
        },
      ],
    ]),
  };
  const { result } = renderHook(() => useAgentThreadAdapter(options));
  const { onReload } = result.current;
  assert(onReload);
  for (const parentId of [
    'glossary:user',
    'story:user',
    'review:user',
    'direct:user',
    'stale:user',
    null,
  ]) {
    await onReload(parentId, {
      parentId,
      sourceId: null,
      runConfig: {},
    });
  }
  for (const sourceId of ['glossary', 'story', 'review', 'direct']) {
    await onReload('ordinary:user', {
      parentId: 'ordinary:user',
      sourceId,
      runConfig: {},
    });
  }
  expect(result.current.onResume).toBeUndefined();
  expect(options.retryLastTurn).not.toHaveBeenCalled();
  await onReload('ordinary:user', {
    parentId: 'ordinary:user',
    sourceId: 'ordinary',
    runConfig: {},
  });
  expect(options.retryLastTurn).toHaveBeenCalledExactlyOnceWith(
    'ordinary:user',
  );
});
