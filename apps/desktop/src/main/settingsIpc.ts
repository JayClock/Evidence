import { homedir } from 'node:os';
import { createWorkspaceSettingsService } from '@evidence/desktop-services';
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
  regenerate,
  publishPreferences,
}: {
  ownsProject: (sender: WebContents, root: string) => boolean;
  preferences: ReturnType<typeof createAppPreferences>;
  regenerate: (sender: WebContents, root: string) => void;
  publishPreferences: (snapshot: AppPreferencesSnapshot) => void;
}) {
  const settings = createWorkspaceSettingsService();
  ipcMain.handle(channels.workspaceSettingsGet, ({ sender }, root: unknown) =>
    result(() =>
      settings.readWorkspaceSettings(root, (path) => ownsProject(sender, path)),
    ),
  );
  ipcMain.handle(
    channels.workspaceSettingsUpdate,
    ({ sender }, input: WorkspaceSettingsUpdate) =>
      result(async () => {
        const { root, snapshot } = await settings.updateWorkspaceSettings(
          input,
          (path) => ownsProject(sender, path),
        );
        if (ownsProject(sender, root)) regenerate(sender, root);
        return snapshot;
      }),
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
