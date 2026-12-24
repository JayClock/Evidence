import assert from 'node:assert/strict';
import { access, mkdir, statfs } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { capture, MediaError } from './runtime/capture.mjs';
import { checkBuild, openEditor, withDesktop } from './runtime/desktop.mjs';
import { director } from './runtime/director.mjs';
import { createRun, output, summary } from './runtime/manifest.mjs';
import { checkEncoder } from './runtime/media.mjs';
import {
  exportFixture,
  freightEndpoints,
  verifyExport,
} from './runtime/acceptance.mjs';
import { snapshotDigests, verifySnapshot } from './runtime/snapshots.mjs';
import {
  copyDemoWorkspace,
  copyFixture,
  demoWorkspace,
  root,
  withRecordingTemp,
} from './runtime/workspace.mjs';
import purchaseProbe from './scenes/purchase-probe.mjs';
import { scenes as subscription } from './scenes/subscription.mjs';
import httpAcceptance from './scenes/http-acceptance.mjs';
import freight from './scenes/freight.mjs';
import { enterprise } from './scenes/enterprise.mjs';
import { synchronized, caseURL } from './actions/enterprise.mjs';
import { caseRevision, publication } from './runtime/provenance.mjs';

const scenes = [
  purchaseProbe,
  ...subscription,
  httpAcceptance,
  freight,
  ...enterprise,
];
const runLimit = 180_000;
const bounded = (signal, limit = runLimit) =>
  AbortSignal.any([signal, AbortSignal.timeout(limit)]);

export function options([command, ...args]) {
  const {
    values: { scene, ai, preview },
  } = parseArgs({
    args,
    options: {
      scene: { type: 'string' },
      ai: { type: 'string', default: 'snapshot' },
      preview: { type: 'boolean' },
    },
  });
  assert(
    ['doctor', 'record', 'verify'].includes(command),
    'Expected doctor, verify or record',
  );
  assert(
    ['off', 'snapshot'].includes(ai),
    'Only offline verification is supported',
  );
  assert(!preview || command === 'record', '--preview requires record');
  if (command === 'doctor') {
    assert(!scene, 'doctor does not accept --scene');
    return { mode: command };
  }
  const ids = (scene ?? '').split(',');
  const batch = ids.map((id) => scenes.find((s) => s.id === id));
  assert(
    batch.every(Boolean),
    'Provide --scene ' +
      scenes.map((s) => s.id).join('|') +
      '. Subscription, freight and enterprise scenes require EVIDENCE_DEMO_WORKSPACE. ' +
      'Freight also requires EVIDENCE_DEMO_UPSTREAM_URL and EVIDENCE_DEMO_SETTLEMENT_URL.',
  );
  assert(new Set(ids).size === batch.length, 'Duplicate scene');
  assert(
    batch.length === 1 || batch.every((s) => enterprise.includes(s)),
    'Only enterprise scenes share a verified workspace',
  );
  return { mode: preview ? 'preview' : command, scene: batch[0], batch };
}

async function doctor(signal) {
  const report = {
    platform: process.platform + '-' + process.arch,
    verify: false,
    record: false,
  };
  try {
    report.tools = await checkEncoder(signal);
  } catch (error) {
    report.encoderError = summary(error);
  }
  try {
    await mkdir(output, { recursive: true });
    await access(output, constants.W_OK);
    const fs = await statfs(output);
    report.freeMiB = Math.floor((fs.bavail * fs.bsize) / 1048576);
    await access(path.join(root, 'apps/cli/dist/cli.js'));
    report.cli = true;
    await withDesktop(
      signal,
      async ({ dashboard, temp, appDigest, appVersion }) => {
        Object.assign(report, { appDigest, appVersion });
        const workspace = await copyFixture(temp, purchaseProbe.fixture);
        await exportFixture({ workspace, signal });
        const before = await snapshotDigests(workspace);
        Object.assign(report, before);
        const page = await openEditor(dashboard, workspace);
        report.ui = await page.evaluate(() => ({
          font: getComputedStyle(document.body).fontFamily,
          fontsLoaded: document.fonts.status === 'loaded',
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        }));
        report.verify = report.ui.fontsLoaded;
        const result = await capture(
          page,
          path.join(temp, 'probe'),
          async () =>
            page.evaluate(
              () =>
                new Promise((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(resolve)),
                ),
            ),
          signal,
        );
        verifySnapshot(before, await snapshotDigests(workspace));
        report.frames = result.frames;
        report.record =
          !!report.tools && report.verify && report.freeMiB >= 512;
      },
    );
  } catch (error) {
    report.error = summary(error);
  }
  console.log(JSON.stringify(report, null, 2));
  return report.record ? 0 : 2;
}

