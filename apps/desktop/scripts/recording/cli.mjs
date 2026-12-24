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
import enterpriseWhatif from './scenes/enterprise-whatif.mjs';

const scenes = [
  purchaseProbe,
  ...subscription,
  httpAcceptance,
  freight,
  enterpriseWhatif,
];
const runLimit = 180_000;
const bounded = (signal) =>
  AbortSignal.any([signal, AbortSignal.timeout(runLimit)]);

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
  const selected = scenes.find((s) => s.id === scene);
  assert(
    selected,
    'Provide --scene ' +
      scenes.map((s) => s.id).join('|') +
      '. Subscription, freight and enterprise-whatif require EVIDENCE_DEMO_WORKSPACE. ' +
      'Freight also requires EVIDENCE_DEMO_UPSTREAM_URL and EVIDENCE_DEMO_SETTLEMENT_URL.',
  );
  return { mode: preview ? 'preview' : command, scene: selected };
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

async function execute({ mode, scene }, control) {
  let signal = bounded(control);
  if (mode === 'doctor') return doctor(signal);
  const { runDir, manifest, save } = await createRun(scene, mode);
  console.log(path.relative(root, runDir));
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
        manifest.status = 'running';
        Object.assign(manifest, {
          appVersion,
          appDigest,
          input: scene.fixture ?? scene.demo,
        });
        const page = await openEditor(dashboard, workspace);
        manifest.reducedMotion = await page.evaluate(
          () => matchMedia('(prefers-reduced-motion: reduce)').matches,
        );
        const d = director({ page, workspace, temp, runDir, manifest, signal });
        exitCode = 1;
        try {
          await scene.run(d);
          if (!preparedWorkspace)
            await checkSnapshot(
              manifest,
              workspace,
              manifest,
              'afterSnapshot',
              '源模型与验收摘要未变化',
              signal,
            );
        } catch (error) {
          // Capture only the story region, keeping system and configuration details private.
          if (!signal.aborted)
            await d.story
              .screenshot({
                path: path.join(runDir, 'diagnostics/story.png'),
                timeout: 2000,
              })
              .catch(() => undefined);
          throw error;
        }
      },
      scene.desktopSigner,
      preparedTemp,
    );
    signal.throwIfAborted();
  };

  try {
    if (scene.demo) manifest.status = 'not-run';
    const input = scene.demo ? demoWorkspace() : undefined;
    if (scene.id === 'freight') freightEndpoints();
    await access(checkBuild);
    if (mode === 'record') manifest.tools = await checkEncoder(signal);
    if (!input) await shoot();
    else {
      await withRecordingTemp(async (temp) => {
        const largeCase = scene === enterpriseWhatif;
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
            largeCase ? { timeout: runLimit, heapMiB: 10_240 } : undefined,
          );
          // Reject a source changed concurrently while the copy was verified.
          verifySnapshot(
            manifest.sourceSnapshot,
            await snapshotDigests(input, signal),
            'Demo source changed during preflight',
          );
          signal.throwIfAborted();
          preflight.status = 'passed';
          preflight.finishedAt = new Date().toISOString();
          // This case's exact-byte export verification is offline and precedes the
          // separately bounded desktop session (including startup and shutdown).
          if (largeCase) signal = bounded(control);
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
        if (failure) throw failure;
        if (rejected) throw rejected.reason;
        if (!largeCase) signal.throwIfAborted();
      });
    }
    control.throwIfAborted();
    manifest.status = 'passed';
    console.log(scene.id, mode, manifest.status);
    return 0;
  } catch (error) {
    if (control.aborted || (signal.aborted && manifest.status !== 'not-run'))
      manifest.status = 'interrupted';
    else if (manifest.status !== 'not-run') manifest.status = 'failed';
    manifest.failure = {
      shot: manifest.shots.find((s) => s.status === 'failed')?.id,
      assertion: manifest.assertions.find((a) => a.status === 'failed')?.label,
      message: summary(error),
    };
    console.error(scene.id, manifest.status, manifest.failure);
    return error instanceof MediaError ? 3 : exitCode;
  } finally {
    manifest.finishedAt = new Date().toISOString();
    await save();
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
