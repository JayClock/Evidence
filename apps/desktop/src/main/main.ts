import path from 'node:path';
import {
  createStatelessCompleter,
  runBuiltinPiAcpStdio,
} from '@evidence-poc/evidence-agent';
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
} from 'electron';
import { AiConfigService } from './ai/aiConfigService';
import { registerAiConfigIpc } from './ai/aiConfigIpc';
import {
  getEvidenceMcpBridgeEndpoint,
  MCP_ENDPOINT_ENV,
  runEvidenceMcpStdio,
} from '@evidence-poc/evidence-mcp';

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
import { registerIngestionIpc } from './ingestionIpc';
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
} from './windows';

const isMac = process.platform === 'darwin';
const isMcpStdioMode = process.argv.includes('--mcp-stdio');
const isAcpBuiltinMode = process.argv.includes('--acp-builtin');

const startBuiltinAcpCommand = async () => {
  try {
    await runBuiltinPiAcpStdio();
    app.exit(0);
  } catch {
    process.stderr.write('内置 Pi ACP 服务启动失败。\n');
    app.exit(1);
  }
};

/**
 * `--mcp-stdio` runs the MCP server as a headless process.
 *
 * External clients start this binary themselves, so it must not open a window,
 * read the project store or register anything: it only forwards tool calls to the
 * already running app over the local socket.
 */
const startMcpStdioCommand = async (): Promise<void> => {
  const endpoint =
    process.env[MCP_ENDPOINT_ENV] ??
    getEvidenceMcpBridgeEndpoint({
      platform: process.platform,
      userDataPath: app.getPath('userData'),
    });

  try {
    await runEvidenceMcpStdio({ endpoint });
    app.exit(0);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : 'MCP stdio server failed.'}\n`,
    );
    app.exit(1);
  }
};

const startApplication = async (): Promise<void> => {
  const projectStore = createProjectStore({
    recentProjectsFile: path.join(
      app.getPath('userData'),
      RECENT_PROJECTS_FILE,
    ),
  });

  const userData = app.getPath('userData');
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
  });
  const getModelOptions = () => aiConfig.getModelOptions();
  const statelessCompleter = createStatelessCompleter({ getModelOptions });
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
  registerIngestionIpc({
    projectStore,
    completer: statelessCompleter,
    openEditorWindow,
  });
  const storyIpc = registerStoryIpc({
    completer: statelessCompleter,
    ownsProject: ownsEditorProject,
  });
  const aiConfigIpc = registerAiConfigIpc(aiConfig, async () => {
    // This also resets the stateless completer used by ingestion.
    storyIpc.resetModels();
    await agentIpc.resetModels();
  });
  app.once('will-quit', () => aiConfigIpc.dispose());
  app.once('will-quit', () => storyIpc.dispose());
  registerDeliveryIpc();
  app.once('will-quit', () => agentIpc.dispose());

  const registration = await synchronizeEvidenceMcpRegistration({
    endpoint,
    executablePath: process.execPath,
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
        : agentIpc.requestSessionPatch(
            contents,
            patch,
            context.sessionToken,
            context.tool,
          ),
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
};

if (isAcpBuiltinMode) {
  void app.whenReady().then(startBuiltinAcpCommand);
} else if (isMcpStdioMode) {
  void app.whenReady().then(startMcpStdioCommand);
} else {
  if (isMac) {
    nativeTheme.themeSource = 'light';
  }

  void app.whenReady().then(startApplication);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createDashboardWindow();
    }
  });

  app.on('window-all-closed', () => {
    if (!isMac) {
      app.quit();
    }
  });
}
