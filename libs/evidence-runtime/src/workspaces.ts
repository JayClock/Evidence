import { randomUUID } from 'node:crypto';
import { realpathSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { scaffoldWorkspace } from '@evidence/delivery-pipeline';
import {
  readModelRootBytes,
  createWorkspaceRoot,
  openWorkspace,
  modelDigestOf,
  readModelDirectory,
  commitModelDirectory,
  ModelSourceChangedError,
} from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';
import { withWorkspaceLease } from './lease.js';

export async function readWorkspaceSnapshot(
  rootPath: string,
  issuePrefix = '',
) {
  const { root, model } = openWorkspace(rootPath);
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = await readModelDirectory(model);
    const sourceDigest = modelDigestOf(parsed.files);
    if (modelDigestOf((await readModelDirectory(model)).files) !== sourceDigest)
      continue;
    if (parsed.issues.length)
      throw new Error(
        issuePrefix +
          parsed.issues
            .map((issue) => issue.path + ': ' + issue.message)
            .join('\n'),
      );
    return {
      root,
      document: parsed.document,
      issues: parsed.issues,
      sourceDigest,
    };
  }
  throw new Error('SOURCE_CHANGED: workspace changed during read');
}
export function createWorkspace(
  target: string,
  document: DomainModelDocument,
  options: { createDirectory?: boolean; githubWorkflows?: boolean } = {},
) {
  return withWorkspaceLease([target], async () => {
    if (options.createDirectory) await createWorkspaceRoot(target);
    const workspace = await scaffoldWorkspace(target, document, {
      githubWorkflows: options.githubWorkflows,
    });
    return { ...workspace, document };
  });
}
export function createDraft(directory: string, document: DomainModelDocument) {
  return createWorkspace(path.join(directory, randomUUID()), document, {
    createDirectory: true,
    githubWorkflows: false,
  });
}
export function isDraft(root: string, directory?: string) {
  if (
    !directory ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(path.basename(root))
  )
    return false;
  try {
    return (
      lstatSync(root).isDirectory() &&
      path.dirname(realpathSync(root)) === realpathSync(directory)
    );
  } catch {
    return false;
  }
}
export function saveDraft(
  root: string,
  destination: string,
  directory?: string,
) {
  if (!isDraft(root, directory)) throw new Error('当前工作区不是本地草稿。');
  return withWorkspaceLease([root, destination], async () => {
    const { document } = await readWorkspaceSnapshot(root);
    const workspace = await scaffoldWorkspace(destination, document, {
      githubWorkflows: false,
    });
    return { ...workspace, document };
  });
}
export function saveWorkspace(
  root: string,
  document: DomainModelDocument,
  expectedDigest?: string,
): ReturnType<typeof commitModelDirectory> {
  return withWorkspaceLease([root], () =>
    commitModelDirectory(openWorkspace(root).model, document, {
      expectedDigest,
    }),
  );
}
export { ModelSourceChangedError };

export async function workspaceFingerprint(root: string) {
  const files = await readModelRootBytes(openWorkspace(root).model);
  return files.length
    ? modelDigestOf(files.map(({ path, bytes }) => ({ path, content: bytes })))
    : null;
}
