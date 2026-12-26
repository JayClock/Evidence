import { hash } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  MODEL_MANIFEST_PATH,
  MODEL_NON_SOURCE_TREES,
  MODEL_SOURCE_TREES,
  parseModelSourceFiles,
  type ModelSourceFile,
  type ModelSourceIssue,
  type ModelSourceParseResult,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';

const sourceTrees = new Set<string>(MODEL_SOURCE_TREES);

export const isIgnoredModelPathSegment = (name: string): boolean =>
  name.startsWith('.') ||
  name === '__pycache__' ||
  MODEL_NON_SOURCE_TREES.some((tree) => tree === name);

/** Paths are relative to the model root and use POSIX separators. */
export function isModelSourcePath(relative: string): boolean {
  if (relative === MODEL_MANIFEST_PATH) return true;
  if (!relative.endsWith('.json')) return false;
  const parts = relative.split('/');
  return sourceTrees.has(parts[0]!) && !parts.some(isIgnoredModelPathSegment);
}

/** The model source files, decoded from the same set used for input digests. */
export async function readModelRootFiles(
  root: string,
): Promise<ModelSourceFile[]> {
  return decodeModelRootFiles(await readModelRootBytes(root));
}

/** One file as the digest reads it: its path and its bytes. */
export interface ModelRootBytes {
  path: string;
  bytes: Buffer;
}

const collectSourcePaths = async (
  root: string,
  relativeDirectory: string,
  files: string[],
): Promise<void> => {
  const absolute = path.join(root, relativeDirectory);
  let entries: Dirent[];

  try {
    entries = await readdir(absolute, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }

    throw error;
  }

  for (const entry of entries.sort((left, right) =>
    left.name.localeCompare(right.name),
  )) {
    if (isIgnoredModelPathSegment(entry.name)) continue;
    const relative =
      relativeDirectory === ''
        ? entry.name
        : `${relativeDirectory}/${entry.name}`;

    const sourceTree = !relativeDirectory && sourceTrees.has(relative);
    const sourceFile = isModelSourcePath(relative);
    if (sourceTree && !entry.isDirectory())
      throw new Error(
        `MODEL_UNSAFE_PATH: ${path.join(root, relative)} is not a directory`,
      );
    if (
      sourceFile &&
      !entry.isFile() &&
      (!relativeDirectory || !entry.isDirectory())
    )
      throw new Error(
        `MODEL_UNSAFE_PATH: ${path.join(root, relative)} is not a regular file`,
      );
    if (entry.isDirectory()) {
      if (relativeDirectory || sourceTree)
        await collectSourcePaths(root, relative, files);
      continue;
    }
    if (sourceFile) files.push(relative);
  }
};

/**
 * Managed files under a model root, with their original bytes.
 */
export async function readModelRootBytes(
  root: string,
): Promise<ModelRootBytes[]> {
  const paths: string[] = [];
  await collectSourcePaths(root, '', paths);
  paths.sort((left, right) => left.localeCompare(right));
  const files: ModelRootBytes[] = [];
  const batchSize = 16;
  for (let i = 0; i < paths.length; i += batchSize)
    files.push(
      ...(await Promise.all(
        paths.slice(i, i + batchSize).map(async (relative) => ({
          path: relative,
          bytes: await readFile(path.join(root, relative)),
        })),
      )),
    );
  return files;
}

const decodeModelRootFiles = (
  files: readonly ModelRootBytes[],
): ModelSourceFile[] =>
  files.map(({ path, bytes }) => ({ path, content: bytes.toString('utf8') }));

type DigestInput = ModelRootBytes | { path: string; content: string | Buffer };

const fileDigestsOf = (
  files: readonly DigestInput[],
  retained?: ReadonlyMap<string, string>,
): Record<string, string> =>
  Object.fromEntries(
    [...files]
      .sort((left, right) =>
        left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
      )
      .map((file) => [
        file.path,
        retained?.get(file.path) ??
          hash('sha256', 'bytes' in file ? file.bytes : file.content),
      ]),
  );

const modelDigestFromFileDigests = (
  fileDigests: Readonly<Record<string, string>>,
): string => `sha256:${hash('sha256', JSON.stringify(fileDigests))}`;

/**
 * `sha256:...` over the sorted `path → sha256(bytes)` map.
 *
 * Independent of where the model tree lives and of generated output.
 */
export const modelDigestOf = (files: readonly DigestInput[]): string =>
  modelDigestFromFileDigests(fileDigestsOf(files));

/** Unchanged files retain their original bytes even when decoding was lossy. */
export const committedModelDigest = (
  files: readonly ModelSourceFile[],
  retained: ReadonlyMap<string, string>,
): string => modelDigestFromFileDigests(fileDigestsOf(files, retained));

export async function readModelFingerprint(root: string) {
  const files = await readModelRootBytes(root);
  return files.length ? modelDigestOf(files) : null;
}

export interface StableModelRoot {
  readonly document: DomainModelDocument;
  readonly issues: readonly ModelSourceIssue[];
  readonly sourcePaths: ReadonlyMap<string, string>;
  readonly files: readonly ModelSourceFile[];
  readonly fileDigests: Readonly<Record<string, string>>;
  readonly digest: string;
  readonly changedDuringRead: boolean;
  readonly rereadDigest: () => Promise<string>;
}

/** Parses and hashes the same bytes, with optional verification after parsing. */
export async function readStableModelRoot(
  root: string,
  { verifyUnchanged = false }: { verifyUnchanged?: boolean } = {},
): Promise<StableModelRoot> {
  const bytes = await readModelRootBytes(root);
  const fileDigests = fileDigestsOf(bytes);
  const digest = modelDigestFromFileDigests(fileDigests);
  const files = decodeModelRootFiles(bytes);
  const parsed = parseModelSourceFiles(files);
  const rereadDigest = async () =>
    modelDigestOf(await readModelRootBytes(root));
  return {
    ...parsed,
    files,
    fileDigests,
    digest,
    changedDuringRead: verifyUnchanged && (await rereadDigest()) !== digest,
    rereadDigest,
  };
}

/** Reads a model root and reports file-level problems as issues. */
export async function readModelRoot(
  root: string,
): Promise<ModelSourceParseResult & { files: ModelSourceFile[] }> {
  const files = await readModelRootFiles(root);
  return { ...parseModelSourceFiles(files), files };
}
