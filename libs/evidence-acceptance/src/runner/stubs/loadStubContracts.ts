import {
  assertOpenApiContract,
  buildDelivery,
  buildDeliveryWithExamples,
  hoistOpenApiExamples,
  loadModel,
  readPublishedContract,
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
} from '@evidence/schema';
import {
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';

export interface StubContract
  extends Pick<EvidenceApiSnapshot, 'routes' | 'hypermedia' | 'affordances'> {
  model: DomainModelDocument;
  document: DeliveryContract;
  contextIds: readonly string[];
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
    const selection = readDeliverySelection(workspaceRoot);
    const { delivery, acceptance } = resolveWorkspaceConfig(
      readWorkspaceConfig(workspaceRoot),
    );
    const projection = buildDelivery(model, selection, delivery);
    const encoded = compactCanonicalJson(document);
    const matches = (contract: DeliveryContract) =>
      encoded === compactCanonicalJson(hoistOpenApiExamples(contract));
    if (!matches(projection.openapi)) {
      // Workspace exports publish compiled examples, not the incomplete samples of a fragment.
      const compiled = buildDeliveryWithExamples(
        model,
        { selection, policy: delivery },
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
      if (!matches(compiled.delivery.openapi))
        throw new Error(
          'Published contract does not match the selected operations',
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
      document: document as unknown as DeliveryContract,
      routes,
      hypermedia,
      affordances,
      contextIds,
    };
  } catch (cause) {
    throw new Error(
      'Cannot load the stub contract. Run evidence export --openapi or supply --stub-map.',
      { cause },
    );
  }
}
