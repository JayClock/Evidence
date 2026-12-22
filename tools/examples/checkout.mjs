import { spawnSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const namePattern = /^(?:workflows\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const revisionPattern = /^[0-9a-f]{40}$/;

export function lockedRevision(lock, name) {
  if (!namePattern.test(name) || !Object.hasOwn(lock, name))
    throw new Error(`Unknown example: ${name}`);
  const revision = lock[name];
  if (typeof revision !== 'string' || !revisionPattern.test(revision))
    throw new Error(`Invalid locked revision for ${name}: ${revision}`);
  return revision;
}

function git(cwd, ...args) {
  const env = {
    ...process.env,
    GIT_OPTIONAL_LOCKS: '0',
    GIT_TERMINAL_PROMPT: '0',
    LC_ALL: 'C',
  };
  // Preserve process-level URL configuration while avoiding repository overrides.
  for (const key of [
    'GIT_DIR',
    'GIT_COMMON_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  ])
    delete env[key];
  const result = spawnSync(
    'git',
    [
      '-c',
      'core.longpaths=true',
      '-c',
      'core.hooksPath=/dev/null',
      '-c',
      'submodule.recurse=false',
      ...args,
    ],
    { cwd, env, encoding: 'utf8', timeout: 120_000 },
  );
  if (result.status !== 0)
    throw new Error(
      [
        `git ${args.join(' ')}`,
        result.error?.message,
        result.stderr?.trim(),
        result.stdout?.trim(),
      ]
        .filter(Boolean)
        .join('\n'),
      { cause: result.error },
    );
  return result.stdout.trim();
}

function directory(path) {
  const entry = lstatSync(path, { throwIfNoEntry: false });
  if (entry && !entry.isDirectory())
    throw new Error(`Expected a directory without symlinks at ${path}`);
  return entry;
}

function download(work, url, revision) {
  try {
    git(
      work,
      'fetch',
      '--quiet',
      '--no-tags',
      '--no-recurse-submodules',
      '--depth=1',
      url,
      revision,
    );
  } catch (error) {
    try {
      git(work, 'ls-remote', url);
    } catch (remoteError) {
      throw Object.assign(
        new Error(
          `Unable to reach remote\n${error.message}\n${remoteError.message}`,
        ),
        {
          status: 'download_failed',
        },
      );
    }
    // A reachable remote may still time out or disconnect during transfer.
    const missing =
      /not our ref|unadvertised object|couldn't find remote ref/i.test(
        error.message,
      );
    throw Object.assign(
      new Error(
        `${missing ? 'Locked commit is unavailable' : 'Download failed'}\n${error.message}`,
        { cause: error },
      ),
      { status: missing ? 'sha_failed' : 'download_failed' },
    );
  }
}

function detach(work, revision) {
  try {
    git(
      work,
      'switch',
      '--quiet',
      '--no-overwrite-ignore',
      '--detach',
      revision,
    );
  } catch (error) {
    if (!/unknown option [`'‘]no-overwrite-ignore/.test(error.message))
      throw error;
    git(
      work,
      'checkout',
      '--quiet',
      '--no-overwrite-ignore',
      '--detach',
      revision,
    );
  }
}

export function checkout(root, name, revision, { check = false } = {}) {
  lockedRevision({ [name]: revision }, name);
  root = resolve(root);
  const url = `https://github.com/evidence-modeling/example-${basename(name)}.git`;
  const path = join(root, name);
  const parent = dirname(path);
  try {
    directory(root);
    if (parent !== root) directory(parent);
    const existing = directory(path);
    if (existing) {
      if (
        !directory(join(path, '.git')) ||
        realpathSync(git(path, 'rev-parse', '--show-toplevel')) !==
          realpathSync(path)
      )
        throw new Error(`Expected a separate Git checkout at ${path}`);
      if (
        git(
          path,
          'status',
          '--porcelain',
          '--untracked-files=normal',
          '--ignore-submodules=none',
        )
      )
        throw new Error(
          `Local changes in ${path}. Commit or move them before syncing.`,
        );
      const head = git(path, 'rev-parse', 'HEAD');
      if (head === revision) return head;
      if (check || git(path, 'branch', '--show-current')) {
        throw Object.assign(
          new Error(
            `Found HEAD ${head}. Use a clean detached checkout to sync.`,
          ),
          {
            status: 'sha_failed',
            actualSha: head,
          },
        );
      }
    } else if (check) {
      throw new Error(
        `Missing ${name}. Run pnpm examples:fetch ${name} first.`,
      );
    }

    mkdirSync(parent, { recursive: true });
    const work = existing ? path : mkdtempSync(join(parent, '.fetch-'));
    try {
      if (!existing) {
        git(work, 'init', '--quiet', '--template=');
        git(work, 'remote', 'add', 'origin', url);
      }
      download(work, url, revision);
      detach(work, revision);
      const head = git(work, 'rev-parse', 'HEAD');
      if (head !== revision)
        throw Object.assign(new Error(`Found HEAD ${head} after checkout`), {
          status: 'sha_failed',
          actualSha: head,
        });
      if (!existing) {
        if (lstatSync(path, { throwIfNoEntry: false }))
          throw new Error(`Checkout destination already exists: ${path}`);
        renameSync(work, path);
      }
      return head;
    } finally {
      if (!existing) rmSync(work, { recursive: true, force: true });
    }
  } catch (error) {
    throw Object.assign(
      new Error(`${name} (${url}, expected ${revision}): ${error.message}`, {
        cause: error,
      }),
      {
        status: error.status ?? 'download_failed',
        actualSha: error.actualSha ?? null,
      },
    );
  }
}
