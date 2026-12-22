import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  commit,
  copySource,
  git,
  json,
  localGitEnv,
  put,
  remote,
  tempDir,
} from './checkout-test-support.mjs';

const name = 'commodity-rfp';
const workflow = 'workflows/order-evolution';
const missingSha = '0'.repeat(40);
const usage = 'Usage: pnpm examples:fetch [--check] <name> [name...]';

function fixture(t) {
  const root = tempDir(t);
  const workspace = join(root, 'evidence');
  for (const file of ['fetch.mjs', 'checkout.mjs'])
    copySource(workspace, `tools/examples/${file}`);
  const first = remote(root, name, (dir) => {
    put(join(dir, 'tracked.md'), 'first\n');
    put(join(dir, '.gitignore'), 'output.md\n');
  });
  const nested = remote(root, 'order-evolution', (dir) =>
    put(join(dir, 'model.md'), 'nested\n'),
  );
  const lock = { [name]: first.revision, [workflow]: nested.revision };
  const writeLock = () => json(join(workspace, 'examples.lock.json'), lock);
  writeLock();
  const examples = join(workspace, 'examples');
  const snapshot = join(examples, name);
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [join(workspace, 'tools/examples/fetch.mjs'), ...args],
      {
        cwd: root,
        env: localGitEnv(root),
        encoding: 'utf8',
      },
    );
  return { first, lock, writeLock, examples, snapshot, root, workspace, run };
}

function success(result) {
  assert.equal(result.status, 0, result.stderr);
}

function failure(result, diagnostic) {
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, diagnostic);
}

test('requires explicit names and validates every selection before creating examples/', (t) => {
  const { run, examples, lock, writeLock } = fixture(t);
  for (const args of [[], ['--check']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), usage);
  }
  for (const invalid of ['unknown', '../commodity-rfp', 'constructor'])
    failure(run(name, invalid), /Unknown example/);
  lock[workflow] = 'HEAD';
  writeLock();
  failure(
    run(name, workflow),
    /Invalid locked revision for workflows\/order-evolution: HEAD/,
  );
  assert.equal(existsSync(examples), false);
});

test('fetches only named directories and checks a clean matching branch offline', (t) => {
  const { run, examples, snapshot, root, lock } = fixture(t);
  failure(
    run('--check', name),
    /Missing commodity-rfp.*examples:fetch commodity-rfp/,
  );
  success(run(name));
  assert.deepEqual(readdirSync(examples), [name]);
  assert.equal(git(snapshot, 'rev-parse', 'HEAD'), lock[name]);
  assert.equal(git(snapshot, 'branch', '--show-current'), '');
  success(run(name, workflow));
  assert.equal(
    git(join(examples, workflow), 'rev-parse', 'HEAD'),
    lock[workflow],
  );

  git(snapshot, 'switch', '-c', 'local-application');
  rmSync(join(root, 'remotes'), { recursive: true });
  const result = run('--check', name, workflow);
  success(result);
  assert.equal(
    result.stdout,
    `${name} ${lock[name]}\n${workflow} ${lock[workflow]}\n`,
  );
  success(run(name));
  assert.equal(git(snapshot, 'branch', '--show-current'), 'local-application');
});

test('reports unreachable remotes separately from unavailable commits and can retry', (t) => {
  const { run, first, examples, lock, writeLock } = fixture(t);
  lock[name] = missingSha;
  writeLock();
  failure(run(name), /Locked commit is unavailable[\s\S]*git fetch/);
  assert.deepEqual(readdirSync(examples), []);
  lock[name] = first.revision;
  writeLock();
  success(run(name));
  rmSync(join(examples, name), { recursive: true });
  rmSync(first.directory, { recursive: true });
  failure(run(name), /Unable to reach remote[\s\S]*git ls-remote/);
  assert.deepEqual(readdirSync(examples), []);
});

test('preserves manual branches, tracked edits and untracked files before syncing', (t) => {
  const { run, first, snapshot, lock, writeLock } = fixture(t);
  success(run(name));
  git(snapshot, 'switch', '-c', 'local-application');
  const tracked = join(snapshot, 'tracked.md');
  const untracked = join(snapshot, 'local.md');
  put(join(first.directory, 'tracked.md'), 'next\n');
  lock[name] = commit(first.directory);
  writeLock();
  failure(run(name), /Found HEAD.*clean detached checkout/);
  assert.equal(git(snapshot, 'branch', '--show-current'), 'local-application');
  git(snapshot, 'switch', '--detach');
  failure(run('--check', name), /Found HEAD/);
  put(tracked, 'working copy\n');
  failure(run(name), /Local changes/);
  assert.equal(readFileSync(tracked, 'utf8'), 'working copy\n');
  git(snapshot, 'add', 'tracked.md');
  put(tracked, 'first\n');
  failure(run(name), /Local changes/);
  assert.equal(git(snapshot, 'show', ':tracked.md'), 'working copy');
  git(snapshot, 'restore', '--staged', 'tracked.md');
  put(untracked, 'own notes\n');
  failure(run('--check', name), /Local changes/);
  failure(run(name), /Local changes/);
  assert.equal(readFileSync(untracked, 'utf8'), 'own notes\n');
  assert.equal(git(snapshot, 'rev-parse', 'HEAD'), first.revision);
  rmSync(untracked);
  success(run(name));
  assert.equal(git(snapshot, 'rev-parse', 'HEAD'), lock[name]);
  assert.equal(readFileSync(tracked, 'utf8'), 'next\n');
});

test('protects ignored local files during a detached update', (t) => {
  const { run, first, snapshot, lock, writeLock } = fixture(t);
  success(run(name));
  const ignored = join(snapshot, 'output.md');
  put(ignored, 'local output\n');
  put(join(first.directory, '.gitignore'), '');
  put(join(first.directory, 'output.md'), 'published output\n');
  lock[name] = commit(first.directory);
  writeLock();
  failure(run(name), /would be overwritten|would be lost/);
  assert.equal(git(snapshot, 'rev-parse', 'HEAD'), first.revision);
  assert.equal(readFileSync(ignored, 'utf8'), 'local output\n');
  rmSync(ignored);
  success(run(name));
  assert.equal(readFileSync(ignored, 'utf8'), 'published output\n');
});

test(
  'rejects symlinked roots, parents, targets and Git metadata',
  { skip: process.platform === 'win32' },
  (t) => {
    const { run, examples, snapshot, root } = fixture(t);
    const outside = join(root, 'outside');
    mkdirSync(outside);
    symlinkSync(outside, examples);
    failure(run(name), /without symlinks/);
    rmSync(examples);
    mkdirSync(examples);
    const workflows = join(examples, 'workflows');
    symlinkSync(outside, workflows);
    failure(run(workflow), /without symlinks/);
    rmSync(workflows);
    symlinkSync(outside, snapshot);
    failure(run(name), /without symlinks/);
    rmSync(snapshot);
    mkdirSync(snapshot);
    failure(run(name), /Expected a separate Git checkout/);
    symlinkSync(outside, join(snapshot, '.git'));
    failure(run(name), /without symlinks/);
    assert.deepEqual(readdirSync(outside), []);
  },
);
