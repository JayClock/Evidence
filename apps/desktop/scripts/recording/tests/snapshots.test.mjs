import assert from 'node:assert/strict';
import { mkdir, mkdtemp, open, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { snapshotDigests, verifySnapshot } from '../runtime/snapshots.mjs';
import { copyDemoWorkspace } from '../runtime/workspace.mjs';

for (const [subdir, key] of [
  ['model', 'modelDigest'],
  ['acceptance', 'acceptanceDigest'],
]) {
  test('detect a changed recording ' + subdir, async (t) => {
    const workspace = await mkdtemp(path.join(tmpdir(), 'recording-snapshot-'));
    t.after(() => rm(workspace, { recursive: true, force: true }));
    for (const name of ['model', 'acceptance']) {
      const directory = path.join(workspace, '.evidence', name);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, 'input.json'), '{}');
    }
    const baseline = await snapshotDigests(workspace);
    verifySnapshot(baseline, await snapshotDigests(workspace));
    assert.throws(() => verifySnapshot(baseline), /Recording source changed/);
    await writeFile(
      path.join(workspace, '.evidence', subdir, 'input.json'),
      '{"changed":true}',
    );
    const after = await snapshotDigests(workspace);
    assert.throws(() => verifySnapshot(baseline, after), new RegExp(key));
  });
}

test('detect a change near the end of a large acceptance artifact', async (t) => {
  const workspace = await mkdtemp(path.join(tmpdir(), 'recording-large-'));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  for (const directory of ['model', 'acceptance'])
    await mkdir(path.join(workspace, '.evidence', directory), {
      recursive: true,
    });
  const artifact = await open(
    path.join(workspace, '.evidence/acceptance/large.json'),
    'w+',
  );
  try {
    const size = 32 * 1024 * 1024;
    await artifact.truncate(size);
    const before = await snapshotDigests(workspace);
    await artifact.write('1', size - 1);
    const after = await snapshotDigests(workspace);
    assert.throws(() => verifySnapshot(before, after), /acceptanceDigest/);
  } finally {
    await artifact.close();
  }
});

test(
  'refuse an external workspace entry that links outside the copy',
  { skip: process.platform === 'win32' },
  async (t) => {
    const temp = await mkdtemp(path.join(tmpdir(), 'recording-copy-test-'));
    t.after(() => rm(temp, { recursive: true, force: true }));
    const source = path.join(temp, 'source');
    for (const name of ['.evidence', '.github'])
      await mkdir(path.join(source, name), { recursive: true });
    const outside = path.join(temp, 'local.txt');
    await writeFile(outside, 'local data');
    await symlink(outside, path.join(source, 'AGENTS.md'));
    await assert.rejects(
      copyDemoWorkspace(path.join(temp, 'isolated'), source),
      /Expected a regular demo file or directory: AGENTS.md/,
    );
  },
);
