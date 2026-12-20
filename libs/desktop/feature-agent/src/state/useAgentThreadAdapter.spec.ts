import { renderHook } from '@testing-library/react';
import { MessageNotSentError } from '@evidence/desktop-ui-chat';
import { expect, it, vi } from 'vitest';
import {
  convertMessage,
  useAgentThreadAdapter,
  type AgentThreadOptions,
} from './useAgentThreadAdapter';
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
  const message: Parameters<NonNullable<typeof result.current.onNew>>[0] = {
    role: 'user',
    createdAt: new Date(0),
    metadata: { custom: {} },
    attachments: [],
    parentId: null,
    sourceId: null,
    runConfig: undefined,
    content: [{ type: 'text', text: '确认修改' }],
  };
  await expect(result.current.onNew!(message)).rejects.toBeInstanceOf(
    MessageNotSentError,
  );
  rerender({ ...options, activeFocus: focus, sendReview });
  await expect(result.current.onNew!(message)).rejects.toBeInstanceOf(
    MessageNotSentError,
  );
  expect(result.current.onReload).toBeUndefined();
  expect(send).not.toHaveBeenCalled();
  expect(sendReview).not.toHaveBeenCalled();
  expect(dispatchIntent).not.toHaveBeenCalled();
});
