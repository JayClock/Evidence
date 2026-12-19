import {
  mkdtempSync,
  mkdirSync,
  renameSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { parseRequest, type Method } from '@evidence/protocol';
import { createEmptyDomainModel } from '@evidence/schema';
import { openEditor } from './editor.js';
import { createRuntimeHost } from './host.js';
import { createWorkspace } from './workspaces.js';
import {
  Publication,
  WorkspaceOwner,
  WorkspaceQueue,
} from './workspaceOwner.js';

const dirs: string[] = [];
function dir() {
  const d = mkdtempSync(path.join(tmpdir(), 'work-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

it('reserves aliases and reverse copies in receipt order while another root makes progress', async () => {
  const a = dir(),
    b = dir(),
    alias = path.join(dir(), 'link');
  symlinkSync(a, alias, 'junction');
  const queue = new WorkspaceQueue();
  const pause = Promise.withResolvers<void>();
  const order: string[] = [];
  const first = queue.run([a], () => pause.promise);
  const copy = queue.run([alias, b], async () => {
    order.push('copy');
    throw Error('blocked');
  });
  const reverse = queue.run([b, a], async () => {
    order.push('reverse');
  });
  await queue.run([dir()], async () => {
    order.push('independent');
  });
  expect(order).toEqual(['independent']);
  pause.resolve();
  await expect(copy).rejects.toThrow('blocked');
  await Promise.all([first, reverse, queue.drain()]);
  expect(order).toEqual(['independent', 'copy', 'reverse']);
});

it('keeps publication reads out of a replacement and recovers from a failed replacement', async () => {
  const publication = new Publication();
  const pause = Promise.withResolvers<boolean>();
  const write = publication.publish(() => pause.promise);
  const read = vi.fn(async (n: number) => n);
  const checking = publication.read(read);
  await Promise.resolve();
  expect(read).not.toHaveBeenCalled();
  pause.reject(Error('failed'));
  await expect(write).rejects.toThrow('failed');
  expect(await checking).toBe(1);
  expect(await publication.publish(async () => true)).toBe(true);
  expect(await publication.read(read)).toBe(2);
});

it('joins simultaneous opens through a symlink, keeps readers distinct, and serializes edits', async () => {
  const root = dir(),
    alias = path.join(dir(), 'link');
  await createWorkspace(root, createEmptyDomainModel({ name: 'before' }));
  symlinkSync(root, alias, 'junction');
  const host = createRuntimeHost(() => undefined);
  let id = 0;
  const call = (method: Method, params: unknown) =>
    host.handle(
      parseRequest({ id: ++id, jsonrpc: '2.0', method, params }),
    ) as Promise<Record<string, unknown>>;
  try {
    const [a, b, c] = await Promise.all([
      call('workspace.open', { root }),
      call('workspace.open', { root: alias }),
      call('workspace.open', { root, readOnly: true }),
    ]);
    expect(a).toEqual(b);
    expect(c.sessionId).not.toBe(a.sessionId);
    const { sessionId } = a;
    const apply = (name: string) =>
      call('model.apply', {
        sessionId,
        expectedRevision: 0,
        operationId: name,
        operator: 'update_model_manifest',
        input: { name },
      });
    const [first, second] = await Promise.allSettled([
      apply('first'),
      apply('second'),
    ]);
    expect(first).toMatchObject({
      status: 'fulfilled',
      value: { revision: 1 },
    });
    expect(second).toMatchObject({
      status: 'rejected',
      reason: { code: 'REVISION_CONFLICT' },
    });
    await call('workspace.close', { sessionId });
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    await call('workspace.close', { sessionId });
    await (await openEditor(root)).close();
  } finally {
    await host.shutdown(true);
  }
});

it('a borrowed lease cannot authorize a replaced directory or be released by closing the editor', async () => {
  const root = dir();
  await createWorkspace(root, createEmptyDomainModel({ name: 'before' }));
  const owner = new WorkspaceOwner(root);
  try {
    const editor = await openEditor(root, { owner });
    await editor.close();
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    renameSync(root, path.join(dir(), 'moved'));
    mkdirSync(root);
    await expect(openEditor(root, { owner })).rejects.toThrow('SOURCE_CHANGED');
  } finally {
    owner.release();
  }
});
