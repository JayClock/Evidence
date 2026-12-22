import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function tempDir(t) {
  const root = mkdtempSync(join(tmpdir(), 'evidence-example-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

export function put(path, contents) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
}

export function json(path, value) {
  put(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function copySource(root, path) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(new URL(`../../${path}`, import.meta.url), target);
}

export function git(cwd, ...args) {
  const { status, stdout, stderr } = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
  });
  assert.equal(status, 0, stderr);
  return stdout.trim();
}

export function commit(directory) {
  git(directory, 'add', '-A');
  git(
    directory,
    '-c',
    'user.name=Snapshot Test',
    '-c',
    'user.email=snapshot@example.test',
    'commit',
    '--quiet',
    '--no-gpg-sign',
    '-m',
    'test snapshot',
  );
  return git(directory, 'rev-parse', 'HEAD');
}

export function remote(root, id, populate) {
  const directory = join(root, 'remotes', `example-${id}.git`);
  mkdirSync(directory, { recursive: true });
  git(directory, 'init', '--quiet', '--template=');
  populate(directory);
  return { directory, revision: commit(directory) };
}

export function localGitEnv(root) {
  return {
    ...process.env,
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: `url.${pathToFileURL(join(root, 'remotes')).href}/.insteadOf`,
    GIT_CONFIG_VALUE_0: 'https://github.com/evidence-modeling/',
  };
}
