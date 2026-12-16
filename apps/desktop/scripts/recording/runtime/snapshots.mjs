import assert from 'node:assert/strict';
import path from 'node:path';
import snapshots from '../fixtures/snapshots.json' with { type: 'json' };
import { treeDigest } from './workspace.mjs';

export async function snapshotDigests(workspace) {
  const source = path.join(workspace, '.evidence');
  return {
    modelDigest: await treeDigest(path.join(source, 'model')),
    acceptanceDigest: await treeDigest(path.join(source, 'acceptance')),
  };
}

export function checkSnapshot({ id, example }, actual) {
  const expected = snapshots[example];
  assert(
    expected?.scenes.includes(id),
    'Scene not bound to this snapshot: ' + id + ' / ' + example,
  );
  for (const key of ['modelDigest', 'acceptanceDigest']) {
    assert.equal(
      actual[key],
      expected[key],
      'Stale ' +
        example +
        ' ' +
        key +
        ' for ' +
        expected.scenes.join(', ') +
        '. Review the following digest before updating the snapshot: ' +
        actual[key],
    );
  }
}
