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
  const subscribe = vi.spyOn(api.projects, 'onRuntimeEvent');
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
  return { api, document, project, hook, edit, projection, subscribe };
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
            sessionId: 'reloaded',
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
    await act(async () => hook.result.current.reloadFromDisk('new'));
    expect(api.projects.open).toHaveBeenCalledWith(project.rootPath, {
      persistenceId: 'editor',
      sourceDigest: 'new',
    });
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
    await act(async () => hook.result.current.reloadFromDisk('test'));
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
    await act(async () => hook.result.current.reloadFromDisk('test'));
    expect(open.mock.calls).toEqual([
      [project.rootPath, { persistenceId: oldHandle, sourceDigest: 'test' }],
      [project.rootPath, { persistenceId: oldHandle, sourceDigest: 'test' }],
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

  it('restores the latest accepted draft and save failure on a canceled close without replay', async () => {
    const { api, hook, projection, subscribe } = await setup();
    const runtime = subscribe.mock.calls[0]?.[0];
    if (!runtime) throw Error('Missing subscription');
    const request = api.projects.request;
    let closing = true;
    api.projects.request = async (...args) => {
      if (closing && args[1] === 'workspace.snapshot')
        throw Error('WORKSPACE_CLOSE_IN_PROGRESS');
      return request(...args);
    };
    await act(async () => {
      await expect(
        projection.client.requestEdit({
          operator: 'update_model_manifest',
          input: { name: '已接收的草稿' },
        }),
      ).rejects.toThrow('WORKSPACE_CLOSE_IN_PROGRESS');
      await projection.drain();
    });
    expect(hook.result.current.state.runtimeConnected).toBe(true);
    closing = false;
    api.projects.readPersistenceStatus = async () => ({
      persistenceId: 'editor',
      revision: 1,
      seq: 2,
      kind: 'failed',
      error: 'disk full',
    });
    await act(async () =>
      runtime({ type: 'closeCancelled', sessionId: 'editor' }),
    );
    expect(hook.result.current.state.document.manifest.name).toBe(
      '已接收的草稿',
    );
    expect(hook.result.current.state.persistence.kind).toBe('failed');
    expect(projection.client.isDocumentLocked()).toBe(false);
    expect(api.calls.persistence).toHaveLength(1);
    expect(api.calls.flushPersistence).toEqual([]);
    await act(async () => hook.result.current.flush());
    expect(api.calls.flushPersistence).toEqual(['editor']);
  });

  it('blocks a native reload while disconnected and releases the unload guard on unmount', async () => {
    const { hook, api } = await setup();
    const reload = () =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(reload()).toBe(true);
    act(() => api.disconnectRuntime());
    expect(reload()).toBe(false);
    hook.unmount();
    expect(reload()).toBe(true);
  });

  it.each(['reject', 'resolve'])(
    'ignores a late flush %s after reopening at the same revision',
    async (outcome) => {
      const { api, hook, document, project } = await setup();
      const pending = Promise.withResolvers<unknown>();
      const started = Promise.withResolvers<void>();
      const request = api.projects.request;
      let writes = 0;
      api.projects.request = (...args) => {
        if (args[1] !== 'workspace.flush') return request(...args);
        writes++;
        started.resolve();
        return pending.promise;
      };
      const stale = hook.result.current;
      await act(async () => {
        stale.flush();
        stale.flush();
        await started.promise;
      });
      act(() => api.disconnectRuntime());
      expect(hook.result.current.state.persistence.kind).toBe('unknown');
      api.setReloadResult({
        success: true,
        project,
        document,
        persistenceId: 'replacement',
        issues: [],
      });
      await act(async () => hook.result.current.reloadFromDisk('test'));
      await act(async () => {
        api.emitPersistenceStatus({
          persistenceId: 'replacement',
          revision: 0,
          seq: 5,
          kind: 'queued',
        });
        api.emitPersistenceStatus({
          persistenceId: 'replacement',
          revision: 0,
          seq: 4,
          kind: 'persisted',
        });
        api.emitPersistenceStatus({
          persistenceId: 'editor',
          revision: 0,
          seq: 6,
          kind: 'persisted',
        });
        stale.flush();
        stale.reloadFromDisk('test');
        if (outcome === 'reject') pending.reject(Error('old failure'));
        else
          pending.resolve({
            sessionId: 'editor',
            revision: 0,
            persistedRevision: 0,
            sourceDigest: 'test',
          });
      });
      expect(hook.result.current.state).toMatchObject({
        persistenceId: 'replacement',
        runtimeConnected: true,
        persistence: { kind: 'queued' },
        reloadError: null,
      });
      expect(writes).toBe(1);
      expect(api.calls.open).toHaveLength(2);
      expect(api.calls.persistence).toEqual([]);
    },
  );

  it('preserves a failed draft until an explicit retry and rejects a foreign flush acknowledgement', async () => {
    const { api, hook, edit } = await setup();
    await edit('未保存');
    const draft = hook.result.current.state.document;
    const request = api.projects.request;
    let writes = 0;
    api.projects.request = async (...args) => {
      if (args[1] !== 'workspace.flush') return request(...args);
      if (++writes === 1) throw Error('磁盘已满');
      return {
        sessionId: 'other',
        revision: 1,
        persistedRevision: 1,
        sourceDigest: 'test',
      };
    };
    await act(async () => hook.result.current.flush());
    expect(hook.result.current.state.persistence).toMatchObject({
      kind: 'failed',
      error: '磁盘已满',
    });
    expect(writes).toBe(1);
    await act(async () => hook.result.current.flush());
    expect(hook.result.current.state.persistence.kind).toBe('unknown');
    expect(hook.result.current.state.document).toBe(draft);
    expect(hook.result.current.state.session.isDocumentLocked()).toBe(true);
    await act(async () => hook.result.current.flush());
    expect(writes).toBe(2);
  });

  it.each(['root', 'handle', 'revision', 'digest'])(
    'retains the locked draft for a mismatched %s',
    async (field) => {
      const { api, hook, project, document, projection } = await setup();
      act(() => api.disconnectRuntime());
      api.projects.open = async () => ({
        success: true,
        project:
          field === 'root' ? projectSummary({ rootPath: '/wrong' }) : project,
        document,
        issues: [],
        persistenceId: 'next',
        snapshot: {
          ...projection.state(),
          sessionId: field === 'handle' ? 'wrong' : 'next',
          persistedRevision: field === 'revision' ? 1 : 0,
          sourceDigest: field === 'digest' ? 'changed' : 'test',
        },
      });
      await act(async () => hook.result.current.reloadFromDisk('test'));
      expect(projection.handle).toBe('editor');
      expect(projection.client.isDocumentLocked()).toBe(true);
      expect(hook.result.current.state.document).toBe(document);
      expect(api.calls.persistence).toEqual([]);
    },
  );

  it('keeps the current canvas when disk reload fails', async () => {
    const { api, edit, hook } = await setup();
    await edit('本地修改');
    const before = hook.result.current.state.document;
    api.projects.open = async () => ({ success: false, error: 'Git 冲突标记' });
    await act(async () => hook.result.current.reloadFromDisk('test'));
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
