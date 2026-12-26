import type {
  ResolvedWorkspaceConfig,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence/delivery-contracts';

/** Transport shape of the fully resolved settings shown by the desktop. */
export type WorkspaceSettingsConfig = ResolvedWorkspaceConfig;

export interface WorkspaceSettingsSnapshot {
  config: WorkspaceSettingsConfig;
  acceptanceLimits: typeof WORKSPACE_ACCEPTANCE_LIMITS;
  revision: string;
}

export type CanvasLens = 'business' | 'engineering';

export interface AppPreferences {
  canvasLens: CanvasLens;
  autoUpdate: boolean;
  theme: 'light';
  defaultProjectsDir: string;
  reopenLastProject: boolean;
  closeDashboardOnOpen: boolean;
}

export interface AppPreferencesSnapshot {
  preferences: AppPreferences;
  homeDirectory: string;
  autoUpdateDisabledByEnvironment: boolean;
}

type SettingsResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface WorkspaceSettingsUpdate {
  rootPath: string;
  expectedRevision: string;
  config: WorkspaceSettingsConfig;
}

export interface EvidenceSettingsApi {
  getWorkspace: (
    rootPath: string,
  ) => Promise<SettingsResult<WorkspaceSettingsSnapshot>>;
  updateWorkspace: (
    input: WorkspaceSettingsUpdate,
  ) => Promise<SettingsResult<WorkspaceSettingsSnapshot>>;
  getAppPreferences: (
    legacyCanvasLens?: CanvasLens,
  ) => Promise<SettingsResult<AppPreferencesSnapshot>>;
  updateAppPreferences: (
    input: Partial<AppPreferences>,
  ) => Promise<SettingsResult<AppPreferencesSnapshot>>;
  onAppPreferencesChanged: (
    listener: (value: AppPreferencesSnapshot) => void,
  ) => () => void;
}
