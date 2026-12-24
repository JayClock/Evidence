import type { Dirent } from 'node:fs';
import { lstat, readdir, readFile, rm } from 'node:fs/promises';
import { withStagedOutputs, writeFileAtomically } from './atomicIo.js';
import { modelDigestOf } from './modelRoot.js';
import path from 'node:path';

import {
  MODEL_MANIFEST_PATH,
  MODEL_SOURCE_TREES,
  parseModelSourceFiles,
  serializeDomainModel,
  type ModelSourceFile,
  type ModelSourceParseResult,
} from '@evidence/model-core';
import { equalJsonData, type DomainModelDocument } from '@evidence/schema';

export interface WriteModelResult {
  written: string[];
  unchanged: string[];
  removed: string[];
}

function sameDomainStory(
  path: string,
  current: string | undefined,
  content: string,
) {
  if (!current || !path.startsWith('domain-stories/')) return false;
  try {
    return equalJsonData(JSON.parse(current), JSON.parse(content));
  } catch {
    return false;
  }
}
const entryAt = (file: string) =>
  lstat(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });

const assertRegularFile = async (file: string) => {
  const entry = await entryAt(file);
  if (entry && !entry.isFile())
    throw new Error(`MODEL_UNSAFE_PATH: ${file} is not a regular file`);
};

const assertSourceFile = async (root: string, relative: string) => {
  const segments = relative.split('/');
  if (
    segments.some(
      (segment) => !segment || segment === '..' || segment.includes('\\'),
    )
  )
    throw new Error(
      `MODEL_UNSAFE_PATH: ${relative} is not a model source path`,
    );

  // readTree already checks managed tree roots. Retained paths can also
  // cross nested directories that are missing or skipped during that read.
  if (segments.length > 2) {
    let directory = root;
    for (const segment of segments.slice(0, -1)) {
      directory = path.join(directory, segment);
      const entry = await entryAt(directory);
      if (!entry) break;
      if (!entry.isDirectory())
        throw new Error(`MODEL_UNSAFE_PATH: ${directory} is not a directory`);
    }
  }
  await assertRegularFile(path.join(root, relative));
};

const readTree = async (
  root: string,
  relativeDirectory: string,
): Promise<ModelSourceFile[]> => {
  const absolute = path.join(root, relativeDirectory);
  let entries: Dirent[];
  const directory = await entryAt(absolute);
  if (directory && !directory.isDirectory())
    throw new Error(`MODEL_UNSAFE_PATH: ${absolute} is not a directory`);

  try {
    entries = await readdir(absolute, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }

    throw error;
  }

  const files: ModelSourceFile[] = [];

  for (const entry of entries.sort((left, right) =>
    left.name.localeCompare(right.name),
  )) {
    const relative = `${relativeDirectory}/${entry.name}`;

    if (entry.isDirectory()) {
      files.push(...(await readTree(root, relative)));
      continue;
    }

    if (!entry.isFile() || !entry.name.endsWith('.json')) {
      continue;
    }

    files.push({
      path: relative,
      content: await readFile(path.join(root, relative), 'utf8'),
    });
  }

  return files;
};

/** Resolves an authoring document in the same order as a model directory read. */
export function resolveModelDirectorySnapshot(
  document: DomainModelDocument,
  sourcePaths: ReadonlyMap<string, string>,
): ModelSourceParseResult {
  return parseOrderedModelFiles(
    serializeDomainModel(document, { sourcePaths }),
  );
}

function parseOrderedModelFiles(files: readonly ModelSourceFile[]) {
  const trees: readonly string[] = MODEL_SOURCE_TREES;
  const ordered = files.map((file) => {
    const segments = file.path.split('/');
    return { file, segments, tree: trees.indexOf(segments[0]!) };
  });
  ordered.sort(
    (
      { segments: left, tree: leftTree },
      { segments: right, tree: rightTree },
    ) => {
      const treeOrder = leftTree - rightTree;
      if (treeOrder) return treeOrder;
      for (let i = 1; i < Math.min(left.length, right.length); i++) {
        const order = left[i]!.localeCompare(right[i]!);
        if (order) return order;
      }
      return left.length - right.length;
    },
  );
  return parseModelSourceFiles(ordered.map(({ file }) => file));
}

/** Reads `model.json` plus the managed source trees below a model root. */
export async function readModelDirectory(
  root: string,
): Promise<ModelSourceParseResult & { files: ModelSourceFile[] }> {
  await assertRegularFile(path.join(root, MODEL_MANIFEST_PATH));
  const files: ModelSourceFile[] = [
    {
      path: MODEL_MANIFEST_PATH,
      content: await readFile(
        path.join(root, MODEL_MANIFEST_PATH),
        'utf8',
      ).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') {
          return '';
        }

        throw error;
      }),
    },
  ].filter((file) => file.content !== '');

  for (const tree of MODEL_SOURCE_TREES) {
    files.push(...(await readTree(root, tree)));
  }

  return { ...parseModelSourceFiles(files), files };
}

const readIfPresent = (absolute: string) =>
  readFile(absolute, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  });

export class ModelSourceChangedError extends Error {}

const assertExpected = (
  relative: string,
  found: string | undefined,
  expected?: ReadonlyMap<string, string>,
) => {
  if (expected && found !== expected.get(relative))
    throw new ModelSourceChangedError(`模型文件已被外部修改：${relative}`);
};

