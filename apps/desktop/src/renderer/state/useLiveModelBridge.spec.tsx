import type { AgentPromptResult } from '@evidence/desktop-contracts/agentIpc';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createModelSession } from '@evidence/model-session';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  commandPatch,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { useEditorSession } from './useEditorSession';
import { useLiveModelBridge } from './useLiveModelBridge';

vi.mock('./useGraphLayout', () => ({
  useGraphLayout: () => ({ layout: {}, layoutError: null }),
}));

function pendingPrompt() {
  let resolve!: (result: AgentPromptResult) => void;
  const promise = new Promise<AgentPromptResult>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

function renameRemotely(
  api: ReturnType<typeof installDesktopApi>,
  label: string,
  turnId: string,
) {
  const live = api.agentMock.liveModel();
  if (!live) throw new Error('Expected a live model');
  return api.agentMock.commitPatch(
    commandPatch(live.document, {
      operator: 'upsert_entities',
      input: { entities: [{ ref: live.document.entities[0].id, label }] },
    }),
    undefined,
    turnId,
  );
}

it('publishes each document transition immediately, not selection changes, and keeps the baseline', async () => {
  const api = installDesktopApi();
  const notify = vi.fn(api.agent.notifyModelChanged);
  api.agent.notifyModelChanged = notify;
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const { result, unmount } = renderHook(() =>
    useLiveModelBridge('/model', session, base),
  );
  expect(notify).toHaveBeenCalledOnce();
  act(() => session.select('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'));
  expect(notify).toHaveBeenCalledOnce();
  act(() =>
    session.dispatch(
      {
        operator: 'upsert_entities',
        input: {
          entities: [
            { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', label: 'new' },
          ],
        },
      },
      { rationale: 'update-entity' },
    ),
  );
  // Human edits are published immediately; selection changes are not.
  expect(notify).toHaveBeenCalledTimes(2);
  expect(notify.mock.calls[1]![0]).toMatchObject({
    revision: 2,
    document: session.getDocument(),
    baseDocument: base,
  });
  act(() => session.undo());
  await act(async () => undefined);
  expect(notify.mock.calls[2]![0]).toMatchObject({
    revision: 3,
    document: base,
    baseDocument: base,
  });
  expect(result.current.revision).toBe(3);
  unmount();
  session.redo();
  expect(notify).toHaveBeenCalledTimes(3);
});

it('replays missed commits once and keeps agent history as one auto-applied turn', async () => {
  const api = installDesktopApi();
  const notify = vi.spyOn(api.agent, 'notifyModelChanged');
  const turnId = crypto.randomUUID();
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const { result } = renderHook(() =>
    useLiveModelBridge('/model', session, base),
  );
  const edit = (value: string) =>
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          { ref: 'e0d0675e-06b3-5915-af89-0107287723fe', label: value },
        ],
      },
    });
  act(() => edit('local'));
  const publish = api.agentMock.emitPatch;
  api.agent.prompt = async (input) => {
    expect(input.revision).toBe(2);
    expect(session.isDocumentLocked()).toBe(true);
    expect(() => edit('racing edit')).toThrow('AI 正在编辑');
    expect(session.undo()).toBe(false);
    api.agentMock.emitPatch = () => undefined;
    const first = api.agentMock.commitPatch(
      commandPatch(api.agentMock.liveModel()!.document, {
        operator: 'upsert_entities',
        input: { entities: [{ ref: base.entities[0].id, label: 'agent 1' }] },
      }),
      undefined,
      input.turnId,
    );
    api.agentMock.emitPatch = publish;
    const second = api.agentMock.commitPatch(
      commandPatch(api.agentMock.liveModel()!.document, {
        operator: 'upsert_entities',
        input: { entities: [{ ref: base.entities[0].id, label: 'agent 2' }] },
      }),
      undefined,
      input.turnId,
    );
    publish({ ...first, editorId: 'closed editor' });
    expect(session.getDocument().entities[0].label).toBe('local');
    return {
      success: false,
      error: 'provider interrupted',
      transactions: [first.transaction, second.transaction],
    } satisfies AgentPromptResult;
  };
  await act(async () => {
    const response = await result.current.prompt({
      rootPath: '/model',
      text: 'change the name',
      turnId,
    });
    expect(response.success).toBe(false);
  });
  expect(session.getCheckpoints().at(-1)?.transactions).toHaveLength(2);
  expect(session.getDocument().entities[0].label).toBe('agent 2');
  expect(result.current.revision).toBe(4);
  expect(api.calls.modelChanged).toHaveLength(2);
  expect(session.canUndo()).toBe(true);
  act(() => {
    session.undo();
  });
  expect(notify.mock.lastCall?.[0].feedback).toEqual({
    turnId,
    kind: 'undo_ai_write',
  });
  expect(session.getDocument().entities[0].label).toBe('local');
  act(() => {
    session.undo();
  });
  expect(notify.mock.lastCall?.[0].feedback).toBeUndefined();
  expect(session.getDocument()).toEqual(base);
  await act(async () => {
    session.redo();
    session.redo();
  });
  expect(session.getDocument().entities[0].label).toBe('agent 2');
  expect(api.agentMock.liveModel()?.document).toEqual(session.getDocument());
});

