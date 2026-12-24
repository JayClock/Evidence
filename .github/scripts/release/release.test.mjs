import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { parse } from 'yaml';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseTag, releaseInfo } from './version.mjs';
import { waitForMac } from './local-mac.mjs';
import {
  inventory,
  targets,
  verifyGithubAssets,
} from '../../../apps/desktop/scripts/release-assets.mjs';

function checkout(t, group, version) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'release-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const app = path.join(cwd, 'apps', group);
  mkdirSync(app, { recursive: true });
  writeFileSync(path.join(app, 'package.json'), JSON.stringify({ version }));
  const output = path.join(cwd, 'outputs');
  function run(script, args, env) {
    const entry = fileURLToPath(new URL(script, import.meta.url));
    execFileSync(process.execPath, [entry, ...args], {
      cwd,
      stdio: 'pipe',
      env: { PATH: cwd, GITHUB_OUTPUT: output, RUNNER_TEMP: cwd, ...env },
    });
  }
  return { cwd, app, output, run };
}

it('bounds offline and stalled Mac jobs without cancelling completed builds', async () => {
  let time = 0;
  let cancelled = false;
  const run = { head_sha: 'release', status: 'queued' };
  const mac = {
    status: () => run,
    acquired: () => run.status === 'in_progress',
    cancel: () => {
      cancelled = true;
    },
    sha: run.head_sha,
    now: () => time,
    sleep: async (ms) => {
      time += ms;
    },
  };
  await assert.rejects(waitForMac(mac), /timed out/);
  assert.equal(time, 300_000);
  assert.equal(cancelled, true);
  time = 0;
  cancelled = false;
  run.status = 'in_progress';
  await assert.rejects(waitForMac(mac), /timed out/);
  assert.equal(time, 51 * 60_000);
  assert.equal(cancelled, true);
  cancelled = false;
  run.status = 'completed';
  run.conclusion = 'failure';
  await assert.rejects(waitForMac(mac), /did not succeed/);
  run.conclusion = 'success';
  await waitForMac(mac);
  assert.equal(cancelled, false);
  run.head_sha = 'other';
  await assert.rejects(waitForMac(mac), /ref moved/);
});

it('rejects ambiguous versions and tags belonging to the other product', () => {
  for (const version of ['1.0.0+build', 'v1.0.0', '1.0.0-rc.01', ' 1.0.0'])
    assert.throws(() => releaseInfo('cli', version), /SemVer/);
  assert.throws(() => parseTag('desktop', 'cli-v1.0.0'), /Invalid desktop tag/);
  assert.throws(() => parseTag('cli', 'v1.0.0'), /Invalid cli tag/);
});

it(
  'uses only the matching Nx changelog section for CLI notes and keeps Latest for desktop',
  { skip: process.platform === 'win32' },
  (t) => {
    const { cwd, app, run } = checkout(t, 'cli', '1.0.0-rc.1');
    const env = {
      GITHUB_REF: 'refs/tags/cli-v1.0.0-rc.1',
      RELEASE_TAG: 'cli-v1.0.0-rc.1',
      RELEASE_VERSION: '1.0.0-rc.1',
      RELEASE_PRERELEASE: 'true',
    };
    writeFileSync(
      path.join(app, 'CHANGELOG.md'),
      '## 1.0.0-rc.10\nWrong version\n',
    );
    assert.throws(
      () => run('verify.mjs', ['cli'], env),
      /missing the 1.0.0-rc.1 section/,
    );
    writeFileSync(
      path.join(app, 'CHANGELOG.md'),
      '## [1.0.0-rc.1](url)\n### Fixes\nCorrect notes\n## 0.9.0\nOlder notes',
    );
    run('verify.mjs', ['cli'], env);
    const workflow = parse(
      readFileSync(
        new URL('../../workflows/release-cli.yml', import.meta.url),
        'utf8',
      ),
    );
    const script = workflow.jobs['github-release'].steps.at(-1).run;
    symlinkSync(
      fileURLToPath(new URL('../../', import.meta.url)),
      path.join(cwd, '.github'),
    );
    symlinkSync(process.execPath, path.join(cwd, 'node'));
    writeFileSync(
      path.join(cwd, 'gh'),
      '#!/bin/sh\nif [ "$2" = view ]; then exit "$VIEW_STATUS"; fi\necho "$*" > release\n',
      { mode: 0o755 },
    );
    const publish = (status) =>
      execFileSync('/bin/bash', ['-ec', script], {
        cwd,
        env: { PATH: cwd, RUNNER_TEMP: cwd, VIEW_STATUS: status, ...env },
      });
    publish('1');
    assert.equal(
      readFileSync(path.join(cwd, 'cli-notes.md'), 'utf8'),
      '### Fixes\nCorrect notes\n',
    );
    assert.match(
      readFileSync(path.join(cwd, 'release'), 'utf8'),
      /create cli-v1\.0\.0-rc\.1 .*--latest=false .*--prerelease=true/,
    );
    publish('0');
    assert.match(
      readFileSync(path.join(cwd, 'release'), 'utf8'),
      /upload cli-v1\.0\.0-rc\.1 .*--clobber/,
    );
  },
);

