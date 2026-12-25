import { randomUUID } from 'node:crypto';
import { isDraft } from './native.js';
export { isDraft } from './native.js';
import path from 'node:path';
import { scaffoldWorkspace } from '@evidence/delivery-pipeline';
import {
  readModelRootBytes,
  createWorkspaceRoot,
  openWorkspace,
  modelDigestOf,
  commitModelDirectory,
  ModelSourceChangedError,
} from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';
import type { BusinessCounterexample } from '@evidence/protocol';
import {
  listBusinessCounterexamples,
  writeBusinessCounterexamples,
} from './businessCounterexamples.js';
import { readWorkspaceSnapshot } from './queries.js';
export { readWorkspaceSnapshot } from './queries.js';
import { withWorkspaceLease } from './lease.js';

export function createWorkspace(
  target: string,
  document: DomainModelDocument,
  options: {
    createDirectory?: boolean;
    githubWorkflows?: boolean;
    businessCounterexamples?: readonly BusinessCounterexample[];
  } = {},
) {
  return withWorkspaceLease([target], async () => {
    if (options.createDirectory) await createWorkspaceRoot(target);
    const workspace = await scaffoldWorkspace(target, document, {
      githubWorkflows: options.githubWorkflows,
    });
    if (options.businessCounterexamples)
      await writeBusinessCounterexamples(
        workspace.root,
        options.businessCounterexamples,
      );
    return { ...workspace, document };
  });
}
export function createDraft(directory: string, document: DomainModelDocument) {
  return createWorkspace(path.join(directory, randomUUID()), document, {
    createDirectory: true,
    githubWorkflows: false,
  });
}
export function saveDraft(
  root: string,
  destination: string,
  directory?: string,
) {
  if (!isDraft(root, directory)) throw new Error('当前工作区不是本地草稿。');
  return withWorkspaceLease([root, destination], async () => {
    const { document } = await readWorkspaceSnapshot(root);
    const cases = listBusinessCounterexamples(root);
    const workspace = await scaffoldWorkspace(destination, document, {
      githubWorkflows: false,
    });
    await writeBusinessCounterexamples(workspace.root, cases);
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
