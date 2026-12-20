import { act, renderHook } from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import type {
  AgentPromptResult,
  AgentTurnFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { useAgentConversation } from './useAgentConversation';

const root = '/models/procurement';
const holdPrompt = () => {
  let resolve = (_result: AgentPromptResult): void => undefined;
  const promise = new Promise<AgentPromptResult>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
};

describe('useAgentConversation', () => {
  it('keeps the focus of each turn and shows the original text of a sketch', async () => {
    const api = installDesktopApi();
    const execute = vi.fn(async () => ({ success: true as const }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute),
    );
    const canvas: AgentTurnFocus = { kind: 'canvas' };
    const relationship: AgentTurnFocus = {
      kind: 'relationship',
      edgeId: 'payment-reference',
      readOnly: true,
    };
    await act(() => result.current.submit(' 采购订单 ', canvas, '起草：'));
    await act(() => result.current.submit('核对付款关系', relationship));

    const userMessages = result.current.messages.filter(
      ({ role }) => role === 'user',
    );
    expect(userMessages.map(({ content }) => content)).toEqual([
      '采购订单',
      '核对付款关系',
    ]);
    expect([...result.current.focusByMessageId]).toEqual([
      [userMessages[0]?.id, canvas],
      [userMessages[1]?.id, relationship],
    ]);
    expect(execute).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ text: '起草：采购订单', focus: canvas }),
      expect.any(Function),
    );

    act(() => result.current.reset());
    expect(result.current.messages).toEqual([]);
    expect(result.current.focusByMessageId.size).toBe(0);
  });

  it('keeps the turn locked until prompt IPC finishes even after stop/settled', async () => {
    const api = installDesktopApi();
    const { promise, resolve } = holdPrompt();
    const execute = vi.fn(() => promise);
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute),
    );
    let pending!: Promise<AgentPromptResult>;
    act(() => {
      pending = result.current.submit(' 问题 ', {
        kind: 'entities',
        nodeIds: ['b3fddea5-e2d7-5daf-a560-1fd47ec02a27'],
      });
    });
    expect(execute).toHaveBeenCalledWith(
      {
        rootPath: root,
        text: '问题',
        turnId: expect.any(String),
        focus: {
          kind: 'entities',
          nodeIds: ['b3fddea5-e2d7-5daf-a560-1fd47ec02a27'],
        },
      },
      expect.any(Function),
    );
    await act(() => result.current.stop());
    expect(api.calls.abort).toEqual([root]);
    act(() =>
      api.agentMock.emitEvent({ type: 'agent-settled', aborted: true }),
    );
    expect(result.current.running).toBe(true);
    expect(await result.current.submit('不能插队')).toMatchObject({
      success: false,
    });
    expect(execute).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve({ success: true });
      expect(await pending).toMatchObject({ success: false });
    });
    expect(result.current.running).toBe(false);
    expect(result.current.messages.at(-1)?.status).toEqual({
      type: 'incomplete',
      reason: 'cancelled',
    });
  });

  it('regenerates the chosen prompt with its original focus and import instructions', async () => {
    const api = installDesktopApi();
    const execute = vi.fn(async () => ({ success: true as const }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute),
    );
    const focus = { kind: 'canvas' } as const;
    await act(() => result.current.submit('原始材料', focus, '作为原文分析：'));
    const parentId = result.current.messages[0]?.id;
    assert(parentId);
    await act(() =>
      result.current.submit('第二问', { kind: 'relationship', edgeId: '付款' }),
    );
    await act(() => result.current.reload(parentId));
    expect(execute).toHaveBeenLastCalledWith(
      expect.objectContaining({
        text: '作为原文分析：原始材料',
        focus,
        retryOfTurnId: parentId.slice(0, -5),
      }),
      expect.any(Function),
    );
    expect(result.current.messages.at(-2)?.content).toBe('原始材料');
    await act(() => result.current.reload('已清空的消息'));
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it('reports the request ID for a revision-bound comment turn and does not replay it from the transcript', async () => {
    const api = installDesktopApi();
    const execute = vi.fn(async () => ({ success: true as const }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute),
    );
    const focus: AgentTurnFocus = {
      kind: 'canvas',
      storyReviewFocus: {
        flowId: 'procurement',
        comments: [
          {
            storyId: 'procurement',
            stepId: 'sign',
            stepSequence: 1,
            workObjectRef: 'b3fddea5-e2d7-5daf-a560-1fd47ec02a27',
            comment: '核对签约日期',
          },
        ],
      },
    };
    const receipt = await act(() =>
      result.current.submit('核对签约日期', focus, '', { revision: 7 }),
    );
    expect(receipt.success && receipt.turnId).toBeTruthy();
    expect(execute).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ focus, revision: 7, turnId: receipt.turnId }),
      expect.any(Function),
    );
    const replay = await act(() => result.current.reload(null));
    expect(replay).toMatchObject({ success: false });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('publishes one snapshot per frame and flushes the last event before settlement', async () => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
    });
    try {
      const api = installDesktopApi();
      const { promise, resolve } = holdPrompt();
      const { result } = renderHook(() =>
        useAgentConversation(api.agent, root, () => promise),
      );
      let turn!: Promise<AgentPromptResult>;
      act(() => {
        turn = result.current.submit('核对');
      });
      const emit = (text: string) =>
        api.agentMock.emitEvent({
          type: 'assistant-message',
          parts: [{ type: 'text', text }],
          done: false,
        });
      const before = result.current.messages;
      act(() => {
        emit('甲');
        emit('甲乙');
      });
      expect(result.current.messages).toBe(before);
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersToNextFrame());
      expect(result.current.messages.at(-1)?.content).toEqual([
        { type: 'text', text: '甲乙' },
      ]);
      await act(async () => {
        emit('甲乙丙');
        resolve({
          success: true,
          events: [
            {
              type: 'turn-usage',
              usage: {
                llmTurns: 1,
                inputTokens: 1,
                outputTokens: 2,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
                costUsd: null,
              },
            },
          ],
        });
        await turn;
      });
      expect(result.current.messages.at(-1)).toMatchObject({
        content: [{ type: 'text', text: '甲乙丙' }],
        status: { type: 'complete' },
      });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a late IPC result and events after switching projects', async () => {
    const api = installDesktopApi();
    const { promise, resolve } = holdPrompt();
    const execute = () => promise;
    const { result, rerender } = renderHook(
      ({ path }) => useAgentConversation(api.agent, path, execute),
      { initialProps: { path: root } },
    );
    act(() => {
      void result.current.submit('旧项目', { kind: 'canvas' });
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    act(() =>
      api.agentMock.emitEvent({
        type: 'assistant-message',
        parts: [{ type: 'text', text: '末帧' }],
        done: false,
      }),
    );
    expect(result.current.focusByMessageId.size).toBe(1);
    rerender({ path: '/models/next' });
    expect(cancel).toHaveBeenCalledOnce();
    cancel.mockRestore();
    await act(async () => {
      api.agentMock.emitEvent({ type: 'agent-error', message: '过期事件' });
      resolve({ success: false, error: '过期响应' });
    });
    expect(result.current.messages).toEqual([]);
    expect(result.current.focusByMessageId.size).toBe(0);
    expect(result.current.running).toBe(false);
  });
});

