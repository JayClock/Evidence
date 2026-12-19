import { projectModelStories } from '@evidence/model-core';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import {
  DomainModelDocumentSchema,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import type {
  FlowScenarioTrace,
  BusinessStoryProjection,
} from '@evidence/model-core';
import { readWorkspaceSnapshot } from './workspaces.js';
interface StoryLoadInput {
  rootPath: string;
  document?: DomainModelDocument;
  preferredFlowId?: string;
}
interface StorySnapshot {
  flows: readonly FlowScenarioTrace[];
  selected?: { flow: FlowScenarioTrace; projection: BusinessStoryProjection };
}
async function readSavedModel(rootPath: string) {
  return (await readWorkspaceSnapshot(rootPath)).document;
}

export function storyReadinessFor(
  rootPath: string,
  model: DomainModelDocument,
) {
  if (!model.stories.length || !strictValidateDomainModel(model).valid)
    return [];
  const config = resolveWorkspaceConfig(readWorkspaceConfig(rootPath));
  const delivery = buildDelivery(model, config.delivery, () => false);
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
): Promise<StorySnapshot> {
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
