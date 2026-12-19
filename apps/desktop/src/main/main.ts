import path from 'node:path';

import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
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
import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';
import { rendererResponse } from './rendererProtocol';
import { createCliSupervisor } from './cliSupervisor';
import { registerWorkspaceRuntimeIpc } from './workspaceRuntimeIpc';
import { importLoginEnvironment } from './shellEnv';

import { EVIDENCE_MCP_IPC_CHANNELS } from '@evidence/desktop-contracts/mcpIpc';
import { registerAgentIpc } from './agentIpcHandlers';
import {
  createArtifactPipeline,
  createProjectStore,
  RECENT_PROJECTS_FILE,
  workspaceAgentSessionDirectory,
  createMcpRequestHandler,
  mcpClientConfigs,
  registerMcpIpc,
  startMcpBridgeRuntime,
  synchronizeEvidenceMcpRegistration,
} from '@evidence/desktop-services';
import { registerDeliveryIpc } from './deliveryIpc';
import { registerChainDebugIpc } from './chainDebugIpc';
import { registerProjectIpc } from './projectIpc';
import { registerStoryIpc } from './storyIpc';
import {
  closeDashboardFor,
  openOrFocusDashboardWindow,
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
  const userData = app.getPath('userData');
  const projectStore = createProjectStore({
    draftDirectory: path.join(userData, 'drafts'),
    starterModelsDirectory: path.join(app.getAppPath(), 'starter-models'),
    recentProjectsFile: path.join(userData, RECENT_PROJECTS_FILE),
  });

  const preferences = createAppPreferences(userData, app.getPath('documents'));
  const cliDirectory = app.isPackaged
    ? path.join(process.resourcesPath, 'cli-host')
    : path.resolve(__dirname, '../../../dist/cli-host');
  let mcpEndpoint: string | undefined;
  const cliEntry = path.join(cliDirectory, 'dist', 'cli.js');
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
    cliEntry,
    version: app.getVersion(),
    environmentReady: loginEnvironment,
  });
  const cliSupervisor = createCliSupervisor({
    directory: cliDirectory,
    executable: process.execPath,
    drafts: path.join(userData, 'drafts'),
    native: path.join(
      process.resourcesPath,
      'oasdiff',
      process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff',
    ),
    resolveLaunchSpec: (directory) => aiConfig.resolveLaunchSpec(directory),
  });
  const disposeRuntimeIpc = registerWorkspaceRuntimeIpc(cliSupervisor);
  app.once('will-quit', () => {
    disposeRuntimeIpc();
    void cliSupervisor.shutdown();
  });
  const artifacts = createArtifactPipeline({
    fingerprint: projectStore.fingerprint,
  });
  const agentIpc = registerAgentIpc({
    resolveLaunchSpec: (dir) => aiConfig.resolveLaunchSpec(dir),
    headlessEntry: cliEntry,
    mcpEndpoint: () => mcpEndpoint,
    version: app.getVersion(),
    sessionDirectoryFor(rootPath, sender) {
      if (!ownsEditorProject(sender, rootPath))
        throw new Error('当前窗口未打开此工作区。');
      return workspaceAgentSessionDirectory(rootPath);
    },
  });

  const persistence = registerProjectIpc({
    projectStore,
    preferences,
    closeDashboardFor,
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
  const storyIpc = registerStoryIpc({
    ownsProject: ownsEditorProject,
    runtime: cliSupervisor,
  });
  const aiConfigIpc = registerAiConfigIpc(aiConfig, agentIpc.resetModels);
  app.once('will-quit', () => aiConfigIpc.dispose());
  app.once('will-quit', () => storyIpc.dispose());
  registerDeliveryIpc(ownsEditorProject, cliSupervisor);
  app.once('will-quit', registerChainDebugIpc(ownsEditorProject));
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

  const runtime = await startMcpBridgeRuntime({
    getActiveContents: () => {
      const [active] = listEditorWindows();

      return active?.webContents ?? null;
    },
    getSessionContents: agentIpc.sessionContents,
    commitOperator: (contents, patch, authorize, context) =>
      context?.sessionToken === undefined
        ? agentIpc.requestMcpPatch(contents, patch, authorize)
        : agentIpc.requestSessionPatch(contents, patch, context.sessionToken),
    createHandler: ({
      contents,
      context,
      renderer,
      commitOperator,
      capture,
      onCall,
    }) =>
      createMcpRequestHandler({
        renderer,
        commitOperator,
        capture,
        onCall,
        readSession: contents
          ? (request) => agentIpc.handleMcpRead(contents, request, context)
          : undefined,
      }),
    publishStatus: (status) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) {
          window.webContents.send(EVIDENCE_MCP_IPC_CHANNELS.status, status);
        }
      }
    },
  }).catch((error: unknown) => {
    process.stderr.write(
      `MCP bridge 未启动：${error instanceof Error ? error.message : '未知错误'}\n`,
    );

    return null;
  });

  if (runtime !== null) {
    mcpEndpoint = runtime.endpoint;
    const registration = await synchronizeEvidenceMcpRegistration({
      endpoint: runtime.endpoint,
      token: runtime.token,
      executablePath: process.execPath,
      cliEntry,
      configs: mcpClientConfigs({ platform: process.platform }),
    });
    runtime.setRegisteredClients(registration.updated);
    const ipc = registerMcpIpc({ runtime, ipcMain });

    app.once('will-quit', () => {
      ipc.dispose();
      void runtime.dispose();
    });
  }

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: 'appMenu' as const }] : []),
      {
        label: '文件',
        submenu: [
          {
            label: '打开首页',
            accelerator: 'CommandOrControl+Shift+H',
            click: openOrFocusDashboardWindow,
          },
          { type: 'separator' },
          { role: isMac ? 'close' : 'quit' },
        ],
      },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]),
  );
  const local = await preferences.get().catch((error: unknown) => {
    console.warn('[preferences]', error);
    return undefined;
  });
  startAutoUpdates(local?.autoUpdate);
  if (local?.reopenLastProject) {
    try {
      const latest = (await projectStore.listRecent()).find(
        (item) => item.exists !== false,
      );
      if (latest) {
        const result = await projectStore.open(latest.rootPath);
        if (result.success) {
          await openEditorWindow(result.project.rootPath);
          return;
        }
      }
    } catch (error) {
      console.warn('[restore project]', error);
    }
  }
  openOrFocusDashboardWindow();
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
          openOrFocusDashboardWindow();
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