async function checkSnapshot(manifest, workspace, before, key, label, signal) {
  const result = { label, status: 'failed' };
  manifest.assertions.push(result);
  try {
    manifest[key] = await snapshotDigests(workspace, signal);
    verifySnapshot(before, manifest[key]);
    result.status = 'passed';
  } catch (error) {
    result.message = summary(error);
    throw error;
  }
}

async function execute({ mode, scene, batch }, control) {
  if (mode === 'doctor') return doctor(bounded(control));
  const largeCase = enterprise.includes(scene);
  const preflightLimit = largeCase ? 360000 : runLimit;
  let signal = bounded(control, preflightLimit);
  const runs = [];
  for (const entry of batch) {
    const run = await createRun(entry, mode);
    if (entry.demo) run.manifest.status = 'not-run';
    runs.push(run);
    console.log(path.relative(root, run.runDir));
  }
  const { manifest } = runs[0];
  let active = manifest;
  let exitCode = 2;

  const shoot = async (preparedWorkspace, preparedTemp) => {
    await withDesktop(
      signal,
      async ({ dashboard, temp, appDigest, appVersion }) => {
        const workspace =
          preparedWorkspace ?? (await copyFixture(temp, scene.fixture));
        if (!preparedWorkspace) {
          await scene.configure?.(workspace);
          await exportFixture({ workspace, signal });
          Object.assign(manifest, await snapshotDigests(workspace, signal));
        }
        const page = await openEditor(dashboard, workspace);
        for (const [index, entry] of batch.entries()) {
          const { runDir, manifest: current } = runs[index];
          active = current;
          current.status = 'running';
          Object.assign(current, {
            appVersion,
            appDigest,
            input: entry.fixture ?? entry.demo,
          });
          const d = director({
            page,
            workspace,
            temp,
            runDir,
            manifest: current,
            signal,
          });
          exitCode = 1;
          try {
            if (index) {
              await d.reopen();
              const business = page.getByRole('radio', { name: '业务视角' });
              if (!(await business.isChecked())) await d.click(business);
            }
            current.reducedMotion = await page.evaluate(
              () => matchMedia('(prefers-reduced-motion: reduce)').matches,
            );
            if (largeCase) await synchronized(d);
            await entry.run(d);
            if (!preparedWorkspace)
              await checkSnapshot(
                current,
                workspace,
                current,
                'afterSnapshot',
                '源模型与验收摘要未变化',
                signal,
              );
            current.status = 'passed';
            console.log(entry.id, mode, 'completed');
          } catch (error) {
            if (!signal.aborted)
              await d.story
                .screenshot({
                  path: path.join(runDir, 'diagnostics/story.png'),
                  timeout: 2000,
                })
                .catch(() => undefined);
            throw error;
          }
        }
      },
      scene.desktopSigner,
      preparedTemp,
    );
    signal.throwIfAborted();
  };

  try {
    for (const entry of batch) {
      if (entry.id === 'enterprise-accounting') caseURL('accounting');
      if (entry.id === 'enterprise-delivery') caseURL('http');
    }
    const input = scene.demo ? demoWorkspace() : undefined;
    if (scene.id === 'freight') freightEndpoints();
    await access(checkBuild);
    if (mode === 'record') manifest.tools = await checkEncoder(signal);
    if (!input) await shoot();
    else {
      await withRecordingTemp(async (temp) => {
        const preflight = (manifest.preflight = {
          startedAt: new Date().toISOString(),
          status: 'failed',
        });
        let workspace, failure;
        try {
          manifest.sourceSnapshot = await snapshotDigests(input, signal);
          workspace = await copyDemoWorkspace(temp, input, signal);
          await scene.configure?.(workspace);
          Object.assign(manifest, await snapshotDigests(workspace, signal));
          verifySnapshot(
            manifest.sourceSnapshot,
            manifest,
            'Demo copy differs from source',
          );
          await verifyExport(
            { workspace, signal },
            largeCase
              ? { timeout: preflightLimit, heapMiB: 10_240 }
              : undefined,
          );
          // Reject a source changed concurrently while the copy was verified.
          verifySnapshot(
            manifest.sourceSnapshot,
            await snapshotDigests(input, signal),
            'Demo source changed during preflight',
          );
          if (largeCase) {
            const provenance = await publication(workspace, signal);
            const caseCommit = await caseRevision(input, signal);
            for (const { manifest: m } of runs)
              Object.assign(m, provenance, {
                caseCommit,
                preflight,
                tools: manifest.tools,
                sourceSnapshot: manifest.sourceSnapshot,
                modelDigest: manifest.modelDigest,
                acceptanceDigest: manifest.acceptanceDigest,
              });
          }
          signal.throwIfAborted();
          preflight.status = 'passed';
          preflight.finishedAt = new Date().toISOString();
          // This case's exact-byte export verification is offline and precedes the
          // separately bounded desktop session (including startup and shutdown).
          if (largeCase) signal = bounded(control, 300000 * batch.length);
          await shoot(workspace, temp);
        } catch (error) {
          failure = error;
        }
        preflight.finishedAt ??= new Date().toISOString();
        const checks = [];
        // After the desktop is closed, record integrity even on a timed-out shot.
        const audit = largeCase || signal.aborted ? bounded(control) : signal;
        if (manifest.sourceSnapshot)
          checks.push(
            checkSnapshot(
              manifest,
              input,
              manifest.sourceSnapshot,
              'afterSourceSnapshot',
              '案例源模型与验收摘要未变化',
              audit,
            ),
          );
        if (manifest.modelDigest)
          checks.push(
            checkSnapshot(
              manifest,
              workspace,
              manifest,
              'afterSnapshot',
              '录制副本模型与验收摘要未变化',
              audit,
            ),
          );
        const rejected = (await Promise.allSettled(checks)).find(
          (result) => result.status === 'rejected',
        );
        for (const { manifest: m } of runs.slice(1)) {
          m.afterSnapshot = manifest.afterSnapshot;
          m.afterSourceSnapshot = manifest.afterSourceSnapshot;
        }
        if (rejected) throw rejected.reason;
        if (manifest.caseCommit)
          assert.equal(
            await caseRevision(input, audit),
            manifest.caseCommit,
            'Case revision changed',
          );
        if (failure) throw failure;
        if (!largeCase) signal.throwIfAborted();
      });
    }
    control.throwIfAborted();
    for (const { manifest: m } of runs) console.log(m.scene, mode, m.status);
    return 0;
  } catch (error) {
    const interrupted = control.aborted || signal.aborted;
    for (const { manifest: m } of runs) {
      if (m.status === 'not-run' && m !== active) continue;
      if (m.status !== 'not-run')
        m.status = interrupted ? 'interrupted' : 'failed';
      m.failure = {
        scene: active.scene,
        shot: active.shots.find((s) => s.status === 'failed')?.id,
        assertion: active.assertions.find((a) => a.status === 'failed')?.label,
        message: summary(error),
      };
    }
    console.error(active.scene, active.status, active.failure);
    return error instanceof MediaError ? 3 : exitCode;
  } finally {
    for (const { manifest: m, save } of runs) {
      m.finishedAt = new Date().toISOString();
      await save();
    }
  }
}

if (import.meta.main) {
  const control = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => control.abort());
  try {
    process.exitCode = await execute(
      options(process.argv.slice(2)),
      control.signal,
    );
  } catch (error) {
    console.error(summary(error));
    process.exitCode = 2;
  }
}
