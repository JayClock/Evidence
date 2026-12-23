import path from 'node:path';
import { tmpdir } from 'node:os';
import { realpathSync } from 'node:fs';

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  safeStorage,
  protocol,
} from 'electron';
import { createAiConfiguration } from '@evidence/desktop-native/ai';
import { registerAiConfigIpc } from './ai/aiConfigIpc';
import handlingInstallerEvent from 'electron-squirrel-startup';
import { startAutoUpdates } from './autoUpdate';
import { showDesktopAbout } from './desktopAbout';
import { requestProfiles } from './debugCredentials';
import { createAppPreferences } from './appPreferences';
import { registerSettingsIpc } from './settingsIpc';
import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';
import { rendererResponse } from './rendererProtocol';
import { importLoginEnvironment } from './shellEnv';

import { EVIDENCE_MCP_IPC_CHANNELS } from '@evidence/desktop-contracts/mcpIpc';
import { createWorkspaceWindows } from './workspaceWindows';
import { createCliSupervisor } from './cliSupervisor';
import {
  createProjectCatalog,
  RECENT_PROJECTS_FILE,
} from '@evidence/desktop-native/projects';
import {
  startDesktopMcpBridge,
  type RegistrationPreview,
} from '@evidence/desktop-native/mcp';
import { registerProjectIpc } from './projectIpc';
import {
  closeDashboardFor,
  isDashboard,
  openOrFocusDashboardWindow,
  listEditorWindows,
  openEditorWindow,
  ownsEditorProject,
  setDevelopmentDockIcon,
  takeEditorInitialPrompt,
  viewMenu,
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
  const projectCatalog = createProjectCatalog({
    draftDirectory: path.join(userData, 'drafts'),
    starterModelsDirectory: path.join(app.getAppPath(), 'starter-models'),
    recentProjectsFile: path.join(userData, RECENT_PROJECTS_FILE),
  });

  const preferences = createAppPreferences(userData, app.getPath('documents'));
  const cliDirectory = app.isPackaged
    ? path.join(process.resourcesPath, 'cli-host')
    : path.resolve(app.getAppPath(), '../../dist/cli-host');

  const cliEntry = path.join(cliDirectory, 'dist', 'cli.js');
  const cipher =
    safeStorage.isEncryptionAvailable() &&
    !(
      process.platform === 'linux' &&
      safeStorage.getSelectedStorageBackend() === 'basic_text'
    )
      ? safeStorage
      : undefined;
  const aiConfig = createAiConfiguration({
    agentDir: path.join(userData, 'pi-agent'),
    cipher,
    cliEntry,
    version: app.getVersion(),
    environmentReady: loginEnvironment,
  });
  const supervisor = createCliSupervisor({
    directory: cliDirectory,
    executable: process.execPath,
    drafts: path.join(userData, 'drafts'),
    native:
      process.env.EVIDENCE_OASDIFF_BIN ??
      path.join(
        app.getAppPath(),
        'resources',
        process.platform + '-' + process.arch,
        'oasdiff',
        process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff',
      ),
    resolveProfiles: (origins, roles) =>
      requestProfiles(origins, roles, process.env, async () => {
        const { response } = await dialog.showMessageBox({
          type: 'question',
          message: '允许将联调凭据用于这些服务？',
          detail: origins.join(String.fromCharCode(10)),
          buttons: ['取消', '仅本次联调'],
          cancelId: 0,
          defaultId: 0,
        });
        return response === 1;
      }),
    resolveLaunchSpec: (dir) => aiConfig.resolveLaunchSpec(dir),
  });
  ipcMain.handle(EVIDENCE_IPC_CHANNELS.toggleWindowMaximize, ({ sender }) => {
    const window = BrowserWindow.fromWebContents(sender);
    if (!window) throw Error('WINDOW_UNAVAILABLE');
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
    return window.isMaximized();
  });
  const persistence = createWorkspaceWindows(
    supervisor,
    projectCatalog,
    ownsEditorProject,
  );
  registerProjectIpc({
    projects: persistence,
    isDashboard,
    workspaceParent: process.env.EVIDENCE_WORKSPACE_PARENT,
    projectCatalog,
    preferences,
    closeDashboardFor,
    openEditorWindow,
    ownsProject: ownsEditorProject,
    takeInitialPrompt: takeEditorInitialPrompt,
  });
  persistence.registerQuit();
  const aiConfigIpc = registerAiConfigIpc(aiConfig, persistence.resetModels);
  app.once('will-quit', () => aiConfigIpc.dispose());
  registerSettingsIpc({
    ownsProject: ownsEditorProject,
    preferences,
    settings: persistence.settings,
    publishPreferences(snapshot) {
      for (const window of BrowserWindow.getAllWindows())
        if (!window.isDestroyed())
          window.webContents.send(
            EVIDENCE_IPC_CHANNELS.appPreferencesChanged,
            snapshot,
          );
    },
  });

  const backupDirectory = path.join(userData, 'mcp-backups');
  const authorize = async ({
    action,
    client,
    configPath,
    transport,
    digest,
  }: RegistrationPreview) => {
    const summary = {
      rotate: '刷新本次连接',
      upgrade: '替换旧版启动脚本',
      create: '添加 evidence-desktop',
      restore: '恢复上一个注册项',
    }[action];
    const { response } = await dialog.showMessageBox({
      type: 'question',
      message: client + ' · ' + summary + '？',
      detail: [
        configPath,
        '原文件 SHA256 ' + digest,
        action === 'restore'
          ? '仅还原 evidence-desktop，保留其他服务。'
          : (transport === 'http'
              ? 'Cursor 将直接连接本机 HTTP 服务。'
              : 'Claude Desktop 将通过随包 CLI 执行 mcp --stdio --bridge。') +
            ' 客户端配置会保存本次连接的令牌，允许读取和修改活动项目。',
        '私有备份目录 ' + backupDirectory,
      ].join(String.fromCharCode(10)),
      buttons: ['取消', '确认'],
      defaultId: 0,
      cancelId: 0,
    });
    return response === 1;
  };

  const bridge = await startDesktopMcpBridge({
    ipcMain,
    platform: process.platform,
    backupDirectory,
    executablePath: process.execPath,
    cliEntry,
    legacyEntry: path.join(__dirname, 'headless.js'),
    authorize,
    authorizeInitialRegistration: process.env.EVIDENCE_REGISTER_NEW_MCP_HOME
      ? async (p) =>
          p.action === 'create' &&
          path.dirname(path.dirname(userData)) === realpathSync(tmpdir()) &&
          path.basename(path.dirname(userData)).startsWith('desktop-smoke-') &&
          p.digest === 'absent' &&
          process.env.EVIDENCE_REGISTER_NEW_MCP_HOME ===
            path.dirname(userData) &&
          p.configPath.startsWith(path.dirname(userData) + path.sep)
      : undefined,
    readSession: persistence.mcpRead,
    getActiveContents: () => {
      const [active] = listEditorWindows();

      return active?.webContents ?? null;
    },
    commitOperator: persistence.mcpWrite,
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

  async function register() {
    if (!bridge) return;
    const result = await bridge.register();
    await dialog.showMessageBox({
      message: 'MCP 客户端注册',
      detail: [
        ...result.updated.map((c) => c + ' 已连接'),
        ...result.skipped.map((c) => c + ' 未更改'),
        ...result.failed.map((e) => e.client + ' ' + e.error),
      ].join(String.fromCharCode(10)),
    });
  }
  async function restore() {
    if (!bridge) return;
    for (const { client, status } of await bridge.restore())
      if (status === 'failed')
        await dialog.showMessageBox({
          message: client + ' 无匹配的备份或配置已发生变化，未恢复。',
        });
  }
  if (bridge)
    app.once('will-quit', () => {
      void bridge.dispose().catch(() => console.warn('MCP bridge 关闭失败。'));
    });
  const about: Electron.MenuItemConstructorOptions = {
    id: 'desktop-about',
    label: '关于 Evidence Modeling',
    // Frameless Windows/Linux windows retain native menu accelerators, but no menu bar.
    accelerator: isMac ? undefined : 'F1',
    click: (_item, window) => {
      void showDesktopAbout(cliDirectory, window).catch((error: unknown) => {
        console.warn('[about]', error);
      });
    },
  };
  const aboutMenu: Electron.MenuItemConstructorOptions = isMac
    ? {
        role: 'appMenu',
        submenu: [
          about,
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit' },
        ],
      }
    : { role: 'help', label: '帮助', submenu: [about] };
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [aboutMenu] : []),
      {
        label: '文件',
        submenu: [
          {
            label: '打开首页',
            accelerator: 'CommandOrControl+Shift+H',
            click: openOrFocusDashboardWindow,
          },
          {
            label: '注册或更新 MCP 客户端…',
            enabled: !!bridge,
            click: () => void register(),
          },
          {
            label: '恢复 MCP 注册…',
            enabled: !!bridge,
            click: () => void restore(),
          },
          { type: 'separator' },
          { role: isMac ? 'close' : 'quit' },
        ],
      },
      { role: 'editMenu' },
      viewMenu(persistence.reloadWindow),
      { role: 'windowMenu' },
      ...(!isMac ? [aboutMenu] : []),
    ]),
  );
  const local = await preferences.get().catch((error: unknown) => {
    console.warn('[preferences]', error);
    return undefined;
  });
  startAutoUpdates(local?.autoUpdate);
  if (local?.reopenLastProject) {
    try {
      const latest = (await projectCatalog.listRecent()).find(
        (item) => item.exists !== false,
      );
      if (latest) {
        {
          await openEditorWindow(latest.rootPath);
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
