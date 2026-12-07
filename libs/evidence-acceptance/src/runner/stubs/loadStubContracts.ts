import { readFile } from 'node:fs/promises';
import {
  assertOpenApiContract,
  loadModel,
  loadModelFromDocument,
  type EvidenceApiSnapshot,
  type DeliveryRoute,
  hypermediaFormatOf,
  readPublishedProjection,
  type DeliveryContract,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  checkWorkspacePath,
  contextContractPath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import { assertLocalReferences } from '../localOpenApi.js';

export interface StubContext {
  model: DomainModelDocument;
  projection: EvidenceApiSnapshot;
  document: DeliveryContract;
  routes: Map<string, DeliveryRoute>;
}

export type StubContracts = ReadonlyMap<string, StubContext>;

export async function loadStubContracts(
  workspaceRoot: string,
  contextIds: readonly string[],
  modelId: string,
  expectedFormat: HypermediaFormat,
): Promise<StubContracts> {
  if (!contextIds.length) return new Map();
  const projection = readPublishedProjection(workspaceRoot);
  if (
    projection.modelId !== modelId ||
    projection.hypermediaFormat !== expectedFormat
  )
    throw new Error(
      'Published projection does not match the acceptance model or hypermedia format. Run evidence export.',
    );
  const { index } = await loadModel(workspacePaths(workspaceRoot).model);
  if (
    !index ||
    index.document.manifest.id !== modelId ||
    (projection.digests.model !== index.modelDigest &&
      projection.digests.model !==
        loadModelFromDocument(index.document).index?.modelDigest)
  )
    throw new Error(
      'Stub execution requires the matching exported model. Run evidence export.',
    );
  return new Map(
    await Promise.all(
      contextIds.map(async (contextId) => {
        const file = contextContractPath(workspaceRoot, contextId);
        checkWorkspacePath(workspaceRoot, file, 'file');
        let document: DeliveryContract;
        try {
          document = JSON.parse(
            await readFile(file, 'utf8'),
          ) as DeliveryContract;
          assertLocalReferences(document);
          await assertOpenApiContract(document);
        } catch (error) {
          throw new Error(
            `Cannot load stub contract for ${contextId}. Run evidence export --openapi or supply --stub-map.`,
            { cause: error },
          );
        }
        if (hypermediaFormatOf(document) !== expectedFormat)
          throw new Error(
            `Stub contract ${file} has a different hypermedia format than the acceptance suite`,
          );
        const owned = new Map(
          projection.routes
            .filter((route) => route.contextRef === contextId)
            .map((route) => [`${route.method} ${route.path}`, route]),
        );

        const routes = new Map<string, DeliveryRoute>();
        for (const [route, methods] of Object.entries(document.paths)) {
          for (const verb of ['get', 'post'] as const) {
            const contract = methods[verb];
            if (!contract) continue;
            const method = verb === 'get' ? 'GET' : 'POST';
            const metadata = owned.get(`${method} ${route}`);
            if (!metadata || metadata.operationId !== contract.operationId)
              throw new Error(
                `Stub operation ${method} ${route} disagrees with projection.json`,
              );
            routes.set(contract.operationId, metadata);
          }
        }
        if (routes.size !== owned.size)
          throw new Error(`Incomplete stub contract for ${contextId}`);
        return [
          contextId,
          { model: index.document, projection, document, routes },
        ] as const;
      }),
    ),
  );
}
