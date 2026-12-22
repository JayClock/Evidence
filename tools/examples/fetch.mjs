import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../examples/', import.meta.url));
const lock = JSON.parse(
  readFileSync(join(root, '../examples.lock.json'), 'utf8'),
);
const { values, positionals } = parseArgs({
  options: { check: { type: 'boolean' } },
  allowPositionals: true,
});
const names = positionals.length ? positionals : Object.keys(lock);
if (!names.length || Array.isArray(lock))
  throw Error('Empty or invalid example lock');
for (const name of names) {
  if (
    !/^(?:workflows\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) ||
    !Object.hasOwn(lock, name) ||
    typeof lock[name] !== 'string' ||
    !/^[0-9a-f]{40}$/.test(lock[name])
  )
    throw Error(`Unknown example or invalid revision: ${name}`);
}

function git(cwd, ...args) {
  return execFileSync('git', ['-c', 'core.longpaths=true', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

function entry(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

function checkout(name) {
  const revision = lock[name];
  const url = `https://github.com/evidence-modeling/example-${basename(name)}.git`;
  const path = join(root, name);
  const parent = dirname(path);
  if (entry(root)?.isSymbolicLink() || entry(parent)?.isSymbolicLink())
    throw Error(`Unexpected symlink: ${parent}`);
  const existing = entry(path);
  if (existing) {
    // Never let Git discover the enclosing monorepo or switch a contributor's branch.
    if (!existing.isDirectory() || !entry(join(path, '.git'))?.isDirectory()) {
      throw Error(
        `Expected a separate Git checkout at ${path}. Move it aside first.`,
      );
    }
    if (git(path, 'status', '--porcelain', '--untracked-files=normal')) {
      throw Error(
        `Local changes in ${path}. Commit or move them before syncing.`,
      );
    }
    if (git(path, 'rev-parse', 'HEAD') === revision) return;
    if (values.check || git(path, 'branch', '--show-current')) {
      throw Error(
        `${name} must be at ${revision}. Use a clean detached checkout to sync.`,
      );
    }
  } else if (values.check) {
    throw Error(`Missing ${name}. Run pnpm examples:fetch first.`);
  }
  mkdirSync(parent, { recursive: true });
  const work = existing ? path : mkdtempSync(join(parent, '.fetch-'));
  try {
    if (!existing) {
      git(work, 'init', '--quiet');
      git(work, 'remote', 'add', 'origin', url);
    }
    git(work, 'fetch', '--quiet', '--no-tags', '--depth=1', url, revision);
    git(work, 'switch', '--quiet', '--detach', revision);
    if (!existing) renameSync(work, path);
  } finally {
    if (!existing) rmSync(work, { recursive: true, force: true });
  }
}

for (const name of names) {
  checkout(name);
  console.log(`${name} ${lock[name]}`);
}
