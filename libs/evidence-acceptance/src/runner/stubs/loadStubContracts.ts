import {
  assertOpenApiContract,
  buildDelivery,
  buildDeliveryWithExamples,
  hoistOpenApiExamples,
  loadModel,
  readPublishedContract,
  protectStoryRemovals,
  type EvidenceApiSnapshot,
  type DeliveryContract,
} from '@evidence/api';
import {
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance-compiler';
import { assertLocalReferences } from '../localOpenApi.js';
import {
  compactCanonicalJson,
  type DomainModelDocument,
  type OwnershipRejectionStatus,
} from '@evidence/schema';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';

export interface StubContract
  extends Pick<EvidenceApiSnapshot, 'routes' | 'hypermedia' | 'affordances'> {
  model: DomainModelDocument;
  document: DeliveryContract;
  contextIds: readonly string[];
  ownershipRejectionStatus?: OwnershipRejectionStatus;
  /** Pre-existing read-only records supplied by a reference service fixture. */
  readFixtures?: Readonly<
    Record<string, readonly (Record<string, unknown> & { id: string })[]>
  >;
}

export async function loadStubContracts(
  workspaceRoot: string,
  contextIds: readonly string[],
  modelId: string,
): Promise<StubContract | undefined> {
  if (!contextIds.length) return undefined;
  try {
    const { index } = await loadModel(workspacePaths(workspaceRoot).model);
    const document = readPublishedContract(workspaceRoot);
    if (!document || !index || index.document.manifest.id !== modelId)
      throw new Error('Missing contract or mismatched model');
    const model = index.document;
    const { delivery, acceptance } = resolveWorkspaceConfig(
      readWorkspaceConfig(workspaceRoot),
    );
    const projection = buildDelivery(model, delivery);
    const encoded = compactCanonicalJson(document);
    // Deprecated shells are release metadata. Only live operations belong to the stub router.
    const matches = (contract: DeliveryContract) => {
      const expected = protectStoryRemovals(
        document as unknown as DeliveryContract,
        contract,
        delivery,
      );
      return encoded === compactCanonicalJson(hoistOpenApiExamples(expected));
    };
    let active = projection.openapi;
    if (!matches(projection.openapi)) {
      // Workspace exports publish compiled examples, not the incomplete samples of a fragment.
      const compiled = buildDeliveryWithExamples(
        model,
        { policy: delivery },
        (candidate) => {
          const value = projectAcceptanceTests(
            model,
            candidate.routes,
            undefined,
            candidate.openapi,
            {
              delivery: candidate,
              execution: { auth: delivery.auth, acceptance },
              readinessOnly: true,
            },
          );
          return { value, includeExample: projectCompiledExample(value) };
        },
      );
      active = compiled.delivery.openapi;
      if (!matches(active))
        throw new Error(
          'Published contract does not match the story operations',
        );
    }
    assertLocalReferences(document);
    await assertOpenApiContract(document);
    const { routes, hypermedia, affordances } = projection;
    for (const id of contextIds)
      if (!routes.some(({ contextRef }) => contextRef === id))
        throw new Error('Unknown stub context: ' + id);
    return {
      model,
      document: active,
      routes,
      hypermedia,
      affordances,
      contextIds,
      ownershipRejectionStatus: acceptance.ownership.rejectionStatus,
    };
  } catch (cause) {
    throw new Error(
      'Cannot load the stub contract. Run evidence export --openapi or supply --stub-map.',
      { cause },
    );
  }
}
