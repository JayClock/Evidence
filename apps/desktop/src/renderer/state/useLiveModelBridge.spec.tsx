import type { AgentPromptResult } from '@evidence-poc/desktop-contracts/agentIpc';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createModelSession } from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { useLiveModelBridge } from './useLiveModelBridge';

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
        operator: 'rename_entity',
        input: {
          entityId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          label: 'new',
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

it('replays missed commits once and keeps agent history as one accepted turn', async () => {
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
      operator: 'rename_entity',
      input: {
        entityId: 'e0d0675e-06b3-5915-af89-0107287723fe',
        label: value,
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
      {
        operator: 'apply_model_patch',
        rationale: 'first',
        patches: [
          { op: 'replace', path: '/entities/0/label', value: 'agent 1' },
        ],
      },
      undefined,
      input.turnId,
    );
    api.agentMock.emitPatch = publish;
    const second = api.agentMock.commitPatch(
      {
        operator: 'apply_model_patch',
        rationale: 'second',
        patches: [
          { op: 'replace', path: '/entities/0/label', value: 'agent 2' },
        ],
      },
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
  expect(session.getPendingReview()?.transactions).toHaveLength(2);
  expect(session.getDocument().entities[0].label).toBe('agent 2');
  expect(result.current.revision).toBe(4);
  expect(api.calls.modelChanged).toHaveLength(2);
  expect(session.undo()).toBe(false);
  await act(async () => {
    expect(session.acceptReview()).toBe(true);
  });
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

it('reports review rejection and an immediate overwrite of the accepted agent field', async () => {
  const api = installDesktopApi();
  const notify = vi.spyOn(api.agent, 'notifyModelChanged');
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  renderHook(() => useLiveModelBridge('/model', session, base));
  const entity = base.entities[0];
  const stage = (turnId: string) =>
    api.agentMock.commitPatch(
      {
        operator: 'apply_model_patch',
        rationale: 'rename',
        patches: [{ op: 'replace', path: '/entities/0/label', value: 'agent' }],
      },
      undefined,
      turnId,
    );
  const rejected = crypto.randomUUID(),
    accepted = crypto.randomUUID();
  await act(async () => {
    stage(rejected);
    session.revertReview();
  });
  expect(notify.mock.lastCall?.[0].feedback).toEqual({
    kind: 'reject_patch',
    turnId: rejected,
  });
  await act(async () => {
    stage(accepted);
    session.acceptReview();
  });
  expect(notify.mock.lastCall?.[0].feedback).toBeUndefined();
  await act(async () => {
    session.dispatch({
      operator: 'rename_entity',
      input: { entityId: entity.id, label: 'user' },
    });
  });
  expect(notify.mock.lastCall?.[0].feedback).toEqual({
    kind: 'overwrite_ai_write',
    turnId: accepted,
  });
});
