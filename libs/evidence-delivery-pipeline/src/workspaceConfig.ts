import path from 'node:path';
import { readPublishedHypermediaFormat } from '@evidence-poc/evidence-api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  entryAt,
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  type openWorkspace,
  type ResolvedWorkspaceConfig,
  type WorkspaceConfig,
  type WorkspaceDeliveryConfig,
} from '@evidence-poc/evidence-model-io';
import { renderGithubWorkflows } from './githubWorkflows.js';
import { suiteManifest } from '@evidence-poc/evidence-acceptance';

/** Pin the inputs shared by draft planning and release/acceptance planning. */
export function readWorkspaceDeliverableInputs(
  workspace: ReturnType<typeof openWorkspace>,
  options?: ResolveEffectiveConfigOptions,
) {
  const selection = readDeliverySelection(workspace.root);
  const config = readWorkspaceConfig(workspace.root);
  return {
    selection,
    config,
    effectiveConfig: resolveEffectiveWorkspaceConfig(
      workspace,
      config,
      options,
    ),
  };
}

export const isBrunoOutputPath = (relativePath: string): boolean =>
  relativePath === 'bruno.json' ||
  relativePath.endsWith('.bru') ||
  relativePath === 'index' ||
  relativePath.startsWith('index/');

export interface ResolveEffectiveConfigOptions {
  /** Explicit overrides take precedence over persisted settings and inference. */
  readonly overrides?: Partial<WorkspaceDeliveryConfig>;
  /** Infer from existing workflow paths, or keep the workspace default. */
  readonly githubWorkflowsFallback?: 'infer-from-disk' | 'default';
  /** For legacy workspaces, distinguish a native-only suite from a Bruno export. */
  readonly inferBrunoFromDisk?: boolean;
}

function hasExistingManagedWorkflows(root: string): boolean {
  const generated = renderGithubWorkflows();
  const { missing } = checkManagedFiles(root, generated);
  // A stale workflow still counts; the writer checks ownership before replacing it.
  return missing.length < Object.keys(generated).length;
}

export function resolveEffectiveWorkspaceConfig(
  workspace: ReturnType<typeof openWorkspace>,
  config: WorkspaceConfig,
  {
    overrides,
    githubWorkflowsFallback = 'default',
    inferBrunoFromDisk = false,
  }: ResolveEffectiveConfigOptions = {},
): ResolvedWorkspaceConfig {
  const resolved = resolveWorkspaceConfig(config);
  const configured = config.delivery;
  const acceptanceFileExists = (name: string) => {
    const file = path.join(workspace.acceptance, name);
    checkWorkspacePath(workspace.root, file, 'file');
    return Boolean(entryAt(file));
  };
  return {
    ...resolved,
    delivery: {
      hypermediaFormat:
        overrides?.hypermediaFormat ??
        configured?.hypermediaFormat ??
        readPublishedHypermediaFormat(workspace.root),
      bruno:
        overrides?.bruno ??
        configured?.bruno ??
        (inferBrunoFromDisk
          ? !acceptanceFileExists(suiteManifest) ||
            acceptanceFileExists('bruno.json')
          : resolved.delivery.bruno),
      agentsMd: overrides?.agentsMd ?? resolved.delivery.agentsMd,
      githubWorkflows:
        overrides?.githubWorkflows ??
        configured?.githubWorkflows ??
        (githubWorkflowsFallback === 'infer-from-disk'
          ? hasExistingManagedWorkflows(workspace.root)
          : resolved.delivery.githubWorkflows),
    },
  };
}
