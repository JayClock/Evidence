import assert from 'node:assert/strict';
import { lstat } from 'node:fs/promises';
import path from 'node:path';
import { treeDigest } from './workspace.mjs';

export async function snapshotDigests(workspace, signal) {
  const source = path.join(workspace, '.evidence');
  for (const entry of [
    '.evidence',
    '.evidence/model',
    '.evidence/acceptance',
  ]) {
    const directory = await lstat(path.join(workspace, entry)).catch(
      (error) => {
        if (error.code !== 'ENOENT') throw error;
      },
    );
    assert(
      directory?.isDirectory(),
      'Missing or invalid demo directory: ' + entry,
    );
  }
  return {
    modelDigest: await treeDigest(path.join(source, 'model'), signal),
    acceptanceDigest: await treeDigest(path.join(source, 'acceptance'), signal),
  };
}

export function verifySnapshot(
  before,
  after,
  message = 'Recording source changed',
) {
  for (const key of ['modelDigest', 'acceptanceDigest']) {
    assert.match(before?.[key] ?? '', /^[0-9a-f]{64}$/, 'Missing ' + key);
    assert.equal(after?.[key], before[key], message + ': ' + key);
  }
}
