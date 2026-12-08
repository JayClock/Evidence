import { createHash } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence-poc/desktop-contracts/ipc';
import type {
  AppPreferencesSnapshot,
  WorkspaceSettingsSnapshot,
  WorkspaceSettingsUpdate,
} from '@evidence-poc/desktop-contracts/settings';
import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-acceptance';
import {
  openWorkspace,
  parseWorkspaceConfig,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence-poc/evidence-model-io';
import type { createAppPreferences } from './appPreferences';
import { autoUpdateDisabledByEnvironment } from './autoUpdate';

const errorMessage = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);
const result = async <T>(operation: () => T | Promise<T>) => {
  try {
    return { success: true, data: await operation() } as const;
  } catch (cause) {
    return { success: false, error: errorMessage(cause) } as const;
  }
};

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
    revision: createHash('sha256').update(JSON.stringify(config)).digest('hex'),
  };
}

export function registerSettingsIpc({
  ownsProject,
  preferences,
  regenerate,
  publishPreferences,
}: {
  ownsProject: (sender: WebContents, root: string) => boolean;
  preferences: ReturnType<typeof createAppPreferences>;
  regenerate: (sender: WebContents, root: string) => void;
  publishPreferences: (snapshot: AppPreferencesSnapshot) => void;
}) {
  const lanes = new Map<string, Promise<unknown>>();
  const workspaceFor = (sender: WebContents, root: unknown) => {
    if (typeof root !== 'string' || !ownsProject(sender, root))
      throw new Error('当前窗口未打开此工作区。');
    return openWorkspace(root);
  };
  const update = (sender: WebContents, input: WorkspaceSettingsUpdate) =>
    result(async () => {
      const root = workspaceFor(sender, input?.rootPath).root;
      const operation = async () => {
        const workspace = workspaceFor(sender, root);
        const previous = readSettings(workspace);
        if (previous.revision !== input.expectedRevision)
          throw new Error('工作区设置已变更，请重新打开设置后再保存。');
        const config = resolveWorkspaceConfig(
          parseWorkspaceConfig(input.config),
        );
        await writeWorkspaceConfig(root, config);
        regenerate(sender, root);
        return readSettings(workspace);
      };
      const queued = (lanes.get(root) ?? Promise.resolve()).then(
        operation,
        operation,
      );
      lanes.set(root, queued);
      try {
        return await queued;
      } finally {
        if (lanes.get(root) === queued) lanes.delete(root);
      }
    });

  ipcMain.handle(channels.workspaceSettingsGet, ({ sender }, root: unknown) =>
    result(async () => {
      const workspace = workspaceFor(sender, root);
      await lanes.get(workspace.root)?.catch(() => undefined);
      return readSettings(workspaceFor(sender, root));
    }),
  );
  ipcMain.handle(
    channels.workspaceSettingsUpdate,
    ({ sender }, input: WorkspaceSettingsUpdate) => update(sender, input),
  );
  ipcMain.handle(channels.appPreferencesGet, (_event, legacyLens: unknown) =>
    result(async () => ({
      preferences: await preferences.get(legacyLens),
      autoUpdateDisabledByEnvironment: autoUpdateDisabledByEnvironment(),
    })),
  );
  ipcMain.handle(channels.appPreferencesUpdate, (_event, input: unknown) =>
    result(async () => {
      const snapshot = {
        preferences: await preferences.update(input),
        autoUpdateDisabledByEnvironment: autoUpdateDisabledByEnvironment(),
      };
      publishPreferences(snapshot);
      return snapshot;
    }),
  );
}