const removeStaleFiles = async (
  root: string,
  desired: ReadonlySet<string>,
  existing: readonly ModelSourceFile[],
  expected?: ReadonlyMap<string, string>,
): Promise<string[]> => {
  const removed: string[] = [];

  for (const file of existing) {
    if (desired.has(file.path)) {
      continue;
    }

    const absolute = path.join(root, file.path);
    await assertRegularFile(absolute);
    assertExpected(file.path, await readIfPresent(absolute), expected);
    await rm(absolute);
    removed.push(file.path);
  }

  return removed;
};

/**
 * Writes a document to a model root, touching only files that changed.
 *
 * - unchanged files are left byte-identical (no git churn);
 * - new or edited files are written through a temp file and atomic rename;
 * - `.json` files under the managed source trees that no longer exist in the
 *   document are removed (rename or delete of a modeled object);
 * - other trees (`validation/`, `generated/`…) are never touched.
 */
export async function writeModelDirectory(
  root: string,
  document: DomainModelDocument,
  options: {
    sortKeys?: boolean;
    expectedFiles?: readonly ModelSourceFile[];
  } = {},
): Promise<WriteModelResult> {
  return writeModelFiles(
    root,
    serializeDomainModel(document, options),
    options.expectedFiles,
  );
}

async function writeModelFiles(
  root: string,
  files: readonly ModelSourceFile[],
  expectedFiles?: readonly ModelSourceFile[],
): Promise<WriteModelResult> {
  const desired = new Set(files.map((file) => file.path));
  const written: string[] = [];
  const unchanged: string[] = [];

  // Preflight all managed trees and destinations before the first write.
  const existing = (
    await Promise.all(MODEL_SOURCE_TREES.map((tree) => readTree(root, tree)))
  ).flat();
  for (const file of files) await assertSourceFile(root, file.path);
  const expected =
    expectedFiles &&
    new Map(expectedFiles.map(({ path, content }) => [path, content]));
  for (const file of existing)
    assertExpected(file.path, file.content, expected);

  for (const file of files) {
    const absolute = path.join(root, file.path);
    await assertSourceFile(root, file.path);
    const current = await readIfPresent(absolute);
    assertExpected(file.path, current, expected);

    if (
      current === file.content ||
      sameDomainStory(file.path, current, file.content)
    ) {
      unchanged.push(file.path);
      continue;
    }

    await writeFileAtomically(absolute, file.content, {
      beforeRename:
        expected &&
        (async () => {
          await assertSourceFile(root, file.path);
          assertExpected(file.path, await readIfPresent(absolute), expected);
        }),
    });
    written.push(file.path);
  }

  const removed = await removeStaleFiles(root, desired, existing, expected);

  return { written, unchanged, removed };
}

/** Stage and verify one guarded publication for all changed model sources. */
export async function commitModelDirectory(
  modelDirectory: string,
  document: DomainModelDocument,
  {
    expectedDigest,
    sourcePaths,
  }: {
    expectedDigest?: string;
    sourcePaths?: ReadonlyMap<string, string>;
  } = {},
): Promise<
  WriteModelResult & {
    sourceDigest: string;
    savedDocument: DomainModelDocument;
    sourcePaths: ReadonlyMap<string, string>;
  }
> {
  const current = await readModelDirectory(modelDirectory);
  if (
    current.issues.length ||
    (expectedDigest !== undefined &&
      expectedDigest !== modelDigestOf(current.files))
  ) {
    throw new ModelSourceChangedError(
      'WORKSPACE_CHANGED: 磁盘上的模型已变更，请先从磁盘重新加载。',
    );
  }
  const previous = new Map(
    current.files.map((file) => [file.path, file.content]),
  );
  const baselineDigest = expectedDigest ?? modelDigestOf(current.files);
  const desired = serializeDomainModel(document, { sourcePaths });
  const written: string[] = [];
  const unchanged: string[] = [];
  const staged: { file: string; content: string | null }[] = [];
  for (const file of desired) {
    const content = previous.get(file.path);
    previous.delete(file.path);
    if (
      content === file.content ||
      sameDomainStory(file.path, content, file.content)
    ) {
      // Unedited domain stories retain their existing on-disk formatting.
      file.content = content!;
      unchanged.push(file.path);
    } else {
      written.push(file.path);
      staged.push({
        file: path.join(modelDirectory, file.path),
        content: file.content,
      });
    }
  }
  const removed = [...previous.keys()];
  for (const relative of removed)
    staged.push({ file: path.join(modelDirectory, relative), content: null });

  const saved = parseOrderedModelFiles(desired);
  if (saved.issues.length)
    throw new Error(
      saved.issues.map(({ path, message }) => `${path}: ${message}`).join('\n'),
    );
  const changedPaths = [...written, ...removed];
  if (staged.length) {
    for (const relative of changedPaths)
      await assertSourceFile(modelDirectory, relative);
    const beforePublish = async () => {
      const disk = await readModelDirectory(modelDirectory);
      if (disk.issues.length || modelDigestOf(disk.files) !== baselineDigest)
        throw new ModelSourceChangedError(
          'WORKSPACE_CHANGED: 写入期间磁盘上的模型已变更，请检查文件后重新加载。',
        );
      for (const relative of changedPaths)
        await assertSourceFile(modelDirectory, relative);
    };
    const first = staged[0]!;
    if (staged.length === 1 && first.content !== null) {
      // A single replacement needs no backup gap between two renames.
      await writeFileAtomically(first.file, first.content, {
        beforeRename: beforePublish,
      });
    } else {
      await withStagedOutputs({ files: staged }, async (swap) => {
        await beforePublish();
        swap();
        return true;
      });
    }
  }
  return {
    written,
    unchanged,
    removed,
    sourceDigest: modelDigestOf(desired),
    savedDocument: saved.document,
    sourcePaths: saved.sourcePaths,
  };
}
