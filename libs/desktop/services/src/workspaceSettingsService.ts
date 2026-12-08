import { digestBytes } from '@evidence-poc/evidence-schema';
import type {
  WorkspaceSettingsSnapshot,
  WorkspaceSettingsUpdate,
} from '@evidence-poc/desktop-contracts/settings';
import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-delivery-pipeline';
import {
  openWorkspace,
  parseWorkspaceConfig,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence-poc/evidence-model-io';
function readSettings(
  workspace: ReturnType<typeof openWorkspace>,
): WorkspaceSettingsSnapshot {
  const config = readWorkspaceConfig(workspace.root);
  return {
    config: resolveEffectiveWorkspaceConfig(workspace, config, {
      githubWorkflowsFallback: 'infer-from-disk',
      inferBrunoFromDisk: true,
    }),
    acceptanceLimits: WORKSPACE_ACCEPTANCE_LIMITS,
    revision: digestBytes(JSON.stringify(config)),
  };
}

export function createWorkspaceSettingsService() {
  const lanes = new Map<string, Promise<WorkspaceSettingsSnapshot>>();
  const workspaceFor = (
    root: unknown,
    ownsProject: (root: string) => boolean,
  ) => {
    if (typeof root !== 'string' || !ownsProject(root))
      throw new Error('当前窗口未打开此工作区。');
    return openWorkspace(root);
  };
  return {
    async readWorkspaceSettings(
      root: unknown,
      ownsProject: (root: string) => boolean,
    ) {
      const workspace = workspaceFor(root, ownsProject);
      await lanes.get(workspace.root)?.catch(() => undefined);
      return readSettings(workspaceFor(root, ownsProject));
    },
    async updateWorkspaceSettings(
      input: WorkspaceSettingsUpdate,
      ownsProject: (root: string) => boolean,
    ) {
      const root = workspaceFor(input?.rootPath, ownsProject).root;
      const operation = async () => {
        const workspace = workspaceFor(root, ownsProject);
        const previous = readSettings(workspace);
        if (previous.revision !== input.expectedRevision)
          throw new Error('工作区设置已变更，请重新打开设置后再保存。');
        const config = resolveWorkspaceConfig(
          parseWorkspaceConfig(input.config),
        );
        await writeWorkspaceConfig(root, config);
        return readSettings(workspace);
      };
      const queued = (lanes.get(root) ?? Promise.resolve()).then(
        operation,
        operation,
      );
      lanes.set(root, queued);
      try {
        return { root, snapshot: await queued };
      } finally {
        if (lanes.get(root) === queued) lanes.delete(root);
      }
    },
  };
}
