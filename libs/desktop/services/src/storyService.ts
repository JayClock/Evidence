import { projectModelStories } from '@evidence-poc/evidence-model-core';
import {
  openWorkspace,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';
import {
  DomainModelDocumentSchema,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type {
  StoryLoadInput,
  StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';

async function readSavedModel(rootPath: string) {
  const { document, issues } = await readModelDirectory(
    openWorkspace(rootPath).model,
  );
  if (issues.length)
    throw new Error(issues.map(({ message }) => message).join('\n'));
  return document;
}

export async function loadStorySnapshot(
  { rootPath, document, preferredFlowId }: StoryLoadInput,
  readModel: (
    rootPath: string,
  ) => Promise<DomainModelDocument> = readSavedModel,
): Promise<Omit<StorySnapshot, 'snapshotId'>> {
  const model = DomainModelDocumentSchema.parse(
    document ?? (await readModel(rootPath)),
  );
  const { flows, selected } = projectModelStories(model, { preferredFlowId });
  return { flows, ...(selected && { selected }) };
}
