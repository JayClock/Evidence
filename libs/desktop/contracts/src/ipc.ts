import type { EvidenceChainDebugApi } from './chainDebug.js';
import type { EvidenceAiConfigApi } from './aiConfig.js';
import type { EvidenceSettingsApi } from './settings.js';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
  ArtifactStatus,
} from './delivery.js';
import type { EvidenceAgentApi } from './agentIpc.js';
import type { EvidenceMcpApi } from './mcpIpc.js';
import type { EvidenceStoryApi } from './story.js';
import type {
  CreateProjectDialogResult,
  CreateProjectInput,
  CreateProjectResult,
  OpenProjectDialogResult,
  OpenProjectResult,
  ProjectTemplatesResult,
  RecentProjectsResult,
  LivePersistenceInput,
  PersistenceResult,
  PersistenceStatus,
  StartDraftInput,
  SaveDraftInput,
  SaveDraftResult,
} from './projects.js';

/** IPC channels shared by the main process and the preload bridge. */
export const EVIDENCE_IPC_CHANNELS = {
  workspaceSettingsGet: 'evidence:settings:workspace-get',
  workspaceSettingsUpdate: 'evidence:settings:workspace-update',
  appPreferencesGet: 'evidence:settings:app-preferences-get',
  appPreferencesUpdate: 'evidence:settings:app-preferences-update',
  appPreferencesChanged: 'evidence:settings:app-preferences-changed',
  showOpenDialog: 'evidence:project:show-open-dialog',
  open: 'evidence:project:open',
  create: 'evidence:project:create',
  startDraft: 'evidence:project:start-draft',
  saveDraft: 'evidence:project:save-draft',
  showCreateDialog: 'evidence:project:show-create-dialog',
  templates: 'evidence:project:templates',
  enqueuePersistence: 'evidence:project:enqueue-persistence',
  flushPersistence: 'evidence:project:flush-persistence',
  persistenceStatus: 'evidence:project:persistence-status',
  readPersistenceStatus: 'evidence:project:read-persistence-status',
  recent: 'evidence:project:recent',
  projectsRemoveRecent: 'evidence:projects:remove-recent',
  projectsRevealInFinder: 'evidence:projects:reveal-in-finder',
  projectsResolveDefaultPath: 'evidence:projects:resolve-default-path',
  openEditorWindow: 'evidence:project:open-editor-window',

  deliveryLivePreview: 'evidence:project:delivery-live-preview',
  artifactStatus: 'evidence:project:artifact-status',
  workspaceRuntimeAttach: 'evidence:runtime:attach',
  workspaceRuntimeInvoke: 'evidence:runtime:invoke',
  workspaceRuntimeClose: 'evidence:runtime:close',
  workspaceRuntimeEvent: 'evidence:runtime:event',
  readArtifactStatus: 'evidence:project:read-artifact-status',
} as const;

/** Shared channel names only; agent validation stays out of the sandboxed preload. */
export const EVIDENCE_AGENT_IPC_CHANNELS = {
  prompt: 'evidence:agent:prompt',
  abort: 'evidence:agent:abort',
  getSessionState: 'evidence:agent:session-state',
  warmSession: 'evidence:agent:warm-session',
  setConfigOption: 'evidence:agent:set-config-option',
  sessionStateChanged: 'evidence:agent:session-state-changed',
  events: 'evidence:agent:events',
  patchCommitted: 'evidence:agent:patch-committed',
  commitMcpPatch: 'evidence:agent:commit-mcp-patch',
  canvasContext: 'evidence:agent:canvas-context',
  triggerSensors: 'evidence:sensor:trigger',
  modelChanged: 'evidence:sensor:model-changed',
  latestReport: 'evidence:sensor:latest',
  report: 'evidence:sensor:report',
} as const;

export const CHAIN_DEBUG_IPC_CHANNELS = {
  startSession: 'evidence:chain-debug:start',
  invoke: 'evidence:chain-debug:invoke',
  resetSession: 'chainDebug:resetSession',
  stopSession: 'evidence:chain-debug:stop',
} as const;

/** The only surface the renderer can reach: no `ipcRenderer`, no `fs`. */
export interface EvidenceDesktopApi {
  aiConfig: EvidenceAiConfigApi;
  settings: EvidenceSettingsApi;
  chainDebug: EvidenceChainDebugApi;
  projects: {
    showOpenDialog: () => Promise<OpenProjectDialogResult>;
    /** Picks the workspace root directory for a new project. */
    showCreateDialog: () => Promise<CreateProjectDialogResult>;
    /** Writes a starter model to `targetPath` and remembers the project. */
    create: (input: CreateProjectInput) => Promise<CreateProjectResult>;
    startDraft: (input: StartDraftInput) => Promise<CreateProjectResult>;
    saveDraft: (input: SaveDraftInput) => Promise<SaveDraftResult>;
    /** Starter templates the dashboard offers, with their real counts. */
    listTemplates: () => Promise<ProjectTemplatesResult>;
    open: (
      rootPath: string,
      reload?: 'discard-pending',
    ) => Promise<OpenProjectResult>;
    enqueuePersistence: (
      input: LivePersistenceInput,
    ) => Promise<PersistenceResult>;
    flushPersistence: (persistenceId: string) => Promise<PersistenceResult>;
    readPersistenceStatus: (
      persistenceId: string,
    ) => Promise<PersistenceStatus | null>;
    onPersistenceStatus: (
      listener: (status: PersistenceStatus) => void,
    ) => () => void;
    listRecent: () => Promise<RecentProjectsResult>;
    removeRecent: (rootPath: string) => Promise<PersistenceResult>;
    revealInFinder: (rootPath: string) => Promise<void>;
    resolveDefaultPath: (projectName: string) => Promise<{
      rootPath: string;
      baseDir: string;
    }>;
    /** Optionally hand a new workspace window the source for its first canvas turn. */
    openEditorWindow: (
      rootPath: string,
      initialPrompt?: string,
      startAiDraft?: boolean,
    ) => Promise<void>;
    /** Read-only authoring preview; it never triggers disk sync. */
    deliveryLivePreview: (
      input: LiveDeliveryInput,
    ) => Promise<LiveDeliveryResult>;

    runtime?: {
      attach: (
        rootPath: string,
        readOnly?: boolean,
      ) => Promise<Record<string, unknown>>;
      request: (
        handle: string,
        method: string,
        params?: Record<string, unknown>,
      ) => Promise<unknown>;
      close: (handle: string, discard?: boolean) => Promise<void>;
      onEvent: (listener: (event: unknown) => void) => () => void;
    };
    readArtifactStatus: (
      persistenceId: string,
    ) => Promise<ArtifactStatus | null>;
    onArtifactStatus: (
      listener: (status: ArtifactStatus) => void,
    ) => () => void;
  };
  /** Incremental business walkthrough and isolated What-If sandbox. */
  story: EvidenceStoryApi;
  /** ACP agent, sensors and patch application. */
  agent: EvidenceAgentApi;
  /** MCP bridge status and the renderer side of external tool requests. */
  mcp: EvidenceMcpApi;
  system: {
    platform: NodeJS.Platform;
    /** Resolve an OS-backed DOM File in the sandboxed preload. */
    getPathForFile: (file: File) => string;
  };
}

export type {
  CreateProjectDialogResult,
  CreateProjectInput,
  CreateProjectResult,
  OpenProjectDialogResult,
  OpenProjectResult,
  ProjectTemplatesResult,
  RecentProjectsResult,
  LivePersistenceInput,
  PersistenceResult,
  PersistenceStatus,
  StartDraftInput,
  SaveDraftInput,
  SaveDraftResult,
};
