import { EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI } from '@evidence/desktop-contracts/aiConfig';
import {
  CHAIN_DEBUG_IPC_CHANNELS as DEBUG,
  EVIDENCE_AGENT_IPC_CHANNELS as AGENT,
  EVIDENCE_IPC_CHANNELS as WORKSPACE,
  type EvidenceDesktopApi,
} from '@evidence/desktop-contracts/ipc';
import { STORY_IPC_CHANNELS as STORY } from '@evidence/desktop-contracts/story';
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

const api: EvidenceDesktopApi = {
  chainDebug: {
    startSession: request(DEBUG.startSession),
    invoke: request(DEBUG.invoke),
    resetSession: request(DEBUG.resetSession),
    stopSession: request(DEBUG.stopSession),
  },
  aiConfig: {
    getStatus: query(AI.getStatus),
    reload: query(AI.reload),
    saveProviderKey: request(AI.saveProviderKey),
    saveCustomEndpoint: request(AI.saveCustomEndpoint),
    deleteCustomEndpoint: request(AI.deleteCustomEndpoint),
    selectAgent: request(AI.selectAgent),
    testAgentHandshake: request(AI.testAgentHandshake),
    selectModel: request(AI.selectModel),
    testConnection: request(AI.testConnection),
    refreshRegistry: query(AI.refreshRegistry),
    installAgent: request(AI.installAgent),
    uninstallAgent: request(AI.uninstallAgent),
    openAgentRepository: request(AI.openAgentRepository),
    onInstallProgress: subscribe(AI.installProgress),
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
    open: (rootPath, reload) =>
      ipcRenderer.invoke(WORKSPACE.open, rootPath, reload),
    enqueuePersistence: request(WORKSPACE.enqueuePersistence),
    flushPersistence: request(WORKSPACE.flushPersistence),
    readPersistenceStatus: request(WORKSPACE.readPersistenceStatus),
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
    deliveryLivePreview: request(WORKSPACE.deliveryLivePreview),
    runtime: {
      attach: (rootPath, readOnly) =>
        ipcRenderer.invoke(
          WORKSPACE.workspaceRuntimeAttach,
          rootPath,
          readOnly,
        ),
      request: (handle, method, params = {}) =>
        ipcRenderer.invoke(
          WORKSPACE.workspaceRuntimeInvoke,
          handle,
          method,
          params,
        ),
      close: (handle, discard = false) =>
        ipcRenderer.invoke(WORKSPACE.workspaceRuntimeClose, handle, discard),
      onEvent: subscribe(WORKSPACE.workspaceRuntimeEvent),
    },
    readArtifactStatus: request(WORKSPACE.readArtifactStatus),
    onArtifactStatus: subscribe(WORKSPACE.artifactStatus),
  },
  story: {
    load: request(STORY.LOAD),
  },
  agent: {
    getSessionState: request(AGENT.getSessionState),
    warmSession: request(AGENT.warmSession),
    setConfigOption: request(AGENT.setConfigOption),
    onSessionStateChanged: subscribe(AGENT.sessionStateChanged),
    prompt: request(AGENT.prompt),
    commitMcpPatch: request(AGENT.commitMcpPatch),
    abort: request(AGENT.abort),
    triggerSensors: request(AGENT.triggerSensors),
    notifyModelChanged: request(AGENT.modelChanged),
    latestReport: request(AGENT.latestReport),
    publishCanvasContext: request(AGENT.canvasContext),
    onEvent: subscribe(AGENT.events),
    onReport: subscribe(AGENT.report),
    onPatchCommitted: subscribe(AGENT.patchCommitted),
  },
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
    getPathForFile: (file) => webUtils.getPathForFile(file),
  },
};

contextBridge.exposeInMainWorld('evidenceAPI', api);
