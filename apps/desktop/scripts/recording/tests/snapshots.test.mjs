import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { snapshotDigests, verifySnapshot } from '../runtime/snapshots.mjs';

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
