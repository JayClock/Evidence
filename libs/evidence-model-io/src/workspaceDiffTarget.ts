import { realpathSync } from 'node:fs';
import path from 'node:path';
import { MODEL_MANIFEST_PATH } from '@evidence/model-core';
import { isRecord } from '@evidence/schema';
import {
  checkWorkspacePath,
  entryAt,
  openWorkspace,
  verifyContainedPath,
  readWorkspaceJson,
  workspacePaths,
} from './workspace.js';
import { readRegularFile } from './adapters/managedDirectory.js';

export interface WorkspaceDiffTarget {
  kind: 'openapi' | 'model';
  path: string;
  workspaceRoot?: string;
  modelId?: string;
}

const identifier = (value: unknown, key: string): string | undefined =>
  isRecord(value) && typeof value[key] === 'string' ? value[key] : undefined;

/** Resolve a workspace (published release preferred), model directory, or JSON operand. */
export function resolveWorkspaceDiffTarget(
  cwd: string,
  operand: string,
): WorkspaceDiffTarget {
  const absolute = path.resolve(cwd, operand);
  if (absolute.endsWith('.json') && !entryAt(absolute)?.isDirectory()) {
    const workspace = workspacePaths(path.resolve(absolute, '../../../..'));
    if (absolute === path.join(workspace.release, 'openapi.json')) {
      checkWorkspacePath(workspace.root, absolute, 'file');
      const topology = readWorkspaceJson(
        workspace.root,
        path.join(workspace.release, 'topology.json'),
      );
      return {
        kind: 'openapi',
        path: absolute,
        workspaceRoot: workspace.root,
        modelId:
          identifier(topology, 'modelId') ??
          identifier(
            readWorkspaceJson(workspace.root, workspace.manifest),
            'id',
          ),
      };
    }
    return { kind: 'openapi', path: absolute };
  }
  const paths = workspacePaths(absolute);
  if (entryAt(paths.evidence)) {
    const workspace = workspacePaths(realpathSync(absolute));
    const release = path.join(workspace.release, 'openapi.json');
    checkWorkspacePath(workspace.root, release, 'file');
    // An exported contract is self-contained, even when its workspace uses an older config.
    return resolveWorkspaceDiffTarget(
      cwd,
      entryAt(release) ? release : openWorkspace(absolute).model,
    );
  }
  let modelId: string | undefined;
  const manifest = path.join(absolute, MODEL_MANIFEST_PATH);
  if (entryAt(manifest)) {
    try {
      verifyContainedPath(absolute, manifest, 'file');
      const bytes = readRegularFile(manifest);
      if (bytes) modelId = identifier(JSON.parse(bytes.toString('utf8')), 'id');
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // The model loader reports malformed sources as structured diagnostics.
    }
  }
  return { kind: 'model', path: absolute, modelId };
}
