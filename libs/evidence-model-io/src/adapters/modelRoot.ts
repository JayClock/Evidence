import { createHash } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  MODEL_MANIFEST_PATH,
  MODEL_SOURCE_TREES,
  parseModelSourceFiles,
  type ModelSourceFile,
  type ModelSourceIssue,
  type ModelSourceParseResult,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

/** Tree holding output the checks never read back. */
export const MODEL_GENERATED_TREE = 'generated';

/** Files the checks never read: generated output, caches and dot directories. */
const isIgnored = (relativePath: string): boolean =>
  relativePath
    .split('/')
    .some(
      (part) =>
        part === MODEL_GENERATED_TREE ||
        part === '__pycache__' ||
        part.startsWith('.'),
    );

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

const readTreeBytes = async (
  root: string,
  relativeDirectory = '',
): Promise<ModelRootBytes[]> => {
  const absolute = path.join(root, relativeDirectory);
  let entries: Dirent[];

  try {
    entries = await readdir(absolute, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }

    throw error;
  }

  const files: ModelRootBytes[] = [];

  for (const entry of entries.sort((left, right) =>
    left.name.localeCompare(right.name),
  )) {
    const relative =
      relativeDirectory === ''
        ? entry.name
        : `${relativeDirectory}/${entry.name}`;

    if (isIgnored(relative)) {
      continue;
    }

    const sourceTree =
      !relativeDirectory &&
      MODEL_SOURCE_TREES.some((tree) => tree === relative);
    const sourceFile = relativeDirectory
      ? entry.name.endsWith('.json')
      : relative === MODEL_MANIFEST_PATH || relative === 'README.md';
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
        files.push(...(await readTreeBytes(root, relative)));
      continue;
    }
    if (!entry.isFile() || !sourceFile) continue;

    files.push({
      path: relative,
      bytes: await readFile(path.join(root, relative)),
    });
  }

  return files;
};

/**
 * Managed files under a model root, with their original bytes.
 */
export async function readModelRootBytes(
  root: string,
): Promise<ModelRootBytes[]> {
  return (await readTreeBytes(root)).sort((left, right) =>
    left.path.localeCompare(right.path),
  );
}

const decodeModelRootFiles = (
  files: readonly ModelRootBytes[],
): ModelSourceFile[] =>
  files.map(({ path, bytes }) => ({ path, content: bytes.toString('utf8') }));

const sha256 = (content: string | Buffer): string =>
  createHash('sha256').update(content).digest('hex');

const fileDigestsOf = (
  files: readonly { path: string; content: string | Buffer }[],
): Record<string, string> =>
  Object.fromEntries(
    [...files]
      .sort((left, right) =>
        left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
      )
      .map(({ path, content }) => [path, sha256(content)]),
  );

const modelDigestFromFileDigests = (
  fileDigests: Readonly<Record<string, string>>,
): string => `sha256:${sha256(JSON.stringify(fileDigests))}`;

/**
 * `sha256:...` over the sorted `path → sha256(bytes)` map.
 *
 * Independent of where the model tree lives and of generated output.
 */
export const modelDigestOf = (
  files: readonly { path: string; content: string | Buffer }[],
): string => modelDigestFromFileDigests(fileDigestsOf(files));

const modelRootFileDigests = (files: readonly ModelRootBytes[]) =>
  fileDigestsOf(files.map(({ path, bytes }) => ({ path, content: bytes })));

export interface StableModelRoot {
  readonly document: DomainModelDocument;
  readonly issues: readonly ModelSourceIssue[];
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
  const fileDigests = modelRootFileDigests(bytes);
  const digest = modelDigestFromFileDigests(fileDigests);
  const files = decodeModelRootFiles(bytes);
  const parsed = parseModelSourceFiles(files);
  const rereadDigest = async () =>
    modelDigestFromFileDigests(
      modelRootFileDigests(await readModelRootBytes(root)),
    );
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
