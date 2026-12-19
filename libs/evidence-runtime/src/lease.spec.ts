import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, it, expect } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  acquireWorkspaceLease,
  WorkspaceBusyError,
  withWorkspaceLease,
} from './lease.js';
import { createDraft, saveDraft, readWorkspaceSnapshot } from './workspaces.js';
const dirs: string[] = [];
function directory() {
  const dir = mkdtempSync(path.join(tmpdir(), 'p6-'));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});
it('excludes a second process, even through an alias, and recovers after SIGKILL', async () => {
  const dir = directory();
  const root = path.join(dir, 'work');
  mkdirSync(root);
  const alias = path.join(dir, 'link');
  symlinkSync(root, alias, 'junction');
  const code =
    "import {acquireWorkspaceLease} from './lease.ts';acquireWorkspaceLease([process.argv[1]]);console.log('ready');setInterval(()=>{},10000)";
  const child = spawn(
    process.execPath,
    ['--experimental-strip-types', '--input-type=module', '-e', code, root],
    { cwd: import.meta.dirname, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const exited = once(child, 'exit');
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      exited.then(() => {
        throw Error('lease owner exited');
      }),
    ]);
    expect(() => acquireWorkspaceLease([alias])).toThrow(WorkspaceBusyError);
    expect(() => acquireWorkspaceLease([root])).toThrow(WorkspaceBusyError);
  } finally {
    child.kill('SIGKILL');
    await exited;
  }
  const lease = acquireWorkspaceLease([alias, root]);
  lease.release();
  lease.release();
});
it('reserves a nonexistent destination across creation and releases on exception', async () => {
  const root = path.join(directory(), 'new');
  await expect(
    withWorkspaceLease([root], async () => {
      mkdirSync(root);
      expect(() => acquireWorkspaceLease([root])).toThrow(WorkspaceBusyError);
      throw Error('failure');
    }),
  ).rejects.toThrow('failure');
  acquireWorkspaceLease([root]).release();
});
it('promotes only an owned draft and never replaces an occupied workspace', async () => {
  const dir = directory();
  const draft = await createDraft(
    dir,
    createEmptyDomainModel({ name: '采购' }),
  );
  const target = directory();
  await withWorkspaceLease([target], async () => {
    await expect(saveDraft(draft.root, target, dir)).rejects.toThrow(
      WorkspaceBusyError,
    );
  });
  expect(() => saveDraft(draft.root, target, target)).toThrow();
  await saveDraft(draft.root, target, dir);
  const before = await readWorkspaceSnapshot(target);
  await expect(saveDraft(draft.root, target, dir)).rejects.toThrow();
  expect((await readWorkspaceSnapshot(target)).sourceDigest).toEqual(
    before.sourceDigest,
  );
  expect(before.document.manifest.name).toBe('采购');
});
