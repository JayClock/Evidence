import path from 'node:path';
import {
  checkWorkspacePath,
  openWorkspace,
} from '@evidence-poc/evidence-model-io';

import {
  app,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  safeStorage,
  protocol,
} from 'electron';
import { AiConfigService } from './ai/aiConfigService';
import { registerAiConfigIpc } from './ai/aiConfigIpc';
import handlingInstallerEvent from 'electron-squirrel-startup';
import { startAutoUpdates } from './autoUpdate';
import { createAppPreferences } from './appPreferences';
import { registerSettingsIpc } from './settingsIpc';
import { EVIDENCE_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import { rendererResponse } from './rendererProtocol';
import { importLoginEnvironment } from './shellEnv';
import { getEvidenceMcpBridgeEndpoint } from '@evidence-poc/evidence-mcp';

import { EVIDENCE_MCP_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/mcpIpc';
import { registerAgentIpc } from './agentIpcHandlers';
import {
  createMcpDeliveryService,
  createMcpRequestHandler,
  createMcpSensorService,
  mcpClientConfigs,
  registerMcpIpc,
  startMcpBridgeRuntime,
  synchronizeEvidenceMcpRegistration,
} from '@evidence-poc/desktop-services';
import { registerDeliveryIpc } from './deliveryIpc';
import { createArtifactPipeline } from './artifactPipeline';
import { registerProjectIpc } from './projectIpc';
import { registerStoryIpc } from './storyIpc';
import { createProjectStore, RECENT_PROJECTS_FILE } from './projectStore';
import {
  createDashboardWindow,
  listEditorWindows,
  openEditorWindow,
  ownsEditorProject,
  setDevelopmentDockIcon,
  takeEditorInitialPrompt,
} from './windows';

const isMac = process.platform === 'darwin';
// Start the login shell while Electron initializes. AI configuration can cache the first credential lookup.
const loginEnvironment =
  app.isPackaged && process.platform !== 'win32' && !handlingInstallerEvent
    ? importLoginEnvironment()
    : Promise.resolve();

const startApplication = async (): Promise<void> => {
  setDevelopmentDockIcon();
  if (!MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    const root = path.join(__dirname, '../renderer', MAIN_WINDOW_VITE_NAME);
    protocol.handle('evidence', (request) =>
      rendererResponse(root, request.url),
    );
  }
  if (app.isPackaged) {
    process.env.EVIDENCE_OASDIFF_BIN ??= path.join(
      process.resourcesPath,
      'oasdiff',
      process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff',
    );
  }
  const projectStore = createProjectStore({
    recentProjectsFile: path.join(
      app.getPath('userData'),
      RECENT_PROJECTS_FILE,
    ),
  });

  const userData = app.getPath('userData');
  const preferences = createAppPreferences(userData);
  const endpoint = getEvidenceMcpBridgeEndpoint({
    platform: process.platform,
    userDataPath: userData,
  });
  const headlessEntry = path.join(__dirname, 'headless.js');
  const cipher =
    safeStorage.isEncryptionAvailable() &&
    !(
      process.platform === 'linux' &&
      safeStorage.getSelectedStorageBackend() === 'basic_text'
    )
      ? safeStorage
      : undefined;
  const aiConfig = new AiConfigService({
    agentDir: path.join(userData, 'pi-agent'),
    cipher,
    headlessEntry,
    version: app.getVersion(),
    environmentReady: loginEnvironment,
  });
  const artifacts = createArtifactPipeline({
    fingerprint: projectStore.fingerprint,
  });
  const agentIpc = registerAgentIpc({
    resolveLaunchSpec: (dir) => aiConfig.resolveLaunchSpec(dir),
    headlessEntry,
    mcpEndpoint: endpoint,
    version: app.getVersion(),
    sessionDirectoryFor(rootPath, sender) {
      if (!ownsEditorProject(sender, rootPath))
        throw new Error('当前窗口未打开此工作区。');
      const { root, cache } = openWorkspace(rootPath);
      const directory = path.join(cache, 'sessions');
      checkWorkspacePath(root, directory, 'directory');
      return directory;
    },
  });

  const persistence = registerProjectIpc({
    projectStore,
    openEditorWindow,
    ownsProject: ownsEditorProject,
    takeInitialPrompt: takeEditorInitialPrompt,
    onPersisted: (snapshot, isCurrent, publish) =>
      artifacts.schedule({ snapshot, isCurrent, publish }),
  });
  let draining = false;
  app.on('before-quit', (event) => {
    if (!persistence.hasPending() && !artifacts.hasPending() && !draining)
      return;
    event.preventDefault();
    if (draining) return;
    draining = true;
    void persistence.drain().then(async (success) => {
      if (success) await artifacts.drain();
      draining = false;
      if (success) app.quit();
    });
  });
  const storyIpc = registerStoryIpc({ ownsProject: ownsEditorProject });
  const aiConfigIpc = registerAiConfigIpc(aiConfig, () =>
    agentIpc.resetModels(),
  );
  app.once('will-quit', () => aiConfigIpc.dispose());
  app.once('will-quit', () => storyIpc.dispose());
  registerDeliveryIpc(ownsEditorProject, persistence.regenerate);
  registerSettingsIpc({
    ownsProject: ownsEditorProject,
    preferences,
    regenerate: persistence.regenerate,
    publishPreferences(snapshot) {
      for (const window of BrowserWindow.getAllWindows())
        if (!window.isDestroyed())
          window.webContents.send(
            EVIDENCE_IPC_CHANNELS.appPreferencesChanged,
            snapshot,
          );
    },
  });
  app.once('will-quit', () => agentIpc.dispose());

  const registration = await synchronizeEvidenceMcpRegistration({
    endpoint,
    executablePath: process.execPath,
    headlessEntry,
    configs: mcpClientConfigs({ platform: process.platform }),
  }).catch(() => ({ updated: [], skipped: [], failed: [] }));

  const mcpSensors = createMcpSensorService();
  const mcpDelivery = createMcpDeliveryService();
  const runtime = await startMcpBridgeRuntime({
    endpoint,
    getActiveContents: () => {
      const [active] = listEditorWindows();

      return active?.webContents ?? null;
    },
    getSessionContents: agentIpc.sessionContents,
    applyModelPatch: (contents, patch, authorize, context) =>
      context?.sessionToken === undefined
        ? agentIpc.requestMcpPatch(contents, patch, authorize)
        : agentIpc.requestSessionPatch(contents, patch, context.sessionToken),
    createHandler: ({
      contents,
      context,
      renderer,
      applyModelPatch,
      capture,
      onCall,
    }) => {
      const handler = createMcpRequestHandler({
        renderer,
        applyModelPatch,
        capture,
        sensors: mcpSensors,
        delivery: mcpDelivery,
      });
      return async (request) => {
        onCall();
        const local =
          contents &&
          (await agentIpc.handleMcpRead(contents, request, context));
        return local ?? (await handler(request));
      };
    },
    publishStatus: (status) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) {
          window.webContents.send(EVIDENCE_MCP_IPC_CHANNELS.status, status);
        }
      }
    },
    registeredClients: registration.updated,
  }).catch((error: unknown) => {
    process.stderr.write(
      `MCP bridge 未启动：${error instanceof Error ? error.message : '未知错误'}\n`,
    );

    return null;
  });

  if (runtime !== null) {
    const ipc = registerMcpIpc({ runtime, ipcMain });

    app.once('will-quit', () => {
      ipc.dispose();
      void runtime.dispose();
    });
  }

  createDashboardWindow();
  const local = await preferences.get().catch((error: unknown) => {
    console.warn('[preferences]', error);
    return undefined;
  });
  startAutoUpdates(local?.autoUpdate);
};

if (handlingInstallerEvent || !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'evidence',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
  if (isMac) {
    nativeTheme.themeSource = 'light';
  }

  void app
    .whenReady()
    .then(startApplication)
    .then(() => {
      const focusWindow = () => {
        const window =
          BrowserWindow.getFocusedWindow() ??
          BrowserWindow.getAllWindows()[0] ??
          createDashboardWindow();
        if (window.isMinimized()) window.restore();
        window.focus();
      };
      app.on('second-instance', focusWindow);
      app.on('activate', focusWindow);
    });

  app.on('window-all-closed', () => {
    if (!isMac) {
      app.quit();
    }
  });
}
