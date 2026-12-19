import { z } from 'zod';
import { createLocalConfig } from '@evidence/runtime/native';

import { isDraft as isRuntimeDraft } from '@evidence/runtime/native';
import { modelDirectoryExists, workspacePaths } from '@evidence/model-io';
import { type DomainModelDocument } from '@evidence/schema';

import type {
  CreateProjectResult,
  EvidenceProjectSummary,
} from '@evidence/desktop-contracts/projects';
import { createStarterModels } from './starterModels.js';

export const RECENT_PROJECTS_FILE = 'workspace-recents.json';

const MAX_RECENT_PROJECTS = 20;

export interface ProjectStoreOptions {
  /** Absolute path of the JSON file remembering recent projects. */
  recentProjectsFile: string;
  starterModelsDirectory: string;
  draftDirectory?: string;
  now?: () => Date;
}

export interface ProjectStore {
  listTemplates: ReturnType<typeof createStarterModels>['listProjectTemplates'];
  listRecent(): Promise<readonly EvidenceProjectSummary[]>;
  removeRecent(rootPath: string): Promise<void>;
  isDraft(rootPath: string): boolean;
  remember(snapshot: {
    root: string;
    document: DomainModelDocument;
  }): Extract<CreateProjectResult, { success: true }>;
}
const recentProjectsSchema = z.array(
  z.strictObject({
    rootPath: z.string(),
    modelDirectory: z.string(),
    name: z.string(),
    modelId: z.string(),
    entityCount: z.number().int().nonnegative(),
    relationshipCount: z.number().int().nonnegative(),
    ruleCount: z.number().int().nonnegative(),
    lastOpenedAt: z.string(),
    draft: z.literal(true).optional(),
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
  entityCount: document.entities.length,
  relationshipCount: document.relationships.length,
  ruleCount: document.rules.length,
  lastOpenedAt,
});

export const createProjectStore = ({
  recentProjectsFile,
  starterModelsDirectory,
  draftDirectory,
  now = () => new Date(),
}: ProjectStoreOptions): ProjectStore => {
  const { listProjectTemplates } = createStarterModels(starterModelsDirectory);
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

  const isDraft = (root: string) => isRuntimeDraft(root, draftDirectory);
  const summaryOf = (
    root: string,
    document: DomainModelDocument,
  ): EvidenceProjectSummary => ({
    ...summarize(root, document, now().toISOString()),
    ...(isDraft(root) && { draft: true }),
  });
  const created = ({
    root,
    document,
  }: {
    root: string;
    document: DomainModelDocument;
  }): Extract<CreateProjectResult, { success: true }> => {
    const project = summaryOf(root, document);
    remember(project);

    return { success: true, project, document };
  };

  return {
    listTemplates: listProjectTemplates,
    isDraft,
    remember: created,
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
  };
};
