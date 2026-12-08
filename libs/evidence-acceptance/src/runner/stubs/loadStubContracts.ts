import {
  assertOpenApiContract,
  buildDelivery,
  bundleOpenApiContract,
  canonicalJson,
  loadModel,
  readPublishedContract,
  splitOpenApiContract,
  type EvidenceApiSnapshot,
  type DeliveryContract,
  type HypermediaFormat,
} from '@evidence/api';
import { assertLocalReferences } from '../localOpenApi.js';
import type { DomainModelDocument } from '@evidence/schema';
import {
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';

export interface StubContract
  extends Pick<
    EvidenceApiSnapshot,
    'routes' | 'hypermediaFormat' | 'hypermedia' | 'affordances'
  > {
  model: DomainModelDocument;
  document: DeliveryContract;
  contextIds: readonly string[];
}

export async function loadStubContracts(
  workspaceRoot: string,
  contextIds: readonly string[],
  modelId: string,
  expectedFormat: HypermediaFormat,
): Promise<StubContract | undefined> {
  if (!contextIds.length) return undefined;
  try {
    const { index } = await loadModel(workspacePaths(workspaceRoot).model);
    const document = readPublishedContract(workspaceRoot);
    if (!document || !index || index.document.manifest.id !== modelId)
      throw new Error('Missing contract or mismatched model');
    const model = index.document;
    const projection = buildDelivery(
      model,
      expectedFormat,
      readDeliverySelection(workspaceRoot),
      resolveWorkspaceConfig(readWorkspaceConfig(workspaceRoot)).delivery,
    );
    const expected = bundleOpenApiContract(
      splitOpenApiContract(projection.openapi).files,
    );
    if (canonicalJson(document) !== canonicalJson(expected))
      throw new Error(
        'Published contract does not match the selected operations',
      );
    assertLocalReferences(document);
    await assertOpenApiContract(document);
    const { routes, hypermedia, affordances, hypermediaFormat } = projection;
    for (const id of contextIds)
      if (!routes.some(({ contextRef }) => contextRef === id))
        throw new Error('Unknown stub context: ' + id);
    return {
      model,
      document: document as unknown as DeliveryContract,
      routes,
      hypermedia,
      affordances,
      hypermediaFormat,
      contextIds,
    };
  } catch (cause) {
    throw new Error(
      'Cannot load the stub contract. Run evidence export --openapi or supply --stub-map.',
      { cause },
    );
  }
}
