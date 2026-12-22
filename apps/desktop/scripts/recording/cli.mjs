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
} from './runtime/workspace.mjs';
import purchaseProbe from './scenes/purchase-probe.mjs';
import { scenes as subscription } from './scenes/subscription.mjs';
import httpAcceptance from './scenes/http-acceptance.mjs';
import freight from './scenes/freight.mjs';

const scenes = [purchaseProbe, ...subscription, httpAcceptance, freight];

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
      '. Subscription and freight require EVIDENCE_DEMO_WORKSPACE. ' +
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

async function execute({ mode, scene }, signal) {
  if (mode === 'doctor') return doctor(signal);
  const { runDir, manifest, save } = await createRun(scene, mode);
  console.log(path.relative(root, runDir));
  let exitCode = 2;
  try {
    if (scene.demo) manifest.status = 'not-run';
    const input = scene.demo ? demoWorkspace() : undefined;
    if (scene.id === 'freight') freightEndpoints();
    await access(checkBuild);
    if (mode === 'record') manifest.tools = await checkEncoder(signal);
    await withDesktop(
      signal,
      async ({ dashboard, temp, appDigest, appVersion }) => {
        const workspace = scene.fixture
          ? await copyFixture(temp, scene.fixture)
          : await copyDemoWorkspace(temp, input);
        await scene.configure?.(workspace);
        if (scene.fixture) await exportFixture({ workspace, signal });
        else await verifyExport({ workspace, signal });
        manifest.status = 'running';
        Object.assign(manifest, {
          appVersion,
          appDigest,
          input: scene.fixture ?? scene.demo,
          ...(await snapshotDigests(workspace)),
        });
        const page = await openEditor(dashboard, workspace);
        manifest.reducedMotion = await page.evaluate(
          () => matchMedia('(prefers-reduced-motion: reduce)').matches,
        );
        const d = director({ page, workspace, temp, runDir, manifest, signal });
        exitCode = 1;
        try {
          await scene.run(d);
          await d.check('源模型与验收摘要未变化', async () => {
            manifest.afterSnapshot = await snapshotDigests(workspace);
            verifySnapshot(manifest, manifest.afterSnapshot);
            return manifest.afterSnapshot;
          });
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
    );
    signal.throwIfAborted();
    manifest.status = 'passed';
    console.log(scene.id, mode, manifest.status);
    return 0;
  } catch (error) {
    if (signal.aborted) manifest.status = 'interrupted';
    else if (manifest.status !== 'not-run') manifest.status = 'failed';
    manifest.failure = {
      shot: manifest.shots.find((s) => s.status === 'failed')?.id,
      assertion: manifest.assertions.find((a) => a.status === 'failed')?.label,
      message: summary(error),
    };
    console.error(scene.id, manifest.failure);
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
      AbortSignal.any([control.signal, AbortSignal.timeout(180000)]),
    );
  } catch (error) {
    console.error(summary(error));
    process.exitCode = 2;
  }
}
