import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { ipcMain, type WebContents } from 'electron';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence-poc/desktop-contracts/ipc';
import type {
  AppPreferencesSnapshot,
  DeploymentOverlayUpdate,
  WorkspaceSettingsSnapshot,
  WorkspaceSettingsUpdate,
} from '@evidence-poc/desktop-contracts/settings';
import { parseDeploymentOverlay } from '@evidence-poc/evidence-api';
import {
  checkWorkspacePath,
  openWorkspace,
  parseWorkspaceConfig,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
  writeWorkspaceFile,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence-poc/evidence-model-io';
import type { createAppPreferences } from './appPreferences';
import { autoUpdateDisabledByEnvironment } from './autoUpdate';
import { resolveDesktopWorkspaceConfig } from './desktopWorkspaceConfig';

const errorMessage = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);
const result = async <T>(operation: () => T | Promise<T>) => {
  try {
    return { success: true, data: await operation() } as const;
  } catch (cause) {
    return { success: false, error: errorMessage(cause) } as const;
  }
};

function readOverlayBytes(workspace: ReturnType<typeof openWorkspace>) {
  checkWorkspacePath(workspace.root, workspace.deploymentOverlay, 'file');
  try {
    return readFileSync(workspace.deploymentOverlay, 'utf8');
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw cause;
  }
}

function readSettings(workspace: ReturnType<typeof openWorkspace>) {
  const config = readWorkspaceConfig(workspace.root);
  const bytes = readOverlayBytes(workspace);
  let deploymentOverlay: WorkspaceSettingsSnapshot['deploymentOverlay'] = null;
  let deploymentOverlayError: string | undefined;
  if (bytes !== undefined) {
    try {
      deploymentOverlay = parseDeploymentOverlay(JSON.parse(bytes));
    } catch (cause) {
      deploymentOverlayError = errorMessage(cause);
    }
  }
  const snapshot: WorkspaceSettingsSnapshot = {
    config: resolveDesktopWorkspaceConfig(
      workspace,
      config,
      bytes !== undefined,
    ),
    acceptanceLimits: WORKSPACE_ACCEPTANCE_LIMITS,
    deploymentOverlay,
    ...(deploymentOverlayError && { deploymentOverlayError }),
    revision: createHash('sha256')
      .update(JSON.stringify([config, bytes]))
      .digest('hex'),
  };
  return { snapshot, bytes, config };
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
  const update = (
    sender: WebContents,
    input: WorkspaceSettingsUpdate | DeploymentOverlayUpdate,
    updateConfig: boolean,
  ) =>
    result(async () => {
      const root = workspaceFor(sender, input?.rootPath).root;
      const operation = async () => {
        const workspace = workspaceFor(sender, root);
        const previous = readSettings(workspace);
        if (previous.snapshot.revision !== input.expectedRevision)
          throw new Error('工作区设置已变更，请重新打开设置后再保存。');
        const config = updateConfig
          ? resolveWorkspaceConfig(
              parseWorkspaceConfig(
                'config' in input ? input.config : undefined,
              ),
            )
          : undefined;
        const overlay =
          input.deploymentOverlay === undefined
            ? undefined
            : parseDeploymentOverlay(input.deploymentOverlay);
        if (!updateConfig && overlay === undefined)
          throw new Error('缺少部署映射。');
        if (
          (config ?? previous.snapshot.config).delivery.deploymentOverlay &&
          !overlay &&
          !previous.snapshot.deploymentOverlay
        )
          throw new Error(
            previous.snapshot.deploymentOverlayError ??
              '启用部署单元切分需要有效的部署映射。',
          );

        const overlayBytes =
          overlay === undefined
            ? undefined
            : JSON.stringify(overlay, null, 2) + '\n';
        if (overlayBytes !== undefined)
          await writeWorkspaceFile(
            root,
            workspace.deploymentOverlay,
            overlayBytes,
          );
        try {
          if (config) {
            // An external editor can change the config while the separate overlay is written.
            if (
              JSON.stringify(readWorkspaceConfig(root)) !==
              JSON.stringify(previous.config)
            )
              throw new Error('工作区配置已变更，请重新打开设置后再保存。');
            await writeWorkspaceConfig(root, config);
          }
        } catch (cause) {
          if (
            overlayBytes !== undefined &&
            overlayBytes !== previous.bytes &&
            readOverlayBytes(workspace) === overlayBytes
          ) {
            if (previous.bytes === undefined)
              await unlink(workspace.deploymentOverlay);
            else
              await writeWorkspaceFile(
                root,
                workspace.deploymentOverlay,
                previous.bytes,
              );
          }
          throw cause;
        }
        regenerate(sender, root);
        return readSettings(workspace).snapshot;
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
      return readSettings(workspaceFor(sender, root)).snapshot;
    }),
  );
  ipcMain.handle(
    channels.workspaceSettingsUpdate,
    ({ sender }, input: WorkspaceSettingsUpdate) => update(sender, input, true),
  );
  ipcMain.handle(
    channels.deploymentOverlayUpdate,
    ({ sender }, input: DeploymentOverlayUpdate) =>
      update(sender, input, false),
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
