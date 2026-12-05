import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from 'node:fs';
import path from 'node:path';

import { compareText } from '../shared/primitives.js';

/**
 * Atomic directory publishing for generated delivery trees.
 *
 * Writing is all-or-nothing. A half-replaced directory would let a consumer read
 * a new `projection.json` beside a stale `openapi.json`, which is worse than the
 * previous version staying in place.
 */

/** Writes one generated file, flushed so a crash cannot leave a torn tail. */
const writeFileDurably = (
  directory: string,
  name: string,
  content: string,
): void => {
  const segments = name.split('/');
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment.endsWith('.') ||
        segment.trimEnd() !== segment ||
        /[\\:\0]/.test(segment),
    )
  ) {
    throw new Error('OUTPUT_NAME_INVALID: 输出必须是安全的相对文件路径');
  }
  const destination = path.join(directory, ...segments);
  mkdirSync(path.dirname(destination), { recursive: true });
  const descriptor = openSync(destination, 'wx');

  try {
    writeSync(descriptor, content);
  } finally {
    closeSync(descriptor);
  }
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

    if (exists(out)) {
      backup = mkdtempSync(path.join(parent, `.${path.basename(out)}.backup-`));
      rmSync(backup, { recursive: true, force: true });
      renameSync(out, backup);
    }

    try {
      renameSync(stage, out);
    } catch (error) {
      if (backup !== null && !exists(out)) {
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

const exists = (target: string): boolean => {
  try {
    statSync(target);

    return true;
  } catch {
    return false;
  }
};
