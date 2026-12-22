import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { focusStep, selectStory } from '../actions/story.mjs';
import { withDesktop, openEditor } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import {
  configurePayment,
  exportFixture,
  paymentChecks,
} from '../runtime/acceptance.mjs';
import { snapshotDigests, verifySnapshot } from '../runtime/snapshots.mjs';
import { copyFixture } from '../runtime/workspace.mjs';
import probe from '../scenes/purchase-probe.mjs';

// Exercise the built CLI against actual requests in both service layouts.
test('recording confirms payment and rejects writes to the calculated amount', async (t) => {
  const temp = await mkdtemp(path.join(tmpdir(), 'record-payment-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const workspace = await copyFixture(temp, 'procurement');
  const signal = AbortSignal.timeout(30000);
  await configurePayment(workspace);
  await exportFixture({ workspace, signal });
  const outcomes = [];
  await paymentChecks({
    workspace,
    temp,
    signal,
    async check(_label, run) {
      outcomes.push(await run());
    },
  });
  assert.deepEqual(
    outcomes.map(({ status, total, pointer, target }) => ({
      status,
      total,
      pointer,
      target,
    })),
    [
      { status: 201, total: 500, pointer: undefined, target: ['真实服务'] },
      {
        status: 422,
        total: undefined,
        pointer: '/total_amount',
        target: ['真实服务'],
      },
      { status: 201, total: 500, pointer: undefined, target: ['混合'] },
    ],
  );
});

// Exercise the packaged UI on a graphical runner only. No product-side overrides.
test('a stale step locator fails the shot, then a fresh rehearsal restores the order', async () => {
  const signal = AbortSignal.timeout(120000);
  await withDesktop(signal, async ({ dashboard, temp }) => {
    const workspace = await copyFixture(temp, probe.fixture);
    await exportFixture({ workspace, signal });
    const before = await snapshotDigests(workspace);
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
    verifySnapshot(before, await snapshotDigests(workspace));
  });
});
