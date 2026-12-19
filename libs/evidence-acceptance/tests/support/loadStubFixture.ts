import { buildDelivery, loadModel, readPublishedContract } from '@evidence/api';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';
import type { StubContract } from '../../src/runner/index.js';

/** Populate a local reference service from a known test workspace. Runtime owns publication checks. */
export async function loadStubFixture(
  root: string,
  contextIds: readonly string[],
  modelId: string,
): Promise<StubContract> {
  const { index } = await loadModel(workspacePaths(root).model);
  if (
    !readPublishedContract(root) ||
    !index ||
    index.document.manifest.id !== modelId
  )
    throw Error('Invalid fixture workspace');
  const model = index.document;
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const { openapi, routes, hypermedia, affordances } = buildDelivery(
    model,
    delivery,
  );
  return {
    model,
    document: openapi,
    routes,
    hypermedia,
    affordances,
    contextIds,
    ownershipRejectionStatus: acceptance.ownership.rejectionStatus,
  };
}