it('keeps desktop preview overrides out of public releases', (t) => {
  const { app, output, run } = checkout(t, 'desktop', '1.0.0');
  const env = {
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    INPUT_TAG: 'v1.1.0-rc.1',
    INPUT_PRERELEASE: 'true',
  };
  assert.throws(() => run('verify.mjs', ['desktop'], env), /to match v1.1.0/);
  assert.throws(
    () => run('verify.mjs', ['desktop'], { ...env, INPUT_TAG: 'v1.0.0' }),
    /channel must match/,
  );
  env.INPUT_DRAFT = 'true';
  run('verify.mjs', ['desktop'], env);
  assert.match(
    readFileSync(output, 'utf8'),
    /tag=v1.1.0-rc.1\nversion=1.1.0-rc.1\nprerelease=true/,
  );
  run('desktop-release.mjs', ['preview-version'], {
    ...env,
    RELEASE_VERSION: '1.1.0-rc.1',
  });
  assert.equal(
    JSON.parse(readFileSync(path.join(app, 'package.json'))).version,
    '1.1.0-rc.1',
  );
});

it('combines desktop assets and rejects Intel Mac or replaced installers before publication', async (t) => {
  const { cwd, run } = checkout(t, 'desktop', '1.0.0');
  for (const target of targets) {
    const dir = path.join(cwd, 'release-artifacts', target);
    mkdirSync(dir, { recursive: true });
    const [os, arch] = target.split('-');
    const names = {
      darwin: [`App-${arch}.dmg`, `App-darwin-${arch}-1.zip`],
      linux: ['app.deb', 'app.rpm'],
      win32: ['App.exe', 'App-full.nupkg', 'RELEASES'],
    }[os];
    for (const name of names) writeFileSync(path.join(dir, name), name);
    writeFileSync(
      path.join(dir, `SHA256SUMS-${target}.txt`),
      await inventory(dir, target),
    );
  }
  const finalize = () =>
    run('desktop-release.mjs', ['finalize'], {
      RELEASE_TAG: 'v1.0.0',
      RELEASE_VERSION: '1.0.0',
      SKIP_PUBLISH: 'true',
    });
  finalize();
  const manifest = readFileSync(path.join(cwd, 'SHA256SUMS.txt'), 'utf8');
  const assets = manifest
    .trim()
    .split('\n')
    .map((line) => {
      const [digest, name] = line.split('  ');
      return { name, digest: `sha256:${digest}` };
    });
  assert.throws(
    () =>
      verifyGithubAssets(
        manifest + `${'a'.repeat(64)}  App-x64.dmg\n`,
        assets,
        false,
      ),
    /Unexpected asset: App-x64.dmg/,
  );
  verifyGithubAssets(manifest, assets, false);
  assert.throws(
    () => verifyGithubAssets(manifest, assets, true),
    /Missing assets: SHA256SUMS/,
  );
  assets.push({
    name: 'SHA256SUMS.txt',
    digest: `sha256:${hash('sha256', manifest)}`,
  });
  verifyGithubAssets(manifest, assets, true);
  assets[0].digest = 'sha256:changed';
  for (const published of [true, false])
    assert.throws(
      () => verifyGithubAssets(manifest, assets, published),
      /GitHub asset mismatch/,
    );
  writeFileSync(
    path.join(cwd, 'release-artifacts/linux-x64/app.deb'),
    'changed',
  );
  assert.throws(finalize, /Checksum mismatch for linux-x64/);
});
