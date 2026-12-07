import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { compareText } from '../shared/primitives.js';
import { outputPathSegments } from '../shared/outputPaths.js';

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
export const writeOutput = (
  out: string,
  outputs: Record<string, string>,
): void => {
  const parent = path.dirname(out);
  const stage = mkdtempSync(path.join(parent, `.${path.basename(out)}.stage-`));
  let backup: string | null = null;

  try {
    mkdirSync(stage, { recursive: true });

    for (const name of [...Object.keys(outputs).sort(compareText)]) {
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
