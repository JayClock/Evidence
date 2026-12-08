import { createHash, randomUUID } from 'node:crypto';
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

/** SHA-256 over the exact bytes, without a prefix. */
export const digestBytes = (content: string | Buffer): string =>
  createHash('sha256').update(content).digest('hex');

/** Stage a sibling file, then publish it with a rename or a no-clobber link. */
export async function writeFileAtomically(
  absolutePath: string,
  content: string | Buffer,
  {
    beforeRename,
    overwrite = true,
  }: {
    beforeRename?: () => void | Promise<void>;
    overwrite?: boolean;
  } = {},
): Promise<void> {
  await mkdir(path.dirname(absolutePath), { recursive: true });
  if (
    overwrite &&
    !beforeRename &&
    !lstatSync(absolutePath, { throwIfNoEntry: false })?.isSymbolicLink()
  ) {
    await writeFileAtomic(absolutePath, content);
    return;
  }
  // Guarded writes must check the source after staging. No-clobber writes
  // publish by hard link instead of a replacing rename.
  const temporary = `${absolutePath}.tmp-${randomUUID()}`;
  try {
    await writeFile(temporary, content, { flag: 'wx', flush: true });
    await beforeRename?.();
    if (overwrite) await rename(temporary, absolutePath);
    else await link(temporary, absolutePath);
  } finally {
    await rm(temporary, { force: true });
  }
}

/**
 * Publish fully staged delivery trees. The two renames may briefly leave the
 * destination absent; this is not a filesystem transaction.
 */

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

/**
 * Replaces a generated directory, keeping the old one when anything fails.
 *
 * The staging directory is a sibling so the final move is a rename on the same
 * filesystem; a failed move restores the previous tree rather than leaving none.
 */
export const writeDirectoryAtomically = (
  out: string,
  outputs: Readonly<Record<string, string>>,
): void => {
  const parent = path.dirname(out);
  mkdirSync(parent, { recursive: true });
  const stage = mkdtempSync(path.join(parent, `.${path.basename(out)}.stage-`));
  let backup: string | null = null;

  try {
    for (const name of Object.keys(outputs).sort()) {
      writeFileDurably(stage, name, outputs[name] as string);
    }

    const previous = lstatSync(out, { throwIfNoEntry: false });
    if (previous) {
      if (!previous.isDirectory())
        throw new Error(`DELIVERY_UNSAFE_OUTPUT: ${out} is not a directory`);
      backup = mkdtempSync(path.join(parent, `.${path.basename(out)}.backup-`));
      rmSync(backup, { recursive: true, force: true });
      renameSync(out, backup);
    }

    try {
      renameSync(stage, out);
    } catch (error) {
      if (backup !== null && !lstatSync(out, { throwIfNoEntry: false })) {
        renameSync(backup, out);
        backup = null;
      }

      throw error;
    }

    if (backup !== null) {
      rmSync(backup, { recursive: true, force: true });
      backup = null;
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
};
