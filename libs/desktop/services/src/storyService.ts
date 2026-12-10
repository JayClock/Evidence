import { projectModelStories } from '@evidence/model-core';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import {
  openWorkspace,
  readModelDirectory,
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import {
  DomainModelDocumentSchema,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import type {
  StoryLoadInput,
  StorySnapshot,
} from '@evidence/desktop-contracts/story';

async function readSavedModel(rootPath: string) {
  const { document, issues } = await readModelDirectory(
    openWorkspace(rootPath).model,
  );
  if (issues.length)
    throw new Error(issues.map(({ message }) => message).join('\n'));
  return document;
}

export function storyReadinessFor(
  rootPath: string,
  model: DomainModelDocument,
) {
  if (!model.stories.length || !strictValidateDomainModel(model).valid)
    return [];
  const config = resolveWorkspaceConfig(readWorkspaceConfig(rootPath));
  const delivery = buildDelivery(
    model,
    readDeliverySelection(rootPath),
    config.delivery,
    () => false,
  );
  return projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    {
      delivery,
      execution: { auth: config.delivery.auth, acceptance: config.acceptance },
      readinessOnly: true,
    },
  ).storyReadiness;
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
  const storyReadiness = storyReadinessFor(rootPath, model);
  const { flows, selected } = projectModelStories(model, {
    preferredFlowId,
    readiness: storyReadiness,
  });
  return { flows, ...(selected && { selected }) };
}
