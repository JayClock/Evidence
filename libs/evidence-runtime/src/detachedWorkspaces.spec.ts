import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import * as automation from './automation.js';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import * as modelIO from '@evidence/model-io';
import { fixture, pausePublication } from '../tests/publication.js';
import { openEditor } from './editor.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';

async function setup() {
  const root = mkdtempSync(path.join(tmpdir(), 'detached-'));
  await createWorkspace(root, createEmptyDomainModel({ name: 'example' }));
  return root;
}
afterEach(() => {
  vi.restoreAllMocks();
});

it('detaches before publication, keeps the lease, and reopens a new independent session', async () => {
  const root = await setup(),
    other = await setup();
  const { host, notify, call } = fixture();
  const barrier = pausePublication();
  try {
    const { sessionId } = await call('workspace.open', { root });
    await barrier.reached;
    const edit = {
      sessionId,
      operationId: 'same',
      expectedRevision: 0,
      operator: 'update_model_manifest',
      input: { name: 'saved' },
    };
    await call('model.apply', edit);
    await call('workspace.detach', { sessionId });
    const left = notify.mock.calls.length;
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'saved',
    );
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    await expect(
      call('events.resume', { sessionId, after: 0 }),
    ).rejects.toThrow('SESSION_CLOSED');
    const second = await call('workspace.open', { root: other });
    await call('workspace.flush', { sessionId: second.sessionId });
    const next = await call('workspace.open', { root });
    expect(next.sessionId).not.toBe(sessionId);
    expect(next.revision).toBe(0);
    expect(
      await call('workspace.snapshot', { sessionId: next.sessionId }),
    ).toMatchObject({ data: { canUndo: false, checkpoints: [] } });
    await call('model.apply', {
      ...edit,
      sessionId: next.sessionId,
      input: { name: 'latest' },
    });
    barrier.resume();
    await call('workspace.flush', { sessionId: next.sessionId });
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    await call('workspace.close', { sessionId: next.sessionId });
    await (await openEditor(root)).close();
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'latest',
    );
    expect(
      notify.mock.calls
        .slice(left)
        .some(([e]) => e.params.sessionId === sessionId),
    ).toBe(false);
  } finally {
    barrier.resume();
    await host.shutdown(true);
    for (const d of [root, other]) rmSync(d, { recursive: true, force: true });
  }
}, 15000);

it('waits out an atomic swap on the same root, and keeps the other root responsive', async () => {
  const root = await setup(),
    other = await setup();
  const { host, call } = fixture();
  const barrier = pausePublication(true);
  try {
    const { sessionId } = await call('workspace.open', { root });
    await barrier.reached;
    await call('workspace.detach', { sessionId });
    const completed = vi.fn();
    const next = call('workspace.open', { root }).then(completed);
    await call('workspace.open', { root: other });
    expect(completed).not.toHaveBeenCalled();
    barrier.resume();
    await next;
    expect(completed).toHaveBeenCalledOnce();
  } finally {
    barrier.resume();
    await host.shutdown(true);
    for (const d of [root, other]) rmSync(d, { recursive: true, force: true });
  }
}, 15000);

it('drains detached publication before shutdown releases the lease', async () => {
  const root = await setup();
  const { host, call } = fixture();
  const barrier = pausePublication();
  try {
    const { sessionId } = await call('workspace.open', { root });
    await barrier.reached;
    await call('workspace.detach', { sessionId });
    const done = host.shutdown();
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    barrier.resume();
    await done;
    await (await openEditor(root)).close();
  } finally {
    barrier.resume();
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
}, 15000);

it('keeps both clients on a failed detach until an explicit retry or discard', async () => {
  const root = await setup();
  const { host, call } = fixture();
  const write = vi
    .spyOn(modelIO, 'commitModelDirectory')
    .mockRejectedValueOnce(new Error('disk full'));
  try {
    const { sessionId } = await call('workspace.open', { root });
    expect(await call('workspace.open', { root })).toMatchObject({ sessionId });
    const apply = (name: string, expectedRevision: number) =>
      call('model.apply', {
        sessionId,
        operationId: name,
        expectedRevision,
        operator: 'update_model_manifest',
        input: { name },
      });
    await apply('first', 0);
    await expect(call('workspace.detach', { sessionId })).rejects.toThrow(
      'SAVE_FAILED',
    );
    await apply('latest', 1);
    await expect(call('workspace.close', { sessionId })).rejects.toThrow(
      'SAVE_FAILED',
    );
    expect(write).toHaveBeenCalledOnce();
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'example',
    );

    await call('workspace.detach', { sessionId, discard: true });
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    await expect(call('workspace.close', { sessionId })).rejects.toThrow(
      'SAVE_FAILED',
    );
    expect(write).toHaveBeenCalledOnce();
    expect(await call('workspace.snapshot', { sessionId })).toMatchObject({
      data: {
        revision: 2,
        persistedRevision: 0,
        document: { manifest: { name: 'latest' } },
      },
    });
    await expect(call('workspace.flush', { sessionId })).resolves.toMatchObject(
      {
        persistedRevision: 2,
      },
    );
    await call('workspace.close', { sessionId });
    expect(write.mock.calls.map(([, doc]) => doc.manifest.name)).toEqual([
      'first',
      'latest',
    ]);
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'latest',
    );
    await (await openEditor(root)).close();
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('keeps MCP reads available when the source changes after the watcher closes', async () => {
  const root = await setup();
  const { host, call } = fixture();
  const automate = automation.automateWorkspace;
  vi.spyOn(automation, 'automateWorkspace').mockImplementationOnce(
    (...args) => {
      const active = automate(...args);
      return {
        ...active,
        async close(discard) {
          await active.close(discard);
          if (!discard)
            appendFileSync(modelIO.openWorkspace(root).manifest, '\n');
        },
      };
    },
  );
  try {
    const { sessionId } = await call('workspace.open', { root });
    const read = () =>
      call('mcp.read', { sessionId, request: { method: 'get_domain_model' } });
    const before = await read();
    await expect(call('workspace.close', { sessionId })).rejects.toThrow(
      'SOURCE_CHANGED',
    );
    await expect(read()).resolves.toEqual(before);
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    await call('workspace.close', { sessionId, discard: true });
    await (await openEditor(root)).close();
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('keeps the live editor recoverable when external changes prevent detach', async () => {
  const root = await setup();
  const { host, call } = fixture();
  try {
    const { sessionId } = await call('workspace.open', { root });
    const { document, sourceDigest } = await readWorkspaceSnapshot(root);
    document.manifest.name = 'external';
    await modelIO.commitModelDirectory(
      modelIO.openWorkspace(root).model,
      document,
      { expectedDigest: sourceDigest },
    );
    await expect(call('workspace.detach', { sessionId })).rejects.toThrow(
      'SOURCE_CHANGED',
    );
    const stop = host.shutdown();
    expect(host.shutdown()).toBe(stop);
    await expect(stop).rejects.toThrow('SOURCE_CHANGED');
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    expect(
      await call('model.inspect', { sessionId, revision: 0 }),
    ).toMatchObject({ data: { modelName: 'example' } });
    await call('workspace.detach', { sessionId, discard: true });
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'external',
    );
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});
