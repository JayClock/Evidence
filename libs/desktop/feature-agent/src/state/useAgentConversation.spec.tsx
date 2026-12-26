import { act, renderHook } from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import type {
  AgentActionResult,
  AgentPromptInput,
  AgentPromptResult,
  AgentTurnFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { useAgentConversation } from './useAgentConversation';

const root = '/models/procurement';
const persistenceId = 'workspace-1';
const holdPrompt = () => Promise.withResolvers<AgentPromptResult>();

describe('useAgentConversation', () => {
  it('keeps the focus of each turn and shows the original text of a sketch', async () => {
    const api = installDesktopApi();
    const execute = vi.fn(async () => ({ success: true as const }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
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
    const execute = vi.fn(
      (_input: AgentPromptInput, _isCancelled?: () => boolean) => promise,
    );
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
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
        persistenceId,
        text: '问题',
        turnId: expect.any(String),
        focus: {
          kind: 'entities',
          nodeIds: ['b3fddea5-e2d7-5daf-a560-1fd47ec02a27'],
        },
      },
      expect.any(Function),
    );
    const turnId = result.current.messages.at(-1)?.id;
    assert(turnId);
    const abort = vi.spyOn(api.agent, 'abort');
    const identity = { rootPath: root, persistenceId, turnId };
    const isCancelled = execute.mock.calls[0]?.[1];
    assert(isCancelled);
    expect(isCancelled()).toBe(false);
    await act(() => result.current.stop());
    expect(isCancelled()).toBe(true);
    await act(() => result.current.stop());
    expect(abort).toHaveBeenCalledExactlyOnceWith(identity);
    act(() =>
      api.agentMock.emitEvent(
        { type: 'agent-settled', aborted: true },
        identity,
      ),
    );
    expect(result.current.running).toBe(true);
    expect(await result.current.submit('不能插队')).toMatchObject({
      success: false,
    });
    expect(execute).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve({ success: false, cancelled: true, error: '访谈已取消。' });
      expect(await pending).toMatchObject({ success: false, cancelled: true });
    });
    expect(result.current.running).toBe(false);
    expect(result.current.messages.at(-1)?.status).toEqual({
      type: 'incomplete',
      reason: 'cancelled',
    });
  });

  it.each([
    {
      outcome: { success: true },
      status: { type: 'complete', reason: 'stop' },
    },
    {
      outcome: { success: false, error: 'CLI 连接已断开，操作结果未知。' },
      status: {
        type: 'incomplete',
        reason: 'error',
        error: 'CLI 连接已断开，操作结果未知。',
      },
    },
  ] as const)(
    'preserves the IPC outcome $outcome after a stop request',
    async ({ outcome, status }) => {
      const api = installDesktopApi();
      const prompt = holdPrompt();
      const abort = Promise.withResolvers<AgentActionResult>();
      vi.spyOn(api.agent, 'abort').mockReturnValue(abort.promise);
      const { result } = renderHook(() =>
        useAgentConversation(
          api.agent,
          root,
          () => prompt.promise,
          persistenceId,
        ),
      );
      let pending!: Promise<AgentPromptResult>;
      let stopping!: Promise<void>;
      act(() => {
        pending = result.current.submit('核对');
        stopping = result.current.stop();
      });
      const turnId = result.current.messages.at(-1)?.id;
      assert(turnId);
      await act(async () => {
        api.agentMock.emitEvent(
          { type: 'agent-settled', aborted: true },
          { rootPath: root, persistenceId, turnId },
        );
        prompt.resolve(outcome);
        const received = await pending;
        expect(received).toMatchObject(outcome);
        expect(received).not.toHaveProperty('cancelled');
      });
      await act(async () => {
        abort.resolve({ success: false, error: '取消请求迟到' });
        await stopping;
      });
      expect(result.current.messages.at(-1)?.status).toEqual(status);
      expect(result.current.stopError).toBeNull();
    },
  );

  it('starts a fresh task when regenerating an ordinary question stopped before dispatch', async () => {
    const api = installDesktopApi();
    const ready = Promise.withResolvers<void>();
    const send = vi.fn(async (_input: AgentPromptInput) => ({
      success: true as const,
    }));
    const execute = async (
      input: AgentPromptInput,
      cancelled?: () => boolean,
    ): Promise<AgentPromptResult> => {
      await ready.promise;
      return cancelled?.()
        ? { success: false, cancelled: true, notStarted: true, error: '已取消' }
        : send(input);
    };
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
    );
    const focus = { kind: 'canvas' } as const;
    await act(async () => {
      const pending = result.current.submit('核对', focus, '材料：');
      await result.current.stop();
      ready.resolve();
      await pending;
    });
    const original = result.current.messages[0].id!;
    expect(send).not.toHaveBeenCalled();
    await act(() => result.current.reload(original));
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0]).toMatchObject({ text: '材料：核对', focus });
    expect(send.mock.calls[0][0]).not.toHaveProperty('retryOfTurnId');
    expect(send.mock.calls[0][0].turnId).not.toBe(original.slice(0, -5));
  });
  it('regenerates the chosen prompt with its original focus and import instructions', async () => {
    const api = installDesktopApi();
    const execute = vi.fn(async () => ({ success: true as const }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
    );
    const focus = { kind: 'canvas' } as const;
    await act(() =>
      result.current.submit('原始材料', focus, '作为原文分析：', {
        revision: 7,
      }),
    );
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
        revision: 7,
        retryOfTurnId: parentId.slice(0, -5),
      }),
      expect.any(Function),
    );
    expect(result.current.messages.at(-2)?.content).toBe('原始材料');
    await act(() => result.current.reload('已清空的消息'));
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it.each([
    { mode: 'revision-bound batch', revision: 7 },
    { mode: 'direct field submission', revision: undefined },
  ])('blocks transcript replay of a $mode', async ({ revision }) => {
    const api = installDesktopApi();
    const execute = vi.fn(async (_input: AgentPromptInput) => ({
      success: true as const,
    }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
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
            fieldName: 'asOf',
            comment: '核对签约日期',
          },
        ],
      },
    };
    const receipt = await act(() =>
      result.current.submit('核对签约日期', focus, '', { revision }),
    );
    expect(receipt.success && receipt.turnId).toBeTruthy();
    expect(execute).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        focus,
        turnId: receipt.turnId,
        ...(revision !== undefined && { revision }),
      }),
      expect.any(Function),
    );
    if (revision === undefined)
      expect(execute.mock.calls[0]?.[0]).not.toHaveProperty('revision');
    for (const parentId of [null, `${receipt.turnId}:user`]) {
      expect(await act(() => result.current.reload(parentId))).toEqual({
        success: false,
        error: '请返回故事审阅，重新核对修改意见后提交。',
      });
    }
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
        useAgentConversation(api.agent, root, () => promise, persistenceId),
      );
      let turn!: Promise<AgentPromptResult>;
      act(() => {
        turn = result.current.submit('核对');
      });
      const turnId = result.current.messages.at(-1)?.id;
      assert(turnId);
      const emit = (text: string) =>
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [{ type: 'text', text }],
            done: false,
          },
          { rootPath: root, persistenceId, turnId },
        );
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
      ({ path }) =>
        useAgentConversation(api.agent, path, execute, persistenceId),
      { initialProps: { path: root } },
    );
    act(() => {
      void result.current.submit('旧项目', { kind: 'canvas' });
    });
    const turnId = result.current.messages.at(-1)?.id;
    assert(turnId);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const identity = { rootPath: root, persistenceId, turnId };
    act(() =>
      api.agentMock.emitEvent(
        {
          type: 'assistant-message',
          parts: [{ type: 'text', text: '末帧' }],
          done: false,
        },
        identity,
      ),
    );
    expect(result.current.focusByMessageId.size).toBe(1);
    rerender({ path: '/models/next' });
    expect(cancel).toHaveBeenCalledOnce();
    cancel.mockRestore();
    await act(async () => {
      api.agentMock.emitEvent(
        { type: 'agent-error', message: '过期事件' },
        identity,
      );
      resolve({ success: false, error: '过期响应' });
    });
    expect(result.current.messages).toEqual([]);
    expect(result.current.focusByMessageId.size).toBe(0);
    expect(result.current.running).toBe(false);
  });

  it('isolates the active turn when the same path is reopened', async () => {
    const api = installDesktopApi();
    const first = holdPrompt();
    const second = holdPrompt();
    const oldAbort = Promise.withResolvers<AgentActionResult>();
    const abort = vi
      .spyOn(api.agent, 'abort')
      .mockReturnValue(oldAbort.promise);
    const execute = vi.fn(
      (input: AgentPromptInput, _isCancelled?: () => boolean) =>
        input.persistenceId === persistenceId ? first.promise : second.promise,
    );
    const { result, rerender } = renderHook(
      ({ binding }) => useAgentConversation(api.agent, root, execute, binding),
      { initialProps: { binding: persistenceId } },
    );
    const oldConversation = result.current;
    let stale!: Promise<AgentPromptResult>;
    let stopping!: Promise<void>;
    act(() => {
      stale = oldConversation.submit('旧问题', {
        kind: 'canvas',
        readOnly: true,
      });
      stopping = oldConversation.stop();
    });
    const oldInput = execute.mock.calls[0]?.[0];
    assert(oldInput);
    expect(abort).toHaveBeenCalledExactlyOnceWith({
      rootPath: root,
      persistenceId,
      turnId: oldInput.turnId,
    });

    rerender({ binding: 'workspace-2' });
    expect(result.current.messages).toEqual([]);
    expect(result.current.focusByMessageId.size).toBe(0);
    let pending!: Promise<AgentPromptResult>;
    act(() => {
      pending = result.current.submit('新问题');
    });
    const newInput = execute.mock.calls[1]?.[0];
    assert(newInput);
    expect(newInput.persistenceId).toBe('workspace-2');
    expect(execute.mock.calls[1]?.[1]?.()).toBe(false);
    await act(async () => {
      for (const staleIdentity of [
        { ...newInput, rootPath: '/models/other' },
        { ...newInput, persistenceId },
        { ...newInput, turnId: oldInput.turnId },
      ])
        api.agentMock.emitEvent(
          { type: 'agent-settled', aborted: true },
          staleIdentity,
        );
      api.agentMock.emitEvent(
        {
          type: 'assistant-message',
          parts: [{ type: 'text', text: '旧回答' }],
          done: true,
        },
        oldInput,
      );
      api.agentMock.emitEvent(
        {
          type: 'assistant-message',
          parts: [{ type: 'text', text: '新回答' }],
          done: true,
        },
        newInput,
      );
      first.resolve({ success: true });
      oldAbort.resolve({ success: false, error: '旧回合已结束' });
      expect(await stale).toEqual({ success: false, error: '项目已切换。' });
      await stopping;
      await oldConversation.stop();
    });
    expect(abort).toHaveBeenCalledOnce();
    expect(result.current.stopError).toBeNull();
    expect(result.current.running).toBe(true);
    await act(async () => {
      second.resolve({ success: true });
      expect(await pending).toMatchObject({
        success: true,
        turnId: newInput.turnId,
      });
    });
    expect(result.current.messages.map(({ content }) => content)).toEqual([
      '新问题',
      [{ type: 'text', text: '新回答' }],
    ]);
  });

  it('invalidates delayed preflight and ignores old callbacks after unmount', async () => {
    const api = installDesktopApi();
    const ready = Promise.withResolvers<void>();
    const send = vi.fn(async () => ({ success: true as const }));
    const execute = async (
      _input: AgentPromptInput,
      isCancelled?: () => boolean,
    ): Promise<AgentPromptResult> => {
      await ready.promise;
      return isCancelled?.()
        ? { success: false, cancelled: true, error: '访谈已取消。' }
        : send();
    };
    const { result, unmount } = renderHook(() =>
      useAgentConversation(api.agent, root, execute, persistenceId),
    );
    const conversation = result.current;
    let pending!: Promise<AgentPromptResult>;
    act(() => {
      pending = conversation.submit('排队的问题');
    });
    unmount();
    await conversation.stop();
    ready.resolve();
    expect(await pending).toEqual({ success: false, error: '项目已切换。' });
    expect(await conversation.submit('卸载后的问题')).toEqual({
      success: false,
      error: '项目已切换。',
    });
    expect(send).not.toHaveBeenCalled();
    expect(api.calls.abort).toEqual([]);
  });
});

