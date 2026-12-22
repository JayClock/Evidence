import { createEmptyDomainModel } from '@evidence/schema';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { remoteProjection } from './remoteProjection';
import {
  commandPatch,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { useEditorSession } from './useEditorSession';

const setup = async (document = createDesktopFixture()) => {
  const project = projectSummary();
  const api = installDesktopApi({
    openResult: { success: true, document, project, issues: [] },
  });
  const opened = await api.projects.open(project.rootPath);
  if (!opened.success || !opened.snapshot) throw Error('no snapshot');
  const projection = remoteProjection('editor', opened.snapshot, api.projects);
  const hook = renderHook(() => useEditorSession(project, projection));
  const edit = (label: string) =>
    act(async () => {
      await projection.client.requestEdit({
        operator: 'upsert_entities',
        input: {
          entities: [{ ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', label }],
        },
      });
    });
  return { api, document, project, hook, edit, projection };
};
describe('editor live persistence', () => {
  it('adopts an agent checkpoint once and requests restore against the confirmed version', async () => {
    const { api, hook, document, projection } = await setup();
    const { session } = hook.result.current.state;
    await act(async () => {
      api.agentMock.commitPatch(
        commandPatch(document, {
          operator: 'upsert_entities',
          input: {
            entities: [{ ref: document.entities[0].id, label: '本轮新名称' }],
          },
        }),
        undefined,
        'draft-turn',
      );
      await projection.drain();
    });
    expect(session.getCheckpoints()).toHaveLength(1);
    expect(api.calls.persistence).toHaveLength(1);
    await act(async () => {
      await session.restoreCheckpoint('draft-turn');
    });
    expect(api.calls.persistence).toHaveLength(2);
    expect(session.getDocument()).toEqual(document);
  });
  it('keeps the last acknowledged state when a command is rejected', async () => {
    const { api, projection, document } = await setup();
    const request = api.projects.request;
    api.projects.request = async (...args) => {
      if (args[1] === 'model.apply') throw Error('REVISION_CONFLICT');
      return request(...args);
    };
    await expect(
      projection.client.requestEdit({
        operator: 'update_model_manifest',
        input: { name: 'stale' },
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
    expect(projection.client.getDocument()).toEqual(document);
    expect(api.calls.persistence).toEqual([]);
  });
  it('submits edits and undo/redo without a save action, not selection changes', async () => {
    const { api, edit, hook } = await setup();
    const { session } = hook.result.current.state;
    act(() => session.select('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'));
    expect(api.calls.persistence).toHaveLength(0);
    await edit('同步修改');
    await act(async () => {
      await session.undo();
    });
    await act(async () => {
      await session.redo();
    });
    expect(api.calls.persistence.map(({ revision }) => revision)).toEqual([
      1, 2, 3,
    ]);
    expect(api.calls.persistence.at(-1)?.document).toBe(session.getDocument());
    expect(hook.result.current.state.persistence.kind).toBe('persisted');
  });

  it('does not let an older acknowledgement clear a newer pending edit', async () => {
    const { api, edit, hook } = await setup();

    await edit('第一版');
    await edit('第二版');
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 2,
        kind: 'queued',
      }),
    );
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 1,
        kind: 'persisted',
      }),
    );
    expect(hook.result.current.state.persistence.kind).toBe('queued');
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 2,
        kind: 'persisted',
      }),
    );
    expect(hook.result.current.state.persistence.kind).toBe('persisted');
  });

  it('reloads only on request and never submits the reloaded disk document as an edit', async () => {
    const { api, document, project, edit, hook } = await setup();
    await edit('本地修改');
    const external = {
      ...document,
      manifest: { ...document.manifest, name: '外部修改' },
    };
    api.projects.open = vi.fn(
      async () =>
        ({
          success: true,
          project,
          document: external,
          issues: [],
          persistenceId: 'reloaded',
          snapshot: {
            revision: 0,
            persistedRevision: 0,
            document: external,
            canUndo: false,
            canRedo: false,
            sourceDigest: 'new',
            seq: 0,
            checkpoints: [],
          },
        }) as const,
    );
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: 'editor',
        revision: 1,
        kind: 'conflict',
        error: '磁盘变更',
      }),
    );
    expect(api.projects.open).not.toHaveBeenCalled();
    expect(hook.result.current.state.persistence.kind).toBe('conflict');
    await act(async () => hook.result.current.reloadFromDisk());
    expect(api.projects.open).toHaveBeenCalledWith(
      project.rootPath,
      'discard-pending',
    );
    expect(hook.result.current.state.document).toBe(external);
    expect(hook.result.current.state.canUndo).toBe(false);
    expect(hook.result.current.state.persistenceId).toBe('reloaded');

    expect(api.calls.persistence).toHaveLength(1);
  });
  it('allows a disconnected session to reload only after a valid replacement and releases later edit locks', async () => {
    const { api, document, project, hook, projection } = await setup();
    const open = vi.spyOn(api.projects, 'open');
    const oldHandle = projection.handle;
    let releaseOldPause!: () => void;
    await act(async () => {
      releaseOldPause = await hook.result.current.state.pauseEdits();
    });
    act(() => api.disconnectRuntime());
    expect(hook.result.current.state.runtimeConnected).toBe(false);
    expect(projection.client.isDocumentLocked()).toBe(true);
    expect(open).not.toHaveBeenCalled();
    await expect(projection.client.undo()).rejects.toThrow(
      'EDITOR_UNAVAILABLE',
    );

    api.setReloadResult({ success: false, error: 'CLI 未就绪' });
    await act(async () => hook.result.current.reloadFromDisk());
    expect(hook.result.current.state.reloadError).toBe('CLI 未就绪');
    expect(hook.result.current.state.runtimeConnected).toBe(false);
    expect(projection.handle).toBe(oldHandle);
    expect(projection.baselineDocument).toBe(document);
    expect(projection.client.isDocumentLocked()).toBe(true);

    const reloaded = {
      ...document,
      manifest: { ...document.manifest, name: '从磁盘恢复' },
    };
    const request = vi.spyOn(api.projects, 'request');
    api.setReloadResult({
      success: true,
      project,
      document: reloaded,
      issues: [],
      persistenceId: 'recovered',
    });
    await act(async () => hook.result.current.reloadFromDisk());
    expect(open.mock.calls).toEqual([
      [project.rootPath, 'discard-pending'],
      [project.rootPath, 'discard-pending'],
    ]);
    expect(hook.result.current.state).toMatchObject({
      runtimeConnected: true,
      persistenceId: 'recovered',
      reloadError: null,
      document: reloaded,
    });
    expect(api.calls.persistence).toEqual([]);
    act(() =>
      api.emitPersistenceStatus({
        persistenceId: oldHandle,
        revision: 0,
        kind: 'conflict',
        error: '旧会话',
      }),
    );
    expect(hook.result.current.state.persistence.kind).toBe('persisted');
    expect(projection.client.isDocumentLocked()).toBe(false);

    let releasePause!: () => void;
    await act(async () => {
      releasePause = await hook.result.current.state.pauseEdits();
    });
    act(releaseOldPause);
    expect(projection.client.isDocumentLocked()).toBe(true);
    act(releasePause);
    await act(async () => {
      expect(
        await hook.result.current.state.prompt(
          {
            rootPath: project.rootPath,
            persistenceId: 'recovered',
            turnId: 'cancel',
            text: '取消提问',
          },
          () => true,
        ),
      ).toMatchObject({
        notStarted: true,
        cancelled: true,
        error: '访谈已取消。',
      });
      expect(projection.client.isDocumentLocked()).toBe(false);
      await projection.client.requestEdit({
        operator: 'update_model_manifest',
        input: { name: '恢复后编辑' },
      });
    });
    expect(api.calls.prompt).toEqual([]);
    expect(hook.result.current.state.document.manifest.name).toBe('恢复后编辑');
    expect(projection.baselineDocument).toBe(reloaded);
    expect(request).toHaveBeenCalledWith(
      'recovered',
      'model.apply',
      expect.anything(),
    );
  });

  it('keeps the current canvas when disk reload fails', async () => {
    const { api, edit, hook } = await setup();
    await edit('本地修改');
    const before = hook.result.current.state.document;
    api.projects.open = async () => ({ success: false, error: 'Git 冲突标记' });
    await act(async () => hook.result.current.reloadFromDisk());
    expect(hook.result.current.state.document).toBe(before);
    expect(hook.result.current.state.reloadError).toBe('Git 冲突标记');
  });
});

