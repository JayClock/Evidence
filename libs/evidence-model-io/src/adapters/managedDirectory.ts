import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  rmdirSync,
} from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import lockfile from 'proper-lockfile';
import { writeFileAtomically } from './atomicIo.js';
import { outputPathSegments } from './outputPaths.js';

const staleLockMs = 60_000;

const statOf = (file: string) => lstatSync(file, { throwIfNoEntry: false });

export function readRegularFile(file: string): Buffer | undefined {
  const stat = statOf(file);
  if (!stat) return undefined;
  if (!stat.isFile())
    throw new Error(`DELIVERY_UNSAFE_OUTPUT: ${file} is not a regular file`);
  return readFileSync(file);
}

function checkDirectory(dir: string, create: boolean): void {
  const stat = statOf(dir);
  if (stat) {
    if (!stat.isDirectory())
      throw new Error(`DELIVERY_UNSAFE_OUTPUT: ${dir} is not a directory`);
    return;
  }
  if (create) {
    try {
      mkdirSync(dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      checkDirectory(dir, false);
    }
  }
}

function directoriesTo(dir: string, create: boolean): void {
  const parent = path.dirname(dir);
  if (parent !== dir) directoriesTo(parent, create);
  // On platforms such as macOS /var is a symlink; callers canonicalize trusted ancestors first.
  checkDirectory(dir, create);
}

function filePath(root: string, relative: string, create: boolean): string {
  const parts = outputPathSegments(relative);
  let directory = root;
  for (const part of parts.slice(0, -1)) {
    directory = path.join(directory, part);
    checkDirectory(directory, create);
  }
  return path.join(directory, parts.at(-1)!);
}

type DirectoryReader = (relative: string) => Buffer | undefined;

interface SyncManagedDirectoryOptions {
  directory: string;
  files: ReadonlyMap<string, string>;
  lockName: string;
  checkOwner?: (readRegular: DirectoryReader) => void;
  obsoletePaths?: (context: {
    readRegular: DirectoryReader;
  }) => readonly string[];
  beforeCommit?: () => void | Promise<void>;
}

/** Stage all changes under one lock, then publish in map order. Atomic per file, not across the tree. */
export async function syncManagedDirectory({
  directory,
  files,
  lockName,
  checkOwner,
  obsoletePaths,
  beforeCommit,
}: SyncManagedDirectoryOptions): Promise<{ changedFiles: readonly string[] }> {
  const out = path.resolve(directory);
  const lockParts = outputPathSegments(lockName);
  if (lockParts.length !== 1)
    throw new Error('Expected a single lock directory name');
  if (
    files.has(lockName) ||
    [...files.keys()].some((name) => name.startsWith(lockName + '/'))
  )
    throw new Error('Managed output overlaps its lock directory');
  const readRegular = (relative: string) =>
    readRegularFile(filePath(out, relative, false));
  directoriesTo(out, true);
  const lockfilePath = path.join(out, lockName);
  checkDirectory(lockfilePath, false);
  let compromised: Error | undefined;
  let release: () => Promise<void>;
  try {
    release = await lockfile.lock(out, {
      realpath: false,
      lockfilePath,
      stale: staleLockMs,
      onCompromised: (error) => {
        compromised = error;
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ELOCKED')
      throw new Error(
        'DELIVERY_BUSY: another sync owns this output directory',
        { cause: error },
      );
    throw error;
  }
  const stages = new Map<string, string>();
  const pending: { relative: string; file: string; temp: string }[] = [];
  try {
    checkOwner?.(readRegular);
    for (const [relative, content] of files) {
      const file = filePath(out, relative, true);
      const bytes = Buffer.from(content);
      if (readRegularFile(file)?.equals(bytes)) continue;
      const parent = path.dirname(file);
      let stage = stages.get(parent);
      if (stage === undefined) {
        stage = await mkdtemp(path.join(parent, '.delivery-stage-'));
        stages.set(parent, stage);
      }
      const temp = path.join(stage, path.basename(file));
      await writeFileAtomically(temp, bytes);
      pending.push({ relative, file, temp });
    }
    await beforeCommit?.();
    if (compromised) throw compromised;
    directoriesTo(out, false);
    checkOwner?.(readRegular);
    for (const { relative, temp } of pending) {
      readRegular(relative);
      checkDirectory(path.dirname(temp), false);
    }
    const removed = obsoletePaths?.({ readRegular }) ?? [];
    for (const relative of removed) {
      if (files.has(relative))
        throw new Error(`Cannot remove managed output ${relative}`);
      readRegular(relative);
    }
    for (const relative of removed)
      rmSync(filePath(out, relative, false), { force: true });
    const directories = new Set<string>();
    for (const relative of removed) {
      for (
        let directory = path.dirname(path.join(out, relative));
        directory !== out;
        directory = path.dirname(directory)
      )
        directories.add(directory);
    }
    for (const directory of [...directories].sort(
      (a, b) => b.length - a.length,
    ))
      if (!readdirSync(directory).length) rmdirSync(directory);
    for (const entry of pending) renameSync(entry.temp, entry.file);
    return {
      changedFiles: [...removed, ...pending.map(({ relative }) => relative)],
    };
  } finally {
    try {
      for (const stage of stages.values())
        rmSync(stage, { recursive: true, force: true });
    } finally {
      if (!compromised) await release();
    }
  }
}
