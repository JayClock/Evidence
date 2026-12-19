import { createHash, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  realpathSync,
  statSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export class WorkspaceBusyError extends Error {
  readonly code = 'WORKSPACE_BUSY';
  constructor() {
    super('WORKSPACE_BUSY: close the active writer before retrying');
  }
}
function code(error: unknown) {
  return (error as NodeJS.ErrnoException).code;
}
export function workspaceIdentities(root: string) {
  let current = path.resolve(root);
  const remainder: string[] = [];
  while (true) {
    try {
      const real = realpathSync.native(current);
      const resolved = path.join(real, ...remainder).normalize('NFC');
      const key =
        process.platform === 'linux' ? resolved : resolved.toLowerCase();
      const keys = ['path:' + key];
      if (!remainder.length) {
        const { dev, ino } = statSync(real, { bigint: true });
        if (ino) keys.push('inode:' + dev + ':' + ino);
      }
      return keys;
    } catch (error) {
      if (code(error) !== 'ENOENT' || current === path.dirname(current))
        throw error;
      remainder.unshift(path.basename(current));
      current = path.dirname(current);
    }
  }
}
// Remove only the token observed. Another process may already have reclaimed the
// directory. A replacement owner always has a different, non-empty directory.
function remove(directory: string, token: string) {
  try {
    unlinkSync(path.join(directory, token));
    rmdirSync(directory);
  } catch (error) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(code(error) ?? ''))
      throw error;
  }
}
function tryReclaim(directory: string) {
  let files: string[];
  try {
    files = readdirSync(directory);
  } catch (error) {
    if (code(error) === 'ENOENT') return;
    throw error;
  }
  if (files.length === 0) {
    try {
      rmdirSync(directory);
    } catch (error) {
      if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(code(error) ?? ''))
        throw error;
    }
    return;
  }
  const [token] = files;
  const match = /^([1-9][0-9]*)-[\da-f-]{36}$/.exec(token);
  if (!match || files.length !== 1) throw new WorkspaceBusyError();
  try {
    process.kill(Number(match[1]), 0);
  } catch (error) {
    if (code(error) === 'ESRCH') {
      remove(directory, token);
      return;
    }
  }
  throw new WorkspaceBusyError();
}
function acquire(base: string, identity: string) {
  const directory = path.join(
    base,
    createHash('sha256').update(identity).digest('hex'),
  );
  const token = process.pid + '-' + randomUUID();
  const staging = path.join(base, token);
  mkdirSync(staging, { mode: 0o700 });
  try {
    writeFileSync(path.join(staging, token), '', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    rmdirSync(staging);
    throw error;
  }
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        renameSync(staging, directory);
        return () => remove(directory, token);
      } catch (error) {
        if (
          !['EEXIST', 'ENOTEMPTY', 'EPERM', 'EACCES'].includes(
            code(error) ?? '',
          )
        )
          throw error;
        tryReclaim(directory);
      }
    }
    throw new WorkspaceBusyError();
  } catch (error) {
    remove(staging, token);
    throw error;
  }
}
export function acquireWorkspaceLease(roots: readonly string[]) {
  const base = path.join(homedir(), '.evidence-runtime', 'writers');
  mkdirSync(base, { recursive: true, mode: 0o700 });
  const held: Array<() => void> = [];
  let closed = false;
  const release = () => {
    if (closed) return;
    closed = true;
    const errors: unknown[] = [];
    for (const unlock of held.reverse()) {
      try {
        unlock();
      } catch (e) {
        errors.push(e);
      }
    }
    if (errors.length)
      throw new AggregateError(errors, 'Workspace lease release failed');
  };
  try {
    for (const key of [...new Set(roots.flatMap(workspaceIdentities))].sort())
      held.push(acquire(base, key));
    return { release };
  } catch (error) {
    release();
    throw error;
  }
}
export async function withWorkspaceLease<T>(
  roots: readonly string[],
  work: () => Promise<T>,
) {
  const lease = acquireWorkspaceLease(roots);
  try {
    return await work();
  } finally {
    lease.release();
  }
}
