import { z } from 'zod';
import { createLocalConfig } from './localConfig';

import { serializeDomainModel } from '@evidence-poc/evidence-model-core';
import { renderGithubWorkflows } from '@evidence-poc/evidence-acceptance';
import {
  checkManagedFiles,
  initializeWorkspace,
  ModelSourceChangedError,
  modelDigestOf,
  openWorkspace,
  readModelDirectory,
  writeModelDirectory,
  workspacePaths,
  writeManagedFiles,
} from '@evidence-poc/evidence-model-io';
import {
  deriveModelId,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

import type {
  CreateProjectInput,
  CreateProjectResult,
  EvidenceProjectSummary,
  OpenProjectResult,
  WriteProjectResult,
} from '@evidence-poc/desktop-contracts/projects';
import { createStarterDocument } from './starterModels';

export const RECENT_PROJECTS_FILE = 'workspace-recents.json';

const MAX_RECENT_PROJECTS = 20;

export interface ProjectStoreOptions {
  /** Absolute path of the JSON file remembering recent projects. */
  recentProjectsFile: string;
  now?: () => Date;
}

export interface ProjectStore {
  listRecent(): Promise<readonly EvidenceProjectSummary[]>;
  open(rootPath: string): Promise<OpenProjectResult>;
  /** Writes a starter model to a new workspace. */
  create(input: CreateProjectInput): Promise<CreateProjectResult>;
  write(
    rootPath: string,
    document: DomainModelDocument,
    sourceDigest?: string,
  ): Promise<WriteProjectResult>;
  /** Latest mtime of the model source tree, used to detect external writes. */
  fingerprint(rootPath: string): Promise<string | null>;
}

const toMessage = (error: unknown): string =>
  error instanceof Error ? error.message : '未知错误。';

const recentProjectsSchema = z.array(
  z.strictObject({
    rootPath: z.string(),
    modelDirectory: z.string(),
    name: z.string(),
    modelId: z.string(),
    modelVersion: z.string(),
    entityCount: z.number().int().nonnegative(),
    relationshipCount: z.number().int().nonnegative(),
    ruleCount: z.number().int().nonnegative(),
    lastOpenedAt: z.string(),
  }),
);

const summarize = (
  rootPath: string,
  document: DomainModelDocument,
  lastOpenedAt: string,
): EvidenceProjectSummary => ({
  rootPath,
  modelDirectory: workspacePaths(rootPath).model,
  name: document.manifest.name,
  modelId: document.manifest.id,
  modelVersion: document.manifest.version,
  entityCount: document.entities.length,
  relationshipCount: document.relationships.length,
  ruleCount: document.rules.length,
  lastOpenedAt,
});

/**
 * File-backed project store for the desktop shell.
 *
 * The store never keeps a model in memory: `open` parses the current source
 * tree, `save` writes the document the renderer holds, so an external agent can
 * keep editing the same files without fighting a hidden cache.
 */
export const createProjectStore = ({
  recentProjectsFile,
  now = () => new Date(),
}: ProjectStoreOptions): ProjectStore => {
  const recentProjectsStore = createLocalConfig(
    recentProjectsFile,
    recentProjectsSchema,
    [],
    undefined,
    true,
  );
  const readRecent = () => {
    try {
      return recentProjectsStore.read();
    } catch {
      return [];
    }
  };
  const remember = (project: EvidenceProjectSummary) => {
    const previous = readRecent();
    const next = [
      project,
      ...previous.filter((item) => item.rootPath !== project.rootPath),
    ].slice(0, MAX_RECENT_PROJECTS);

    recentProjectsStore.save(next);
  };

  const writeProject = async (
    target: string,
    document: DomainModelDocument,
  ): Promise<CreateProjectResult> => {
    const workflows = renderGithubWorkflows();
    checkManagedFiles(target, workflows, { forWrite: true });
    const { root } = await initializeWorkspace(target, document);
    await writeManagedFiles(root, workflows);
    const project = summarize(root, document, now().toISOString());
    remember(project);

    return { success: true, project, document };
  };

  const fingerprint = async (rootPath: string): Promise<string | null> => {
    try {
      const parsed = await readModelDirectory(openWorkspace(rootPath).model);
      return parsed.files.length ? modelDigestOf(parsed.files) : null;
    } catch {
      return null;
    }
  };

  return {
    async listRecent() {
      return readRecent();
    },

    async create(input) {
      try {
        const document = createStarterDocument(input.templateId ?? 'blank', {
          name: input.name,
          modelId: input.modelId ?? deriveModelId(input.name),
        });

        return await writeProject(input.targetPath, document);
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },

    async open(rootPath) {
      try {
        const { root, model } = openWorkspace(rootPath);
        const parsed = await readModelDirectory(model);

        if (parsed.issues.length > 0) {
          return {
            success: false,
            error: parsed.issues
              .map((issue) => `${issue.path}: ${issue.message}`)
              .join('\n'),
          };
        }

        const project = summarize(root, parsed.document, now().toISOString());

        remember(project);

        return {
          success: true,
          project,
          document: parsed.document,
          issues: parsed.issues,
          sourceDigest: modelDigestOf(parsed.files),
        };
      } catch (error) {
        return { success: false, error: toMessage(error) };
      }
    },

    async write(rootPath, document, sourceDigest) {
      try {
        const { model } = openWorkspace(rootPath);
        const current = await readModelDirectory(model);
        if (
          current.issues.length > 0 ||
          (sourceDigest !== undefined &&
            sourceDigest !== modelDigestOf(current.files))
        )
          return {
            success: false,
            conflict: true,
            error:
              'WORKSPACE_CHANGED: 磁盘上的模型已变更，请先从磁盘重新加载。',
          };
        const result = await writeModelDirectory(model, document, {
          expectedFiles: current.files,
        });
        const sourceDigestAfterWrite = modelDigestOf(
          serializeDomainModel(document),
        );
        if ((await fingerprint(rootPath)) !== sourceDigestAfterWrite)
          return {
            success: false,
            conflict: true,
            error:
              'WORKSPACE_CHANGED: 写入期间磁盘上的模型已变更，请检查文件后重新加载。',
          };

        return {
          success: true,
          written: result.written,
          unchanged: result.unchanged,
          removed: result.removed,
          sourceDigest: sourceDigestAfterWrite,
        };
      } catch (error) {
        return {
          success: false,
          error: toMessage(error),
          ...(error instanceof ModelSourceChangedError
            ? { conflict: true }
            : {}),
        };
      }
    },

    fingerprint,
  };
};
