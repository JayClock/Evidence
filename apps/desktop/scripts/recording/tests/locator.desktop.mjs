import assert from 'node:assert/strict';
import test from 'node:test';
import { focusStep, selectStory } from '../actions/story.mjs';
import { withDesktop, openEditor } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import { checkSnapshot, snapshotDigests } from '../runtime/snapshots.mjs';
import { copyExample } from '../runtime/workspace.mjs';
import probe from '../scenes/purchase-probe.mjs';

// Exercise the packaged UI on a graphical runner only. No product-side overrides.
test('a stale step locator fails the shot, then a fresh rehearsal restores the order', async () => {
  const signal = AbortSignal.timeout(120000);
  await withDesktop(signal, async ({ dashboard, temp }) => {
    const workspace = await copyExample(temp, probe.example);
    const before = await snapshotDigests(workspace);
    checkSnapshot(probe, before);
    const page = await openEditor(dashboard, workspace);
    const make = () =>
      director({
        page,
        workspace,
        signal,
        manifest: { mode: 'verify', assertions: [], shots: [] },
      });
    const bad = make();
    await selectStory(bad, 'direct-order', '直接签约');
    page.setDefaultTimeout(1200);
    await assert.rejects(
      bad.shot('wrong-step', () => focusStep(bad, '采购方提交《已移除单据》')),
      /已移除单据/,
    );
    assert.equal(bad.manifest.shots[0].status, 'failed');
    page.setDefaultTimeout(10000);
    const d = make();
    await probe.run(d);
    assert.deepEqual(
      d.manifest.shots.map((s) => s.status),
      ['passed'],
    );
    assert.deepEqual(await snapshotDigests(workspace), before);
  });
});
