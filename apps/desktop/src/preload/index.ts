import { EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI } from '@evidence/desktop-contracts/aiConfig';
import { contextBridge, ipcRenderer, webUtils } from 'electron';

import type {
  AgentPromptInput,
  AgentPromptResult,
  AgentEventPayload,
  AgentSessionState,
  PatchCommittedPayload,
  CanvasContextRegistration,
  SensorReportPayload,
  SensorTriggerInput,
} from '@evidence/desktop-contracts/agentIpc';
import {
  CHAIN_DEBUG_IPC_CHANNELS,
  EVIDENCE_AGENT_IPC_CHANNELS,
  EVIDENCE_IPC_CHANNELS,
  type EvidenceDesktopApi,
} from '@evidence/desktop-contracts/ipc';
import { STORY_IPC_CHANNELS } from '@evidence/desktop-contracts/story';
import {
  EVIDENCE_MCP_IPC_CHANNELS,
  type McpRendererRequest,
  type McpRendererResponse,
  type McpStatus,
} from '@evidence/desktop-contracts/mcpIpc';

/**
 * Minimal, typed bridge: the renderer never sees `ipcRenderer`, `fs` or any
 * Node module, only the project calls and the agent surface.
 */
const api: EvidenceDesktopApi = {
  chainDebug: {
    startSession: (input) =>
      ipcRenderer.invoke(CHAIN_DEBUG_IPC_CHANNELS.startSession, input),
    invoke: (input) =>
      ipcRenderer.invoke(CHAIN_DEBUG_IPC_CHANNELS.invoke, input),
    resetSession: (id) =>
      ipcRenderer.invoke(CHAIN_DEBUG_IPC_CHANNELS.resetSession, id),
    stopSession: (id) =>
      ipcRenderer.invoke(CHAIN_DEBUG_IPC_CHANNELS.stopSession, id),
  },
  aiConfig: {
    getStatus: () => ipcRenderer.invoke(AI.getStatus),
    reload: () => ipcRenderer.invoke(AI.reload),
    saveProviderKey: (request) =>
      ipcRenderer.invoke(AI.saveProviderKey, request),
    saveCustomEndpoint: (request) =>
      ipcRenderer.invoke(AI.saveCustomEndpoint, request),
    deleteCustomEndpoint: (providerId) =>
      ipcRenderer.invoke(AI.deleteCustomEndpoint, providerId),
    selectAgent: (request) => ipcRenderer.invoke(AI.selectAgent, request),
    testAgentHandshake: (request) =>
      ipcRenderer.invoke(AI.testAgentHandshake, request),
    selectModel: (request) => ipcRenderer.invoke(AI.selectModel, request),
    testConnection: (request) => ipcRenderer.invoke(AI.testConnection, request),
    refreshRegistry: () => ipcRenderer.invoke(AI.refreshRegistry),
    installAgent: (id) => ipcRenderer.invoke(AI.installAgent, id),
    uninstallAgent: (id) => ipcRenderer.invoke(AI.uninstallAgent, id),
    openAgentRepository: (id) => ipcRenderer.invoke(AI.openAgentRepository, id),
    onInstallProgress: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        progress: Parameters<typeof listener>[0],
      ) => listener(progress);
      ipcRenderer.on(AI.installProgress, handler);
      return () => ipcRenderer.removeListener(AI.installProgress, handler);
    },
    onChanged: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        status: Parameters<typeof listener>[0],
      ) => listener(status);
      ipcRenderer.on(AI.changed, handler);
      return () => {
        ipcRenderer.removeListener(AI.changed, handler);
      };
    },
  },
  settings: {
    getWorkspace: (rootPath) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.workspaceSettingsGet, rootPath),
    updateWorkspace: (input) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.workspaceSettingsUpdate, input),
    getAppPreferences: (legacyLens) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.appPreferencesGet, legacyLens),
    updateAppPreferences: (input) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.appPreferencesUpdate, input),
    onAppPreferencesChanged: (listener) => {
      const channel = EVIDENCE_IPC_CHANNELS.appPreferencesChanged;
      const handler = (
        _event: Electron.IpcRendererEvent,
        value: Parameters<typeof listener>[0],
      ) => listener(value);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
  },
  projects: {
    showOpenDialog: () =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.showOpenDialog),
    showCreateDialog: () =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.showCreateDialog),
    create: (input) => ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.create, input),
    listTemplates: () => ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.templates),
    open: (rootPath, reload) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.open, rootPath, reload),
    enqueuePersistence: (input) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.enqueuePersistence, input),
    flushPersistence: (id) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.flushPersistence, id),
    readPersistenceStatus: (id) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.readPersistenceStatus, id),
    onPersistenceStatus: (listener) => {
      const channel = EVIDENCE_IPC_CHANNELS.persistenceStatus;
      const handler = (
        _event: Electron.IpcRendererEvent,
        status: Parameters<typeof listener>[0],
      ) => listener(status);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    listRecent: () => ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.recent),
    removeRecent: (rootPath) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.projectsRemoveRecent, rootPath),
    revealInFinder: (rootPath) =>
      ipcRenderer.invoke(
        EVIDENCE_IPC_CHANNELS.projectsRevealInFinder,
        rootPath,
      ),
    resolveDefaultPath: (name) =>
      ipcRenderer.invoke(
        EVIDENCE_IPC_CHANNELS.projectsResolveDefaultPath,
        name,
      ),
    openEditorWindow: (rootPath, initialPrompt, startAiDraft) =>
      ipcRenderer.invoke(
        EVIDENCE_IPC_CHANNELS.openEditorWindow,
        rootPath,
        initialPrompt,
        startAiDraft,
      ),
    deliveryLivePreview: (input) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.deliveryLivePreview, input),
    updateDeliverySelection: (input) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.updateDeliverySelection, input),
    readArtifactStatus: (id) =>
      ipcRenderer.invoke(EVIDENCE_IPC_CHANNELS.readArtifactStatus, id),
    onArtifactStatus: (listener) => {
      const channel = EVIDENCE_IPC_CHANNELS.artifactStatus;
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: Parameters<typeof listener>[0],
      ) => listener(payload);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
  },
  story: {
    load: (input) => ipcRenderer.invoke(STORY_IPC_CHANNELS.LOAD, input),
  },
  agent: {
    getSessionState: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.getSessionState, input),
    warmSession: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.warmSession, input),
    setConfigOption: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.setConfigOption, input),
    onSessionStateChanged: (listener) => {
      const channel = EVIDENCE_AGENT_IPC_CHANNELS.sessionStateChanged;
      const handler = (
        _event: Electron.IpcRendererEvent,
        state: AgentSessionState,
      ) => listener(state);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    prompt: (input: AgentPromptInput): Promise<AgentPromptResult> =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.prompt, input),
    commitMcpPatch: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.commitMcpPatch, input),
    abort: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.abort, input),
    triggerSensors: (input: SensorTriggerInput) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.triggerSensors, input),
    notifyModelChanged: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.modelChanged, input),
    latestReport: (input) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.latestReport, input),
    publishCanvasContext: (input: CanvasContextRegistration) =>
      ipcRenderer.invoke(EVIDENCE_AGENT_IPC_CHANNELS.canvasContext, input),
    onEvent: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: AgentEventPayload,
      ) => listener(payload);

      ipcRenderer.on(EVIDENCE_AGENT_IPC_CHANNELS.events, handler);

      return () => {
        ipcRenderer.removeListener(EVIDENCE_AGENT_IPC_CHANNELS.events, handler);
      };
    },
    onReport: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: SensorReportPayload,
      ) => listener(payload);

      ipcRenderer.on(EVIDENCE_AGENT_IPC_CHANNELS.report, handler);

      return () => {
        ipcRenderer.removeListener(EVIDENCE_AGENT_IPC_CHANNELS.report, handler);
      };
    },
    onPatchCommitted: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: PatchCommittedPayload,
      ) => listener(payload);
      const channel = EVIDENCE_AGENT_IPC_CHANNELS.patchCommitted;
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
  },
  mcp: {
    getStatus: () => ipcRenderer.invoke(EVIDENCE_MCP_IPC_CHANNELS.status),
    onStatus: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, status: McpStatus) =>
        listener(status);

      ipcRenderer.on(EVIDENCE_MCP_IPC_CHANNELS.status, handler);

      return () => {
        ipcRenderer.removeListener(EVIDENCE_MCP_IPC_CHANNELS.status, handler);
      };
    },
    onRequest: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        request: McpRendererRequest,
      ) => listener(request);

      ipcRenderer.on(EVIDENCE_MCP_IPC_CHANNELS.request, handler);

      return () => {
        ipcRenderer.removeListener(EVIDENCE_MCP_IPC_CHANNELS.request, handler);
      };
    },
    respond: (response: McpRendererResponse) => {
      ipcRenderer.send(EVIDENCE_MCP_IPC_CHANNELS.response, response);
    },
    onCaptureMode: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, active: boolean) =>
        listener(active);

      ipcRenderer.on(EVIDENCE_MCP_IPC_CHANNELS.captureMode, handler);

      return () => {
        ipcRenderer.removeListener(
          EVIDENCE_MCP_IPC_CHANNELS.captureMode,
          handler,
        );
      };
    },
  },
  system: {
    platform: process.platform,
    getPathForFile: (file) => webUtils.getPathForFile(file),
  },
};

contextBridge.exposeInMainWorld('evidenceAPI', api);
