// Alternate order as well as executables, comparing the very same workspace.
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  copyExample,
  treeDigest,
} from '../../apps/desktop/scripts/recording/runtime/workspace.mjs';
import { summary } from './performance-metrics.mjs';

const [baseline, candidate = 'apps/cli/dist/cli.js', n = '30'] =
  process.argv.slice(2);
const count = Number(n);
assert(
  baseline && Number.isSafeInteger(count) && count > 0,
  'Expected baseline CLI path, optional candidate path and sample count',
);
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const run = resolve('dist/p6', sha, randomUUID());
mkdirSync(run, { recursive: true, mode: 0o700 });
console.log(run);
const project = await copyExample(run, 'commodity-rfp');
const files = [baseline, candidate].map((f) => resolve(f));
const hash = (data) => createHash('sha256').update(data).digest('hex');
const report = {
  sha,
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  source: await treeDigest(project),
  entryDigests: files.map((f) => hash(readFileSync(f))),
  count,
  warmup: 5,
  samples: [],
  status: 'failed',
};
function measure(index) {
  const start = performance.now();
  const result = spawnSync(
    process.execPath,
    [files[index], 'check', '--json'],
    {
      cwd: project,
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 32 * 1024 * 1024,
      env: { ...process.env, NO_COLOR: '1' },
    },
  );
  const ms = performance.now() - start;
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert(JSON.parse(result.stdout).valid);
  return { ms, output: hash(JSON.stringify([result.stdout, result.stderr])) };
}
try {
  for (let i = 0; i < count + report.warmup; i++) {
    const pair = [0, 1];
    for (const index of [i % 2, 1 - (i % 2)]) pair[index] = measure(index);
    const [a, b] = pair;
    assert.equal(a.output, b.output, 'check stdout/stderr changed');
    if (i === 0) report.output = a.output;
    assert.equal(a.output, report.output, 'check changed between samples');
    if (i >= report.warmup)
      report.samples.push({ baselineMs: a.ms, candidateMs: b.ms });
  }
  assert.equal(await treeDigest(project), report.source);
  report.summary = summary(report.samples);
  report.status = 'passed';
  console.log(report.summary);
} finally {
  writeFileSync(join(run, 'cli-samples.json'), JSON.stringify(report, null, 2));
}
