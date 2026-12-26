import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DomainModelDocument } from '@evidence/schema';
import {
  checkWorkspacePath,
  entryAt,
  resolveWorkspaceDirectory,
  workspacePaths,
} from './workspaceFiles.js';
import { writeModelDirectory } from './adapters/diskAdapter.js';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  parseWorkspaceConfig,
  type WorkspaceConfig,
} from './workspaceConfig.js';

/** Standalone model directories have no workspace-owned delivery policy. */
export function configForModelDirectory(modelDirectory: string) {
  const paths = workspacePaths(path.resolve(modelDirectory, '../..'));
  return resolveWorkspaceConfig(
    paths.model === path.resolve(modelDirectory)
      ? readWorkspaceConfig(paths.root)
      : {},
  );
}

/** A lightweight history check; opening still verifies and parses the workspace. */
export function modelDirectoryExists(rootPath: string): boolean {
  return existsSync(workspacePaths(rootPath).model);
}

/** Claim a new root without ever reusing an occupied path. */
export async function createWorkspaceRoot(rootPath: string): Promise<void> {
  if (!path.isAbsolute(rootPath)) throw new Error('项目位置必须是绝对路径。');
  await mkdir(path.dirname(path.normalize(rootPath)), { recursive: true });
  await mkdir(rootPath);
}

export function openWorkspace(rootPath: string) {
  const paths = workspacePaths(resolveWorkspaceDirectory(rootPath));
  checkWorkspacePath(paths.root, paths.manifest, 'file');
  if (!entryAt(paths.manifest))
    throw new Error(`WORKSPACE_NOT_INITIALIZED: missing ${paths.manifest}`);
  readWorkspaceConfig(paths.root);
  return paths;
}

/** The nearest .evidence entry owns discovery, even without a model manifest.
 * Never silently select a parent workspace across a repository boundary. */
export function findWorkspace(from: string) {
  let directory = resolveWorkspaceDirectory(from);
  for (;;) {
    if (entryAt(workspacePaths(directory).evidence))
      return openWorkspace(directory);
    const parent = path.dirname(directory);
    if (parent === directory || entryAt(path.join(directory, '.git')))
      throw new Error(
        `WORKSPACE_NOT_FOUND: no .evidence/model/model.json from ${from}`,
      );
    directory = parent;
  }
}

/** Initialize only after an explicit request. Never overwrite an existing .evidence entry. */
export async function initializeWorkspace(
  rootPath: string,
  document: DomainModelDocument,
  config: WorkspaceConfig = {},
) {
  const paths = workspacePaths(resolveWorkspaceDirectory(rootPath));
  if (entryAt(paths.evidence))
    throw new Error(
      `WORKSPACE_ALREADY_EXISTS: ${paths.evidence} 已存在，不会覆盖。`,
    );
  const configBytes = JSON.stringify(parseWorkspaceConfig(config)) + '\n';
  // Claim the directory exclusively; concurrent initializers cannot both write it.
  await mkdir(paths.evidence);
  const stage = path.join(paths.evidence, `.init-${randomUUID()}`);
  try {
    await mkdir(stage);
    await writeModelDirectory(path.join(stage, 'model'), document);
    await writeFile(
      path.join(paths.evidence, '.gitignore'),
      '/cache/\n/.init-*/\n*.tmp-*\n.sync-*.tmp\n*.stage-*\n*.backup-*\n.delivery-sync.lock/\n',
      { flag: 'wx' },
    );
    await writeFile(paths.config, configBytes, { flag: 'wx' });
    await rename(path.join(stage, 'model'), paths.model);
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
  return paths;
}
