import { homedir } from 'node:os';
import type { WorkspaceWindows } from './workspaceWindows';
import { ipcMain, type WebContents } from 'electron';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import type {
  AppPreferencesSnapshot,
  WorkspaceSettingsUpdate,
} from '@evidence/desktop-contracts/settings';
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

export function registerSettingsIpc({
  ownsProject,
  preferences,
  settings,
  publishPreferences,
}: {
  ownsProject: (sender: WebContents, root: string) => boolean;
  preferences: ReturnType<typeof createAppPreferences>;
  settings: WorkspaceWindows['settings'];
  publishPreferences: (snapshot: AppPreferencesSnapshot) => void;
}) {
  function workspace(
    sender: WebContents,
    root: string,
    input?: WorkspaceSettingsUpdate,
  ) {
    return result(() => {
      if (typeof root !== 'string' || !ownsProject(sender, root))
        throw Error('当前窗口未打开此工作区。');
      return settings(sender, root, input);
    });
  }
  ipcMain.handle(channels.workspaceSettingsGet, ({ sender }, root: string) =>
    workspace(sender, root),
  );
  ipcMain.handle(
    channels.workspaceSettingsUpdate,
    ({ sender }, input: WorkspaceSettingsUpdate) =>
      workspace(sender, input?.rootPath, input),
  );
  ipcMain.handle(channels.appPreferencesGet, (_event, legacyLens: unknown) =>
    result(async () => ({
      preferences: await preferences.get(legacyLens),
      homeDirectory: homedir(),
      autoUpdateDisabledByEnvironment: autoUpdateDisabledByEnvironment(),
    })),
  );
  ipcMain.handle(channels.appPreferencesUpdate, (_event, input: unknown) =>
    result(async () => {
      const snapshot = {
        preferences: await preferences.update(input),
        homeDirectory: homedir(),
        autoUpdateDisabledByEnvironment: autoUpdateDisabledByEnvironment(),
      };
      publishPreferences(snapshot);
      return snapshot;
    }),
  );
}
