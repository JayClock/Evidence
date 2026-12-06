import type { DeploymentOverlay } from '@evidence-poc/evidence-api';

/** Transport shape of the fully resolved settings shown by the desktop. */
export interface WorkspaceSettingsConfig {
  version: 1;
  delivery: {
    hypermediaFormat: 'hal' | 'hal-forms';
    bruno: boolean;
    githubWorkflows: boolean;
    deploymentOverlay: boolean;
  };
  acceptance: {
    timeoutMs: number;
    concurrency: number;
    allowDrift: boolean;
    allowPending: boolean;
  };
}

export interface WorkspaceSettingsSnapshot {
  config: WorkspaceSettingsConfig;
  acceptanceLimits: Record<
    'timeoutMs' | 'concurrency',
    { min: number; max: number }
  >;
  deploymentOverlay: DeploymentOverlay | null;
  deploymentOverlayError?: string;
  revision: string;
}

export type CanvasLens = 'business' | 'engineering';

export interface AppPreferences {
  canvasLens: CanvasLens;
  autoUpdate: boolean;
  theme: 'light';
}

export interface AppPreferencesSnapshot {
  preferences: AppPreferences;
  autoUpdateDisabledByEnvironment: boolean;
}

type SettingsResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface WorkspaceSettingsUpdate {
  rootPath: string;
  expectedRevision: string;
  config: WorkspaceSettingsConfig;
  deploymentOverlay?: DeploymentOverlay;
}

export interface DeploymentOverlayUpdate {
  rootPath: string;
  expectedRevision: string;
  deploymentOverlay: DeploymentOverlay;
}

export interface EvidenceSettingsApi {
  getWorkspace: (
    rootPath: string,
  ) => Promise<SettingsResult<WorkspaceSettingsSnapshot>>;
  updateWorkspace: (
    input: WorkspaceSettingsUpdate,
  ) => Promise<SettingsResult<WorkspaceSettingsSnapshot>>;
  updateDeploymentOverlay: (
    input: DeploymentOverlayUpdate,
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
