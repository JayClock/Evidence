import type { ImplementationContextView } from '@evidence/acceptance-compiler/implementation';
import type { ImplementationQuery } from '@evidence/delivery-contracts';
import type { EvidenceChainDebugApi } from './chainDebug.js';
import type { EvidenceAiConfigApi } from './aiConfig.js';
import type { EvidenceSettingsApi } from './settings.js';
import type {
  LiveDeliveryResult,
  ArtifactStatus,
  OpenDocumentationInput,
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
  PersistenceResult,
  PersistenceStatus,
  ReloadProjectInput,
  InspectDiskResult,
  StartDraftInput,
  SaveDraftInput,
  SaveDraftResult,
} from './projects.js';

export { getProjectExampleUrl, hasProjectExample } from './projectExamples.js';

/** IPC channels shared by the main process and the preload bridge. */
export const EVIDENCE_IPC_CHANNELS = {
  workspaceSettingsGet: 'evidence:settings:workspace-get',
  workspaceSettingsUpdate: 'evidence:settings:workspace-update',
  appPreferencesGet: 'evidence:settings:app-preferences-get',
  appPreferencesUpdate: 'evidence:settings:app-preferences-update',
  appPreferencesChanged: 'evidence:settings:app-preferences-changed',
  droppedDirectory: 'evidence:native:dropped-directory',
  showOpenDialog: 'evidence:project:show-open-dialog',
  open: 'evidence:project:open',
  inspectDisk: 'evidence:project:inspect-disk',
  create: 'evidence:project:create',
  startDraft: 'evidence:project:start-draft',
  saveDraft: 'evidence:project:save-draft',
  showCreateDialog: 'evidence:project:show-create-dialog',
  templates: 'evidence:project:templates',
  openExample: 'evidence:project:open-example',

  persistenceStatus: 'evidence:project:persistence-status',
  recent: 'evidence:project:recent',
  projectsRemoveRecent: 'evidence:projects:remove-recent',
  projectsRevealInFinder: 'evidence:projects:reveal-in-finder',
  projectsResolveDefaultPath: 'evidence:projects:resolve-default-path',
  openEditorWindow: 'evidence:project:open-editor-window',
  toggleWindowMaximize: 'evidence:window:toggle-maximize',

  artifactStatus: 'evidence:project:artifact-status',
  openDocumentation: 'evidence:project:open-documentation',
} as const;

/** Identifies a read against the workspace currently bound to this window. */
export interface WorkspaceRevisionQuery {
  readonly rootPath: string;
  readonly revision: number;
}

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
    /** Opens a pinned reference example from the dashboard. */
    openExample: (archetypeId: string) => Promise<void>;
    open: (
      rootPath: string,
      reload?: ReloadProjectInput,
    ) => Promise<OpenProjectResult>;
    request: (
      handle: string,
      method: import('@evidence/protocol').Method,
      params?: Record<string, unknown>,
    ) => Promise<unknown>;
    onRuntimeEvent: (listener: (event: unknown) => void) => () => void;
    inspectDisk: (rootPath: string) => Promise<InspectDiskResult>;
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
      input: WorkspaceRevisionQuery,
    ) => Promise<LiveDeliveryResult>;
    deliveryImplementationContext?: (
      input: WorkspaceRevisionQuery & ImplementationQuery,
    ) => Promise<ImplementationContextView>;

    openDocumentation: (
      input: OpenDocumentationInput,
    ) => Promise<PersistenceResult>;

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
    toggleWindowMaximize: () => Promise<boolean>;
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
  PersistenceResult,
  PersistenceStatus,
  ReloadProjectInput,
  InspectDiskResult,
  StartDraftInput,
  SaveDraftInput,
  SaveDraftResult,
};