it('A02 sends confirmation text only in a versioned read-only turn and never regenerates it', async () => {
  const api = installDesktopApi();
  const run = vi.fn(async () => ({ success: true as const }));
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, run),
  );
  const options = {
    readOnlyContextId: 'comparison',
    revision: 7,
    composerScope: 'glossary',
  };
  await act(async () => {
    expect(
      await result.current.submit('确认修改', { kind: 'canvas' }, '', options),
    ).toMatchObject({ success: false });
  });
  const focus = {
    kind: 'entities',
    nodeIds: ['b3fddea5-e2d7-5daf-a560-1fd47ec02a27'],
    readOnly: true,
  } as const;
  await act(() =>
    result.current.submit('确认修改', focus, '词典解读：', options),
  );
  const question = result.current.messages[0];
  await act(() => result.current.reload(question.id!));
  await act(() => result.current.reload(null));
  expect(run).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ text: '词典解读：确认修改', focus, revision: 7 }),
    expect.any(Function),
  );
  expect(question.content).toBe('确认修改');
});

it('retries the original receipt under a fresh turn id and keeps its composer scope', async () => {
  const api = installDesktopApi();
  const run = vi.fn(async () => ({ success: true as const }));
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, run),
  );
  const focus = {
    kind: 'canvas',
    readOnly: true,
    storyQuestion: {
      origin: { sequence: 2, storyId: 'order', stepId: 'bill' },
      flowId: 'journey',
      revision: 4,
    },
  } as const;
  await act(() =>
    result.current.submit('付款依据？', focus, '', {
      composerScope: 'journey/order/bill/2',
    }),
  );
  const first = result.current.messages[0]!.id!;
  await act(() => result.current.reload(first));
  const retry = result.current.messages[2]!;
  expect(retry.id).not.toEqual(first);
  expect(retry.metadata?.custom?.composerScope).toBe('journey/order/bill/2');
  expect(run).toHaveBeenLastCalledWith(
    expect.objectContaining({
      focus,
      text: '付款依据？',
      retryOfTurnId: first.slice(0, -5),
    }),
    expect.any(Function),
  );
});

