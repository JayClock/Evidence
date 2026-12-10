import { z } from 'zod';
import { createLocalConfig } from './localConfig.js';

import { scaffoldWorkspace } from '@evidence/delivery-pipeline';
import {
  commitModelDirectory,
  createWorkspaceRoot,
  modelDirectoryExists,
  ModelSourceChangedError,
  modelDigestOf,
  openWorkspace,
  readModelDirectory,
  workspacePaths,
} from '@evidence/model-io';
import { deriveModelId, type DomainModelDocument } from '@evidence/schema';

import type {
  CreateProjectInput,
  CreateProjectResult,
  EvidenceProjectSummary,
  OpenProjectResult,
  WriteProjectResult,
} from '@evidence/desktop-contracts/projects';
import { createStarterModels } from './starterModels.js';

export const RECENT_PROJECTS_FILE = 'workspace-recents.json';

const MAX_RECENT_PROJECTS = 20;

export interface ProjectStoreOptions {
  /** Absolute path of the JSON file remembering recent projects. */
  recentProjectsFile: string;
  starterModelsDirectory: string;
  now?: () => Date;
}

export interface ProjectStore {
  listTemplates: ReturnType<typeof createStarterModels>['listProjectTemplates'];
  listRecent(): Promise<readonly EvidenceProjectSummary[]>;
  removeRecent(rootPath: string): Promise<void>;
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
  starterModelsDirectory,
  now = () => new Date(),
}: ProjectStoreOptions): ProjectStore => {
  const { createStarterDocument, listProjectTemplates } = createStarterModels(
    starterModelsDirectory,
  );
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
    const { root } = await scaffoldWorkspace(target, document);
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
    listTemplates: listProjectTemplates,
    async listRecent() {
      return readRecent().map((project) => ({
        ...project,
        exists: modelDirectoryExists(project.rootPath),
      }));
    },
    async removeRecent(rootPath) {
      const entries = recentProjectsStore.read();
      const remaining = entries.filter((item) => item.rootPath !== rootPath);
      if (remaining.length !== entries.length)
        recentProjectsStore.save(remaining);
    },

    async create(input) {
      try {
        const document = createStarterDocument(input.templateId ?? 'blank', {
          name: input.name,
          modelId: input.modelId ?? deriveModelId(input.name),
        });

        if (input.createDirectory === true)
          await createWorkspaceRoot(input.targetPath);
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
        const result = await commitModelDirectory(model, document, {
          expectedDigest: sourceDigest,
        });
        return { success: true, ...result };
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
