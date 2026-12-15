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

import { outputPathSegments } from './outputPaths.js';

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
};

/** Stage every disjoint tree before replacing any. Roll back on a failed rename.
 * Independent directory renames are not a filesystem transaction: other processes
 * can still observe an intermediate state, and a crash requires regeneration. */
export function writeDirectorySetAtomically(
  outputs: readonly DirectoryOutput[],
): void {
  const staged: {
    directory: string;
    stage: string;
    backup?: string;
    published?: boolean;
  }[] = [];
  try {
    for (const { directory, files } of outputs) {
      const parent = path.dirname(directory);
      mkdirSync(parent, { recursive: true });
      const stage = mkdtempSync(
        path.join(parent, `.${path.basename(directory)}.stage-`),
      );
      staged.push({ directory, stage });
      for (const [name, content] of Object.entries(files).sort(([a], [b]) =>
        a.localeCompare(b),
      ))
        writeFileDurably(stage, name, content);
    }
    try {
      for (const entry of staged) {
        const { directory, stage } = entry;
        const previous = lstatSync(directory, { throwIfNoEntry: false });
        if (previous) {
          if (!previous.isDirectory())
            throw new Error(
              `DELIVERY_UNSAFE_OUTPUT: ${directory} is not a directory`,
            );
          const backup = `${stage}.backup`;
          renameSync(directory, backup);
          entry.backup = backup;
        }
        renameSync(stage, directory);
        entry.published = true;
      }
    } catch (error) {
      const failures: unknown[] = [];
      for (const {
        directory,
        stage,
        published,
        backup,
      } of staged.toReversed()) {
        try {
          if (published) renameSync(directory, stage);
          if (backup) renameSync(backup, directory);
        } catch (rollbackError) {
          failures.push(rollbackError);
        }
      }
      if (failures.length)
        throw new AggregateError(
          [error, ...failures],
          'Could not restore all previous delivery trees',
        );
      throw error;
    }
    for (const { backup } of staged)
      if (backup) rmSync(backup, { recursive: true, force: true });
  } finally {
    for (const { stage } of staged)
      rmSync(stage, { recursive: true, force: true });
  }
}

/** Replace one generated directory using the same staged publication. */
export const writeDirectoryAtomically = (
  directory: string,
  files: Readonly<Record<string, string>>,
): void => writeDirectorySetAtomically([{ directory, files }]);
