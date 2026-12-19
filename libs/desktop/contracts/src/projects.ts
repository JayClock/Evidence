import type { DomainModelDocument } from '@evidence/schema';
import type { DeliveryTopologySummary } from '@evidence/api';

/** A directory that owns a canonical .evidence workspace. */
export interface EvidenceProjectSummary {
  rootPath: string;
  modelDirectory: string;
  name: string;
  modelId: string;
  entityCount: number;
  relationshipCount: number;
  ruleCount: number;
  lastOpenedAt: string;
  /** Fresh availability check, populated when reading recent projects. */
  exists?: boolean;
  draft?: true;
}

/** Parse or FM check finding surfaced next to the dashboard entry. */
export interface ProjectSourceIssue {
  path: string;
  message: string;
  code?: string;
}

export interface ProjectSourceHandoff {
  /** Transient source passed only to the newly opened editor window. */
  initialPrompt: string;
  /** False keeps the source in the composer without submitting it. */
  startAiDraft?: boolean;
}

export type OpenProjectResult =
  | ({
      success: true;
      project: EvidenceProjectSummary;
      document: DomainModelDocument;
      issues: readonly ProjectSourceIssue[];
      sourceDigest?: string;
      snapshot?: import('@evidence/model-session').EditorSnapshot;
      persistenceId?: string;
    } & Partial<ProjectSourceHandoff>)
  | { success: false; error: string };

export interface LivePersistenceInput {
  persistenceId: string;
  revision: number;
  document: DomainModelDocument;
}

export type PersistenceResult =
  | { success: true }
  | { success: false; error: string };

export type PersistenceState =
  | { kind: 'queued' | 'writing' | 'persisted' }
  | { kind: 'conflict' | 'failed'; error: string };

export type PersistenceStatus = PersistenceState & {
  persistenceId: string;
  revision: number;
};

export type WriteProjectResult =
  | {
      success: true;
      written: readonly string[];
      unchanged: readonly string[];
      removed: readonly string[];
      sourceDigest: string;
      savedDocument?: DomainModelDocument;
    }
  | { success: false; error: string; conflict?: true };

export type RecentProjectsResult =
  | { success: true; projects: readonly EvidenceProjectSummary[] }
  | { success: false; error: string };

export type OpenProjectDialogResult =
  | { success: true; rootPath: string }
  | { success: false; canceled: true }
  | { success: false; canceled?: false; error: string };

/** What the delivery hub shows before anything is written. */
export type DeliveryPreview = DeliveryTopologySummary;

/**
 * Starter models a new project can be seeded with.
 *
 * Every id but `blank` ships a complete, statically valid `.evidence/model` tree so
 * a first-time reader sees Contracts, Fulfillment pairs and Evidence instead of
 * an empty canvas.
 */
export type ProjectTemplateId =
  | 'blank'
  | 'procurement'
  | 'subscription'
  | 'service_blueprint';

/** What the dashboard shows on a template card. */
export interface ProjectTemplateMeta {
  id: ProjectTemplateId;
  name: string;
  description: string;
  entityCount: number;
  relationshipCount: number;
  ruleCount: number;
}

export interface CreateProjectInput {
  /** Absolute path of the selected workspace directory. */
  targetPath: string;
  /** Exclusively create the suggested directory before initializing it. */
  createDirectory?: true;
  name: string;
  modelId?: string;
  templateId?: ProjectTemplateId;
}

export type CreateProjectResult =
  | {
      success: true;
      project: EvidenceProjectSummary;
      document: DomainModelDocument;
    }
  | { success: false; error: string };

export type CreateProjectDialogResult =
  | { success: true; targetPath: string }
  | { success: false; canceled: true }
  | { success: false; canceled?: false; error: string };

export type ProjectTemplatesResult =
  | { success: true; templates: readonly ProjectTemplateMeta[] }
  | { success: false; error: string };

export interface StartDraftInput extends ProjectSourceHandoff {
  name: string;
}

export interface SaveDraftInput {
  rootPath: string;
  persistenceId: string;
}

export type SaveDraftResult =
  | { success: true; rootPath: string; openError?: string }
  | { success: false; canceled: true; error?: never }
  | { success: false; canceled?: false; error: string };
