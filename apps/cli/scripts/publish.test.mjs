import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { execute, root, tarballName } from './packages.mjs';

// The publish job runs on Linux. Give the subprocess only a recording npm
// executable on PATH; never inherit registry credentials or run a real publish.
const linuxPublisher = { skip: process.platform === 'win32' };
async function fixture(t, version) {
  const cwd = await mkdtemp(
    path.join(await realpath(tmpdir()), 'cli publish '),
  );
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const cli = path.join(cwd, 'apps/cli');
  const dir = path.join(cwd, 'dist/npm-release/tarballs');
  await mkdir(path.join(cli, 'scripts'), { recursive: true });
  await mkdir(dir, { recursive: true });
  await symlink(path.join(root, '.github'), path.join(cwd, '.github'));
  for (const file of ['packages.mjs', 'publish.mjs'])
    await copyFile(
      new URL(file, import.meta.url),
      path.join(cli, 'scripts', file),
    );
  await writeFile(path.join(cli, 'package.json'), JSON.stringify({ version }));
  const archive = path.join(dir, tarballName(version));
  const bytes = 'tested archive';
  const digest = createHash('sha256').update(bytes).digest('hex');
  const integrity =
    'sha512-' + createHash('sha512').update(bytes).digest('base64');
  await writeFile(archive, bytes);
  await writeFile(
    path.join(dir, 'SHA256SUMS.txt'),
    `${digest}  ${path.basename(archive)}\n`,
  );
  const log = path.join(cwd, 'calls');
  await writeFile(log, '');
  await writeFile(
    path.join(cwd, 'npm'),
    `#!/bin/sh
printf '%s\\n' "$*" >> calls
case "$1" in
  view) if [ -f published ]; then printf '"%s"' "$INTEGRITY"; else echo E404 >&2; exit 1; fi ;;
  publish) : > published ;;
  *) exit 2 ;;
esac\n`,
    { mode: 0o755 },
  );
  const run = (env = {}) =>
    execute(process.execPath, ['apps/cli/scripts/publish.mjs'], {
      cwd,
      env: {
        PATH: cwd,
        INTEGRITY: integrity,
        GITHUB_ACTIONS: 'true',
        GITHUB_REPOSITORY: 'evidence-modeling/Evidence',
        GITHUB_REF: `refs/tags/cli-v${version}`,
        CLI_DRY_RUN: 'false',
        ...env,
      },
    });
  return { archive, run, calls: () => readFile(log, 'utf8') };
}

it(
  'previews the checked archive without registry access even on a live tag',
  linuxPublisher,
  async (t) => {
    const { archive, run, calls } = await fixture(t, '1.0.0-rc.1');
    const preview = { NX_DRY_RUN: 'true' };
    assert.match(
      (await run(preview)).stdout,
      /cli@1\.0\.0-rc\.1 .*with tag next/,
    );
    await writeFile(archive, 'repacked');
    await assert.rejects(run(preview), /Unverified npm archive/);
    await assert.rejects(run(), /Unverified npm archive/);
    assert.equal(await calls(), '');
  },
);

it(
  'rejects local, fork, wrong-tag and rehearsal publishes before registry access',
  linuxPublisher,
  async (t) => {
    const { run, calls } = await fixture(t, '1.0.0');
    for (const env of [
      { GITHUB_ACTIONS: undefined },
      { GITHUB_REPOSITORY: 'fork/Evidence' },
      { GITHUB_REF: 'refs/tags/v1.0.0' },
      { CLI_DRY_RUN: 'true' },
    ])
      await assert.rejects(
        run(env),
        /only supported in a non-dry-run release workflow/,
      );
    assert.equal(await calls(), '');
  },
);

it(
  'publishes the tested archive once and rejects conflicting retry bytes',
  linuxPublisher,
  async (t) => {
    const { archive, run, calls } = await fixture(t, '1.0.0');
    await run();
    await run();
    await assert.rejects(
      run({ INTEGRITY: 'sha512-conflict' }),
      /different bytes/,
    );
    const publishes = (await calls())
      .split('\n')
      .filter((line) => line.startsWith('publish '));
    assert.equal(publishes.length, 1);
    assert.ok(publishes[0].startsWith(`publish ${archive} --tag latest `));
    assert.match(publishes[0], /--provenance/);
  },
);
