import path from 'node:path';
import { MODEL_MANIFEST_PATH } from '@evidence/model-core';
import {
  checkWorkspacePath,
  entryAt,
  openWorkspace,
  readRegularFile,
  readWorkspaceJson,
  resolveWorkspaceDirectory,
  verifyContainedPath,
  workspacePaths,
} from '@evidence/model-io';
import { isRecord } from '@evidence/schema';

export interface DiffTarget {
  kind: 'openapi' | 'model';
  path: string;
  workspaceRoot?: string;
  modelId?: string;
}

const identifier = (value: unknown, key: string): string | undefined =>
  isRecord(value) && typeof value[key] === 'string' ? value[key] : undefined;

const openApiTarget = (
  workspace: ReturnType<typeof workspacePaths>,
  file: string,
): DiffTarget => ({
  kind: 'openapi',
  path: file,
  workspaceRoot: workspace.root,
  modelId:
    identifier(
      readWorkspaceJson(
        workspace.root,
        path.join(workspace.release, 'topology.json'),
      ),
      'modelId',
    ) ??
    identifier(readWorkspaceJson(workspace.root, workspace.manifest), 'id'),
});

const modelTarget = (directory: string): DiffTarget => {
  let modelId: string | undefined;
  const manifest = path.join(directory, MODEL_MANIFEST_PATH);
  if (entryAt(manifest)) {
    verifyContainedPath(directory, manifest, 'file');
    try {
      const bytes = readRegularFile(manifest);
      if (bytes) modelId = identifier(JSON.parse(bytes.toString('utf8')), 'id');
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // The model loader reports malformed sources as structured diagnostics.
    }
  }
  return { kind: 'model', path: directory, modelId };
};

export function resolveDiffTarget(cwd: string, operand: string): DiffTarget {
  const absolute = path.resolve(cwd, operand);
  if (absolute.endsWith('.json') && !entryAt(absolute)?.isDirectory()) {
    const workspace = workspacePaths(path.resolve(absolute, '../../../..'));
    if (absolute === path.join(workspace.release, 'openapi.json')) {
      checkWorkspacePath(workspace.root, absolute, 'file');
      return openApiTarget(workspace, absolute);
    }
    return { kind: 'openapi', path: absolute };
  }
  if (entryAt(workspacePaths(absolute).evidence)) {
    const workspace = workspacePaths(resolveWorkspaceDirectory(absolute));
    const release = path.join(workspace.release, 'openapi.json');
    checkWorkspacePath(workspace.root, release, 'file');
    // Published contracts can be compared independently of workspace config.
    if (entryAt(release)) return openApiTarget(workspace, release);
    return modelTarget(openWorkspace(workspace.root).model);
  }
  return modelTarget(absolute);
}