it('A02 sends confirmation text only in a versioned read-only turn and never regenerates it', async () => {
  const api = installDesktopApi();
  const run = vi.fn(async () => ({ success: true as const }));
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, run, persistenceId),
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

it.each(['write', 'handover'] as const)(
  'does not replay a guided %s from current or historical turns',
  async (guidedModeling) => {
    const api = installDesktopApi();
    const run = vi.fn(async (_input: AgentPromptInput) => ({
      success: true as const,
    }));
    const { result } = renderHook(() =>
      useAgentConversation(api.agent, root, run, persistenceId),
    );
    await act(() =>
      result.current.submit('已确认的范围', { kind: 'canvas', guidedModeling }),
    );
    const previous = result.current.messages[0]?.id;
    assert(previous);
    await act(() => result.current.reload(null));
    await act(() =>
      result.current.submit('继续讨论', {
        kind: 'canvas',
        guidedModeling: 'discuss',
      }),
    );
    await act(() => result.current.reload(previous));
    await act(() => result.current.reload(null));
    expect(run.mock.calls.map(([input]) => input.text)).toEqual([
      '已确认的范围',
      '继续讨论',
      '继续讨论',
    ]);
  },
);

it('keeps a historical focus read-only when the current focus becomes writable', async () => {
  const api = installDesktopApi();
  const run = vi.fn(async () => ({ success: true as const }));
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, run, persistenceId),
  );
  const focus: Extract<AgentTurnFocus, { kind: 'relationship' }> = {
    kind: 'relationship',
    edgeId: '付款关系',
    readOnly: true,
  };
  await act(() => result.current.submit('付款依据？', focus));
  const original = result.current.messages[0]?.id;
  assert(original);
  delete focus.readOnly;
  await act(() => result.current.submit('更新付款关系', focus));
  await act(() => result.current.reload(original));
  expect(result.current.focusByMessageId.get(original)).toMatchObject({
    readOnly: true,
  });
  expect(run).toHaveBeenCalledTimes(2);
});

