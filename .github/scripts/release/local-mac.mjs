import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import {
  releaseDir,
  verifyLocal,
} from '../../../apps/desktop/scripts/release-assets.mjs';

const env = process.env;
const gh = (...args) =>
  execFileSync('gh', args, { encoding: 'utf8', timeout: 90_000 }).trim();
const api = (route, ...args) =>
  gh(
    'api',
    '-H',
    'X-GitHub-Api-Version: 2026-03-10',
    `repos/{owner}/{repo}/actions/${route}`,
    ...args,
  );

// A job timeout starts after acquisition. Isolate the queue in a cancellable
// workflow so an offline Mac cannot hold up its parent for 24 hours.
export async function waitForMac({
  status,
  acquired,
  cancel,
  sha,
  now = Date.now,
  sleep = delay,
}) {
  const start = now();
  let started = false;
  let completed = false;
  try {
    for (;;) {
      const run = status();
      completed = run.status === 'completed';
      assert.equal(run.head_sha, sha, 'Mac workflow ref moved');
      if (completed) {
        assert.equal(
          run.conclusion,
          'success',
          'Local Mac build did not succeed',
        );
        return;
      }
      started ||= acquired();
      assert(
        now() - start < (started ? 51 : 5) * 60_000,
        'Local Mac timed out',
      );
      await sleep(15_000);
    }
  } finally {
    if (!completed) cancel();
  }
}

async function main() {
  const cli = process.argv[2] === 'cli';
  const inputs = cli
    ? { cli_run: env.GITHUB_RUN_ID }
    : { preview_version: env.PREVIEW_VERSION, cli: env.RELEASE_CLI };
  const response = JSON.parse(
    api(
      'workflows/desktop-mac.yml/dispatches',
      '-f',
      `ref=${env.GITHUB_REF_NAME}`,
      ...Object.entries(inputs).flatMap(([key, value]) => [
        '-f',
        `inputs[${key}]=${value}`,
      ]),
    ),
  );
  const id = response.workflow_run_id;
  assert(Number.isSafeInteger(id), 'Missing Mac run ID');
  console.log(`Local Mac: ${response.html_url}`);
  const route = `runs/${id}`;
  await waitForMac({
    status: () => JSON.parse(api(route)),
    acquired: () =>
      JSON.parse(api(`${route}/jobs`)).jobs.some((job) => job.runner_id > 0),
    cancel: () => api(`${route}/cancel`, '-X', 'POST'),
    sha: env.GITHUB_SHA,
  });
  if (cli) return;
  const dir = path.join(releaseDir, 'darwin-arm64');
  gh('run', 'download', String(id), '-n', 'darwin-arm64', '-D', dir);
  await verifyLocal(dir, 'darwin-arm64');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
