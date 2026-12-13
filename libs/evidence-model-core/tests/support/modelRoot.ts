/**
 * Fixture reader for the model-core specs.
 *
 * The production reader lives in `@evidence/model-io`. Keeping it
 * out of this package is the point of the split: `evidence-model-core` stays
 * free of `node:fs` so the renderer can import it. The specs still assert
 * against real source trees, so this test-only mirror walks a fixture root the
 * same way and hands the files to the pure parser in this package.
 *
 * Test-only: `tests/` is included by `tsconfig.spec.json` and never built.
 */
import { createHash } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  MODEL_MANIFEST_PATH,
  MODEL_SOURCE_TREES,
  parseModelSourceFiles,
  type ModelSourceFile,
  type ModelSourceParseResult,
} from '../../src/index.js';

const isMissing = (error: unknown) =>
  (error as NodeJS.ErrnoException).code === 'ENOENT';

async function collectFiles(
  root: string,
  directory = '',
  files: string[] = [],
) {
  let entries: Dirent[];
  try {
    entries = await readdir(path.join(root, directory), {
      withFileTypes: true,
    });
  } catch (error) {
    if (isMissing(error)) return files;
    throw error;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const { name } = entry;
    if (name === 'generated' || name === '__pycache__' || name.startsWith('.'))
      continue;
    const relative = directory ? `${directory}/${name}` : name;
    if (entry.isDirectory()) await collectFiles(root, relative, files);
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}

/** Every source file under a fixture model root, manifest first. */
async function readModelRootFiles(root: string): Promise<ModelSourceFile[]> {
  const files: ModelSourceFile[] = [];
  try {
    files.push({
      path: MODEL_MANIFEST_PATH,
      content: await readFile(path.join(root, MODEL_MANIFEST_PATH), 'utf8'),
    });
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  for (const tree of MODEL_SOURCE_TREES)
    for (const relative of await collectFiles(root, tree))
      if (relative.endsWith('.json'))
        files.push({
          path: relative,
          content: await readFile(path.join(root, relative), 'utf8'),
        });
  return files;
}

/** Every file under a fixture model root, with its bytes. */
export async function readModelRootBytes(root: string) {
  const files = [];
  const paths = (await collectFiles(root)).sort((a, b) => a.localeCompare(b));
  for (const relative of paths)
    files.push({
      path: relative,
      bytes: await readFile(path.join(root, relative)),
    });
  return files;
}

/** `sha256:...` over the sorted `path → sha256(bytes)` map. */
export const modelDigestOf = (
  files: readonly { path: string; content: string | Buffer }[],
): string => {
  const hashes: Record<string, string> = {};

  for (const file of files) {
    hashes[file.path] = createHash('sha256').update(file.content).digest('hex');
  }

  const content = JSON.stringify(
    Object.fromEntries(
      Object.entries(hashes).sort(([left], [right]) =>
        left < right ? -1 : left > right ? 1 : 0,
      ),
    ),
  );

  return `sha256:${createHash('sha256').update(content, 'utf8').digest('hex')}`;
};

/** Reads a fixture model root and reports source issues. */
export async function readModelRoot(
  root: string,
): Promise<ModelSourceParseResult & { files: ModelSourceFile[] }> {
  const files = await readModelRootFiles(root);
  return { ...parseModelSourceFiles(files), files };
}
