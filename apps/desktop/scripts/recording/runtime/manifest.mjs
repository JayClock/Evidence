import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { root } from './workspace.mjs';

export const output = path.join(root, 'dist/recording');

export function summary(error) {
  return error.message
    .replaceAll(root, '<repo>/')
    .replaceAll(
      /(?:\/private)?\/(?:Users|var|tmp|home)\/\S+|[A-Za-z]:\\\S+/g,
      '<private>',
    )
    .slice(0, 1200);
}

export async function createRun(scene, mode) {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8', cwd: root }).trim();
  const runId =
    new Date().toISOString().replace(/[:.]/g, '-') +
    '-' +
    randomUUID().slice(0, 8);
  const runDir = path.join(output, runId);
  const manifest = {
    runId,
    scene: scene.id,
    mode,
    ai: 'off',
    generation: 'not-run',
    review: 'pending',
    platform: process.platform + '-' + process.arch,
    node: process.version,
    recorderSha: git('rev-parse', 'HEAD'),
    dirty: !!git('status', '--porcelain'),
    startedAt: new Date().toISOString(),
    status: 'running',
    assertions: [],
    shots: [],
  };
  await mkdir(output, { recursive: true });
  await mkdir(runDir, { mode: 0o700 });
  for (const dir of ['clips', 'evidence', 'diagnostics'])
    await mkdir(path.join(runDir, dir));
  const save = async () => {
    const temp = path.join(runDir, 'manifest.tmp');
    await writeFile(temp, JSON.stringify(manifest, null, 2) + '\n');
    await rename(temp, path.join(runDir, 'manifest.json'));
  };
  await save();
  return { runDir, manifest, save };
}
