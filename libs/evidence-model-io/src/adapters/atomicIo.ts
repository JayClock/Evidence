import { randomUUID } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { link, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import writeFileAtomic from 'write-file-atomic';
import { digestBytes } from '@evidence/schema';

import { outputPathSegments } from './outputPaths.js';
import { verifyDirectoryOutput } from '../directoryDiff.js';

/** Stage a sibling file, then publish it with a rename or a no-clobber link. */
export async function writeFileAtomically(
  absolutePath: string,
  content: string | Buffer,
  {
    beforeRename,
    overwrite = true,
    mode,
  }: {
    beforeRename?: () => void | Promise<void>;
    overwrite?: boolean;
    mode?: number;
  } = {},
): Promise<void> {
  await mkdir(path.dirname(absolutePath), { recursive: true });
  if (
    overwrite &&
    !beforeRename &&
    !lstatSync(absolutePath, { throwIfNoEntry: false })?.isSymbolicLink()
  ) {
    await writeFileAtomic(absolutePath, content, { mode });
    return;
  }
  // Guarded writes must check the source after staging. No-clobber writes
  // publish by hard link instead of a replacing rename.
  const temporary = `${absolutePath}.tmp-${randomUUID()}`;
  try {
    await writeFile(temporary, content, { flag: 'wx', flush: true, mode });
    await beforeRename?.();
    if (overwrite) await rename(temporary, absolutePath);
    else await link(temporary, absolutePath);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** Writes one generated file, flushed so a crash cannot leave a torn tail. */
const writeFileDurably = (
  directory: string,
  name: string,
  content: string,
): void => {
  const destination = path.join(directory, ...outputPathSegments(name));
  mkdirSync(path.dirname(destination), { recursive: true });
  // Only the staged directory is private; file-level rename here would be redundant.
  writeFileSync(destination, content, { flag: 'wx', flush: true });
};

type DirectoryOutput = {
  directory: string;
  files: Readonly<Record<string, string>>;
  /** Regular files already verified byte-for-byte against this generation. */
  unchanged?: ReadonlySet<string>;
};

interface Stage {
  destination: string;
  kind: 'directory' | 'file';
  work: string;
  stage: string;
  backup?: string;
  published?: boolean;
  remove?: boolean;
}

function beginStage(destination: string, kind: Stage['kind']): Stage {
  const parent = path.dirname(destination);
  mkdirSync(parent, { recursive: true });
  const work = mkdtempSync(
    path.join(parent, `.${path.basename(destination)}.stage-`),
  );
  return {
    destination,
    kind,
    work,
    stage: kind === 'directory' ? work : path.join(work, 'content'),
  };
}

/** Keep the actual swap synchronous. Independent renames may be observed by
 * other processes, but a failed rename rolls back all prior swaps. */
function swapOutputs(staged: Stage[]) {
  try {
    for (const entry of staged) {
      const { destination, kind, stage, work } = entry;
      const previous = lstatSync(destination, { throwIfNoEntry: false });
      if (previous) {
        if (kind === 'directory' ? !previous.isDirectory() : !previous.isFile())
          throw new Error(
            `DELIVERY_UNSAFE_OUTPUT: ${destination} is not a ${kind}`,
          );
        const backup = `${work}.backup`;
        renameSync(destination, backup);
        entry.backup = backup;
      }
      // A retired file stays in the backup until every other swap succeeds.
      if (!entry.remove) {
        renameSync(stage, destination);
        entry.published = true;
      }
    }
  } catch (error) {
    const failures: unknown[] = [];
    for (const {
      destination,
      stage,
      published,
      backup,
    } of staged.toReversed()) {
      try {
        if (published) renameSync(destination, stage);
        if (backup) renameSync(backup, destination);
      } catch (rollbackError) {
        failures.push(rollbackError);
      }
    }
    if (failures.length)
      throw new AggregateError(
        [error, ...failures],
        'Could not restore all previous delivery outputs',
      );
    throw error;
  }
}

export function writeDirectorySetAtomically(
  outputs: readonly DirectoryOutput[],
): void {
  const staged: Stage[] = [];
  try {
    for (const { directory, files } of outputs) {
      const entry = beginStage(directory, 'directory');
      staged.push(entry);
      for (const [name, content] of Object.entries(files).sort(([a], [b]) =>
        a.localeCompare(b),
      ))
        writeFileDurably(entry.stage, name, content);
    }
    swapOutputs(staged);
    for (const { backup } of staged)
      if (backup) rmSync(backup, { recursive: true, force: true });
  } finally {
    for (const { stage } of staged)
      rmSync(stage, { recursive: true, force: true });
  }
}

/** Flush private siblings off the event loop. The caller rechecks ownership
 * and generation inside its publication lock before invoking swap once. */
export async function withStagedOutputs(
  {
    directories = [],
    files = [],
  }: {
    directories?: readonly DirectoryOutput[];
    /** A null payload retires an owned file in the same rollback boundary. */
    files?: readonly { file: string; content: string | Buffer | null }[];
  },
  publish: (swap: () => void) => Promise<boolean>,
): Promise<boolean> {
  const staged: Stage[] = [];
  const checks: (() => boolean)[] = [];
  let swapped = false,
    active = true;
  try {
    for (const { directory, files, unchanged } of directories) {
      const entry = beginStage(directory, 'directory');
      staged.push(entry);
      checks.push(() => verifyDirectoryOutput(entry.stage, files).synchronized);
      const entries = Object.entries(files);
      // Limit outstanding writes per tree and settle the entire batch before
      // cleanup, including failures. Never leave writers racing recursive rm.
      for (let i = 0; i < entries.length; i += 8) {
        const batch = await Promise.allSettled(
          entries.slice(i, i + 8).map(async ([name, content]) => {
            const segments = outputPathSegments(name);
            const file = path.join(entry.stage, ...segments);
            await mkdir(path.dirname(file), { recursive: true });
            if (unchanged?.has(name)) {
              // Preserve the existing inode just as for an unchanged tree.
              // Never write through a link, even if a concurrent edit occurs.
              try {
                await link(path.join(directory, ...segments), file);
                return;
              } catch (error) {
                if (
                  ![
                    'ENOSYS',
                    'ENOTSUP',
                    'EPERM',
                    'EXDEV',
                    'EMLINK',
                    'EACCES',
                    'ENOENT',
                  ].includes((error as NodeJS.ErrnoException).code ?? '')
                )
                  throw error;
              }
            }
            await writeFile(file, content, { flag: 'wx', flush: true });
          }),
        );
        for (const item of batch)
          if (item.status === 'rejected') throw item.reason;
      }
    }
    for (const { file, content } of files) {
      const entry = beginStage(file, 'file');
      staged.push(entry);
      if (content === null) {
        entry.remove = true;
        continue;
      }
      const expected = { content: digestBytes(content) };
      await writeFile(entry.stage, content, { flag: 'wx', flush: true });
      checks.push(
        () =>
          verifyDirectoryOutput(entry.work, expected, { encode: digestBytes })
            .synchronized,
      );
    }
    return await publish(() => {
      if (!active || swapped) throw Error('DELIVERY_STAGE_CLOSED');
      active = false;
      // Both linked and freshly written files must still match the plan.
      if (checks.some((check) => !check()))
        throw Error('DELIVERY_OUTPUT_CHANGED: staged files changed');
      swapOutputs(staged);
      swapped = true;
    });
  } finally {
    active = false;
    for (const item of staged) {
      await rm(item.work, { recursive: true, force: true });
      // Never remove a backup left behind by an unsuccessful rollback.
      if (swapped && item.backup)
        await rm(item.backup, { recursive: true, force: true });
    }
  }
}

/** Replace one generated directory using the same staged publication. */
export const writeDirectoryAtomically = (
  directory: string,
  files: Readonly<Record<string, string>>,
): void => writeDirectorySetAtomically([{ directory, files }]);