it('locks while a turn is pending and reconciles missed events after cancellation', async () => {
  const base = createEmptyDomainModel();
  const { api, project, hook, projection } = await setup(base);
  const key = 'evidence.modelingPerformance.v1';
  sessionStorage.removeItem(key);
  const turnId = crypto.randomUUID();
  api.agent.prompt = async () => {
    expect(projection.client.isDocumentLocked()).toBe(true);
    await expect(projection.client.undo()).rejects.toThrow(
      'EDITOR_UNAVAILABLE',
    );
    api.agentMock.commitPatch(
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

    return {
      success: false,
      error: 'cancelled',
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
      await hook.result.current.state.prompt({
        rootPath: project.rootPath,
        persistenceId: 'editor',
        text: 'draft',
        turnId,
      }),
    ).toMatchObject({ success: false });
  });
  expect(projection.client.isDocumentLocked()).toBe(false);
  expect(projection.client.getCheckpoints()).toHaveLength(1);
  expect(projection.client.getDocument().entities.length).toBeGreaterThan(0);
  await act(async () => {
    await projection.client.undo();
  });
  expect(projection.client.getDocument()).toEqual(base);
  await vi.waitFor(
    () =>
      expect(
        JSON.parse(sessionStorage.getItem(key) ?? '{}').samples,
      ).toMatchObject([{ completed: false, progressUpdates: 1, llmTurns: 3 }]),
    { timeout: 3000 },
  );
});