it('keeps verified questions on their assistant turn only and rejects reused request ids', async () => {
  const api = installDesktopApi();
  const { promise, resolve } = holdPrompt();
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, () => promise),
  );
  const origin = { storyId: 'order', stepId: 'bill', sequence: 2 };
  const storyQuestion = { flowId: 'order', revision: 1, origin };
  const focus = { kind: 'canvas', readOnly: true, storyQuestion } as const;
  let pending!: Promise<AgentPromptResult>;
  act(() => {
    pending = result.current.submit('谁付款？', focus);
  });
  const requestId = result.current.messages[1]!.id!;
  const group = {
    requestId,
    revision: 1,
    items: [{ topic: 'next' as const, question: '谁确认付款？' }],
  };
  await act(async () => {
    resolve({
      success: true,
      storyAnswerSource: { ...storyQuestion, source: origin },
      followUps: group,
    });
    await pending;
  });
  expect(result.current.followUps.get(requestId)).toEqual(group);
  await act(() => result.current.submit('再次核对', focus));
  expect(result.current.followUps.size).toBe(1);
  act(() => result.current.reset());
  expect(result.current.followUps.size).toBe(0);
});

it.each(['incomplete', 'aborted'] as const)(
  'Q08 discards %s suggestions even when the final envelope says success',
  async (reason) => {
    const api = installDesktopApi();
    const origin = { storyId: 'order', stepId: 'bill', sequence: 2 };
    const storyQuestion = { flowId: 'order', revision: 1, origin };
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, async ({ turnId }) => ({
        success: true,
        events: [
          {
            type: 'agent-settled',
            aborted: reason === 'aborted',
            ...(reason === 'incomplete' && { incomplete: true as const }),
          },
        ],
        storyAnswerSource: { ...storyQuestion, source: origin },
        followUps: {
          requestId: turnId!,
          revision: 1,
          items: [{ topic: 'source', question: '依据？' }],
        },
      })),
    );
    await act(() =>
      result.current.submit('付款依据？', {
        kind: 'canvas',
        readOnly: true,
        storyQuestion,
      }),
    );
    expect(result.current.followUps.size).toBe(0);
    expect(result.current.storyAnswerSources.size).toBe(0);
    expect(result.current.messages.at(-1)?.status?.type).toBe('incomplete');
  },
);