it('updates and queues the editor document mid-prompt in revision order, retaining one undo on cancellation', async () => {
  const api = installDesktopApi();
  const publish = api.agentMock.emitPatch;
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const project = projectSummary();
  const turnId = crypto.randomUUID();
  const { promise, resolve } = pendingPrompt();
  const prompt = vi.fn(() => promise);
  api.agent.prompt = prompt;
  const { result } = renderHook(() => ({
    editor: useEditorSession(project, session, 'editor'),
    bridge: useLiveModelBridge(project.rootPath, session, base),
  }));
  let completion!: Promise<AgentPromptResult>;
  await act(async () => {
    completion = result.current.bridge.prompt({
      rootPath: project.rootPath,
      text: '起草业务模型',
      turnId,
    });
  });
  expect(prompt).toHaveBeenCalledOnce();
  const commit = (label: string) => renameRemotely(api, label, turnId);
  api.agentMock.emitPatch = () => undefined;
  const first = commit('第一版');
  const second = commit('第二版');
  api.agentMock.emitPatch = publish;

  act(() => publish(second));
  expect(result.current.bridge.error).toBeNull();
  expect(result.current.editor.state.document).toBe(base);
  expect(api.calls.persistence).toHaveLength(0);
  await act(async () => publish(first));
  expect(result.current.bridge.revision).toBe(3);
  expect(result.current.editor.state.document.entities[0].label).toBe('第二版');
  expect(api.calls.persistence[0]?.document).toBe(session.getDocument());
  await act(async () => {
    commit('第三版');
  });
  expect(result.current.editor.state.document.entities[0].label).toBe('第三版');
  expect(api.calls.persistence.map(({ revision }) => revision)).toEqual([1, 2]);
  expect(api.calls.modelChanged).toHaveLength(1);
  expect(session.isDocumentLocked()).toBe(true);

  await act(async () => {
    resolve({ success: false, error: '访谈已取消。' });
    expect(await completion).toMatchObject({ success: false });
  });
  expect(session.getDocument().entities[0].label).toBe('第三版');
  expect(session.getCheckpoints()).toMatchObject([{ turnId }]);
  expect(session.getCheckpoints()[0]?.transactions).toHaveLength(3);
  await act(async () => {
    expect(session.undo()).toBe(true);
  });
  expect(result.current.editor.state.document).toBe(base);
  expect(api.calls.persistence.at(-1)?.document).toBe(base);
});

it('counts a live draft and its replay once, including a final missed write on cancellation', async () => {
  const key = 'evidence.modelingPerformance.v1';
  sessionStorage.removeItem(key);
  const api = installDesktopApi();
  const base = createEmptyDomainModel();
  const session = createModelSession({ document: base });
  const { result, unmount } = renderHook(() =>
    useLiveModelBridge('/model', session, base),
  );
  const turnId = crypto.randomUUID();
  api.agent.prompt = async () => {
    const first = api.agentMock.commitPatch(
      commandPatch(base, {
        operator: 'grow_contract',
        input: {
          contracts: [
            {
              key: 'contract',
              name: 'Sample Agreement',
              label: '采购协议',
              roles: [
                { key: 'buyer', label: '甲方' },
                { key: 'seller', label: '乙方' },
              ],
              contractEvidence: {
                key: 'agreement',
                label: '合同凭证',
                name: 'Agreement',
              },
            },
          ],
        },
      }),
      undefined,
      turnId,
    );
    expect(session.getDocument().entities.length).toBeGreaterThan(0);
    api.agentMock.emitPatch = () => undefined;
    const second = renameRemotely(api, '修订名称', turnId);
    return {
      success: false,
      error: 'cancelled',
      transactions: [first.transaction, second.transaction],
      events: [
        {
          type: 'turn-usage',
          usage: {
            llmTurns: 3,
            inputTokens: 450,
            outputTokens: 70,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            costUsd: null,
          },
        },
      ],
    };
  };
  await act(async () => {
    expect(
      (
        await result.current.prompt({
          rootPath: '/model',
          turnId,
          text: 'draft',
        })
      ).success,
    ).toBe(false);
  });
  expect(session.isDocumentLocked()).toBe(false);
  expect(session.getDocument().entities[0].label).toBe('修订名称');
  unmount();
  expect(JSON.parse(sessionStorage.getItem(key)!).samples).toMatchObject([
    {
      completed: false,
      progressUpdates: 2,
      firstVisibleMs: null,
      llmTurns: 3,
      outputTokens: 70,
      costUsd: null,
    },
  ]);
  sessionStorage.removeItem(key);
});

