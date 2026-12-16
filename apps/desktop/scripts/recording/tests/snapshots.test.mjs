import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import snapshots from '../fixtures/snapshots.json' with { type: 'json' };
import { checkSnapshot, snapshotDigests } from '../runtime/snapshots.mjs';
import { root } from '../runtime/workspace.mjs';
import { options } from '../cli.mjs';

for (const [example, { scenes }] of Object.entries(snapshots)) {
  test('check all reviewed scenes against ' + example, async () => {
    const actual = await snapshotDigests(path.join(root, 'examples', example));
    for (const id of scenes) {
      const { scene } = options(['verify', '--scene', id]);
      assert.equal(scene.example, example);
      checkSnapshot(scene, actual);
      for (const key of ['modelDigest', 'acceptanceDigest']) {
        assert.throws(
          () => checkSnapshot(scene, { ...actual, [key]: 'outdated' }),
          /Stale/,
        );
      }
      assert.throws(
        () => checkSnapshot({ ...scene, example: 'wrong' }, actual),
        /not bound/,
      );
    }
  });
}