it('U1 keeps a read-only story question and its composer scope without replaying it', async () => {
  const api = installDesktopApi();
  const run = vi.fn(async () => ({ success: true as const }));
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, run, persistenceId),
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
  const first = result.current.messages[0];
  const firstId = first?.id;
  assert(firstId);
  expect(first.metadata?.custom?.composerScope).toBe('journey/order/bill/2');
  await act(() => result.current.reload(firstId));
  await act(() => result.current.reload(null));
  expect(result.current.messages).toHaveLength(2);
  expect(run).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ focus, text: '付款依据？' }),
    expect.any(Function),
  );
});

it('keeps verified questions on their assistant turn only and rejects reused request ids', async () => {
  const api = installDesktopApi();
  const { promise, resolve } = holdPrompt();
  const { result } = renderHook(() =>
    useAgentConversation(api.agent, root, () => promise, persistenceId),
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

it.each(['incomplete', 'cancelled'] as const)(
  'Q08 discards suggestions when the runtime reports %s',
  async (reason) => {
    const api = installDesktopApi();
    const origin = { storyId: 'order', stepId: 'bill', sequence: 2 };
    const storyQuestion = { flowId: 'order', revision: 1, origin };
    const { result } = renderHook(() =>
      useAgentConversation(
        api.agent,
        root,
        async ({ turnId }) => ({
          success: false,
          error: '问询未完成。',
          ...(reason === 'cancelled' && { cancelled: true }),
          storyAnswerSource: { ...storyQuestion, source: origin },
          followUps: {
            requestId: turnId,
            revision: 1,
            items: [{ topic: 'source', question: '依据？' }],
          },
        }),
        persistenceId,
      ),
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