it('reports a revision gap only when the prompt settles without the missing patch', async () => {
  const api = installDesktopApi();
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const { promise, resolve } = pendingPrompt();
  const { result } = renderHook(() =>
    useLiveModelBridge('/model', session, base),
  );
  const turnId = crypto.randomUUID();
  const publish = api.agentMock.emitPatch;
  api.agent.prompt = () => {
    api.agentMock.emitPatch = () => undefined;
    renameRemotely(api, '未收到的修改', turnId);
    api.agentMock.emitPatch = publish;
    renameRemotely(api, '不连续的修改', turnId);
    return promise;
  };
  let completion!: Promise<AgentPromptResult>;
  await act(async () => {
    completion = result.current.prompt({
      rootPath: '/model',
      text: '起草',
      turnId,
    });
  });
  expect(result.current.error).toBeNull();
  expect(session.getDocument()).toBe(base);
  await act(async () => {
    resolve({ success: true });
    expect(await completion).toEqual({
      success: false,
      error: '补丁事务序列不完整，请重新打开项目。',
    });
  });
  expect(result.current.error).toContain('补丁事务序列不完整');
  expect(session.getDocument()).toBe(base);
});

it.each([true, false])(
  'only applies review writes after a successful settlement (%s)',
  async (success) => {
    const api = installDesktopApi();
    const base = createDesktopFixture();
    const session = createModelSession({ document: base });
    const project = projectSummary();
    const { promise, resolve } = pendingPrompt();
    api.agent.prompt = () => promise;
    const { result } = renderHook(() => ({
      editor: useEditorSession(project, session, 'editor'),
      bridge: useLiveModelBridge(project.rootPath, session, base),
    }));
    let completion!: Promise<AgentPromptResult>;
    await act(async () => {
      completion = result.current.bridge.prompt({
        rootPath: project.rootPath,
        text: '处理争议',
        focus: { kind: 'canvas', reviewRequest: { kind: 'dispute' } },
      });
    });
    const write = (label: string) =>
      renameRemotely(api, label, 'review-turn').transaction;
    const transactions = [write('暂存'), write('审阅结论')];
    expect(result.current.editor.state.document).toBe(base);
    expect(api.calls.persistence).toHaveLength(0);
    await act(async () => {
      resolve(
        success ? { success, transactions } : { success, error: '已回滚' },
      );
      expect(await completion).toMatchObject({ success });
    });
    expect(result.current.editor.state.document.entities[0].label).toBe(
      success ? '审阅结论' : base.entities[0].label,
    );
    expect(api.calls.persistence).toHaveLength(success ? 1 : 0);
    expect(session.getCheckpoints()).toHaveLength(success ? 1 : 0);
    expect(api.calls.modelChanged).toHaveLength(1);
  },
);

it('reports checkpoint rollback and an immediate overwrite of an applied agent field', async () => {
  const api = installDesktopApi();
  const notify = vi.spyOn(api.agent, 'notifyModelChanged');
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  renderHook(() => useLiveModelBridge('/model', session, base));
  const entity = base.entities[0];
  const stage = (turnId: string) =>
    api.agentMock.commitPatch(
      commandPatch(api.agentMock.liveModel()!.document, {
        operator: 'upsert_entities',
        input: { entities: [{ ref: base.entities[0].id, label: 'agent' }] },
      }),
      undefined,
      turnId,
    );
  const rejected = crypto.randomUUID(),
    accepted = crypto.randomUUID();
  await act(async () => {
    stage(rejected);
    session.restoreCheckpoint(rejected);
  });
  expect(notify.mock.lastCall?.[0].feedback).toEqual({
    kind: 'undo_ai_write',
    turnId: rejected,
  });
  await act(async () => {
    stage(accepted);
  });
  await act(async () => {
    session.dispatch({
      operator: 'upsert_entities',
      input: { entities: [{ ref: entity.id, label: 'user' }] },
    });
  });
  expect(notify.mock.lastCall?.[0].feedback).toEqual({
    kind: 'overwrite_ai_write',
    turnId: accepted,
  });
});
