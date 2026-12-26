import { workspaceBridge, runtimeChannels } from '../workspaceBridge';
import { agentClient } from './agent';
import { EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI } from '@evidence/desktop-contracts/aiConfig';
import {
  EVIDENCE_IPC_CHANNELS as WORKSPACE,
  type EvidenceDesktopApi,
} from '@evidence/desktop-contracts/ipc';
import { workspaceQueries } from './queries';
import { EVIDENCE_MCP_IPC_CHANNELS as MCP } from '@evidence/desktop-contracts/mcpIpc';
import { contextBridge, ipcRenderer, webUtils } from 'electron';

const query =
  <Result>(channel: string): (() => Promise<Result>) =>
  () =>
    ipcRenderer.invoke(channel);

const request =
  <Input, Result>(channel: string): ((input: Input) => Promise<Result>) =>
  (input) =>
    ipcRenderer.invoke(channel, input);

function subscribe<Payload>(channel: string) {
  return (listener: (payload: Payload) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: Payload) =>
      listener(payload);
    ipcRenderer.on(channel, handler);
    return () => {
      ipcRenderer.removeListener(channel, handler);
    };
  };
}

const bridge = workspaceBridge(
  (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  subscribe(runtimeChannels.event),
);
async function status<T extends { persistenceId: string }>(
  handle: string,
  key: 'artifacts' | 'persistence',
): Promise<T | null> {
  const { sessionId, data } = (await bridge.request(
    handle,
    'workspace.status',
  )) as {
    sessionId: string;
    data: { seq: number } & Partial<Record<'persistence' | 'artifacts', T>>;
  };
  if (sessionId !== handle) throw Error('INVALID_WORKSPACE_HANDLE');
  const current = data[key];
  return current
    ? {
        ...current,
        persistenceId: handle,
        ...(key === 'persistence' && { seq: data.seq }),
      }
    : null;
}
const agent = agentClient(bridge);
const queries = workspaceQueries(agent, bridge);
let opening = 0;
const api: EvidenceDesktopApi = {
  chainDebug: queries.chainDebug,
  aiConfig: {
    getStatus: query(AI.getStatus),
    reload: query(AI.reload),
    saveProviderKey: request(AI.saveProviderKey),
    loginSubscription: request(AI.loginSubscription),
    cancelSubscriptionLogin: query(AI.cancelSubscriptionLogin),
    submitSubscriptionCode: request(AI.submitSubscriptionCode),
    logoutSubscription: request(AI.logoutSubscription),
    onSubscriptionLogin: subscribe(AI.subscriptionProgress),
    saveCustomEndpoint: request(AI.saveCustomEndpoint),
    deleteCustomEndpoint: request(AI.deleteCustomEndpoint),
    selectModel: request(AI.selectModel),
    testConnection: request(AI.testConnection),
    onChanged: subscribe(AI.changed),
  },
  settings: {
    getWorkspace: request(WORKSPACE.workspaceSettingsGet),
    updateWorkspace: request(WORKSPACE.workspaceSettingsUpdate),
    getAppPreferences: request(WORKSPACE.appPreferencesGet),
    updateAppPreferences: request(WORKSPACE.appPreferencesUpdate),
    onAppPreferencesChanged: subscribe(WORKSPACE.appPreferencesChanged),
  },
  projects: {
    showOpenDialog: query(WORKSPACE.showOpenDialog),
    showCreateDialog: query(WORKSPACE.showCreateDialog),
    create: request(WORKSPACE.create),
    startDraft: request(WORKSPACE.startDraft),
    saveDraft: request(WORKSPACE.saveDraft),
    listTemplates: query(WORKSPACE.templates),
    openExample: request(WORKSPACE.openExample),
    async open(rootPath, reload) {
      const ticket = ++opening;
      const result = await ipcRenderer.invoke(WORKSPACE.open, rootPath, reload);
      if (ticket !== opening) throw Error('SESSION_CLOSED');
      if (result.success && result.persistenceId) {
        const { snapshot, persistenceId } = result;
        if (
          result.project.rootPath !== rootPath ||
          snapshot?.sessionId !== persistenceId ||
          (reload &&
            (reload.sourceDigest !== snapshot.sourceDigest ||
              reload.persistenceId === persistenceId))
        )
          throw Error('INVALID_SNAPSHOT');
        agent.bind(rootPath, persistenceId, snapshot.revision);
      }
      return result;
    },
    request: bridge.request,
    onRuntimeEvent: bridge.subscribe,
    inspectDisk: request(WORKSPACE.inspectDisk),
    readPersistenceStatus: (handle) => status(handle, 'persistence'),
    onPersistenceStatus: subscribe(WORKSPACE.persistenceStatus),
    listRecent: query(WORKSPACE.recent),
    removeRecent: request(WORKSPACE.projectsRemoveRecent),
    revealInFinder: request(WORKSPACE.projectsRevealInFinder),
    resolveDefaultPath: request(WORKSPACE.projectsResolveDefaultPath),
    openEditorWindow: (rootPath, initialPrompt, startAiDraft) =>
      ipcRenderer.invoke(
        WORKSPACE.openEditorWindow,
        rootPath,
        initialPrompt,
        startAiDraft,
      ),
    deliveryLivePreview: queries.preview,
    deliveryImplementationContext: queries.implementationContext,
    openDocumentation: request(WORKSPACE.openDocumentation),
    readArtifactStatus: (handle) => status(handle, 'artifacts'),
    onArtifactStatus: subscribe(WORKSPACE.artifactStatus),
  },
  story: queries.story,
  agent: agent.api,
  mcp: {
    getStatus: query(MCP.status),
    onStatus: subscribe(MCP.status),
    onRequest: subscribe(MCP.request),
    respond: (response) => {
      ipcRenderer.send(MCP.response, response);
    },
    onCaptureMode: subscribe(MCP.captureMode),
  },
  system: {
    platform: process.platform,
    toggleWindowMaximize: query<boolean>(WORKSPACE.toggleWindowMaximize),
    getPathForFile(file) {
      const root = webUtils.getPathForFile(file);
      if (root) ipcRenderer.send(WORKSPACE.droppedDirectory, root);
      return root;
    },
  },
};

contextBridge.exposeInMainWorld('evidenceAPI', api);
