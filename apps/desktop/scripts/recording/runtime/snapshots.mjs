import assert from 'node:assert/strict';
import path from 'node:path';
import { treeDigest } from './workspace.mjs';

export async function snapshotDigests(workspace) {
  const source = path.join(workspace, '.evidence');
  return {
    modelDigest: await treeDigest(path.join(source, 'model')),
    acceptanceDigest: await treeDigest(path.join(source, 'acceptance')),
  };
}

export function verifySnapshot(before, after) {
  for (const key of ['modelDigest', 'acceptanceDigest']) {
    assert.match(before?.[key] ?? '', /^[0-9a-f]{64}$/, 'Missing ' + key);
    assert.equal(after?.[key], before[key], 'Recording source changed: ' + key);
  }
}
