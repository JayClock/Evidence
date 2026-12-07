import {
  assertOpenApiContract,
  readPublishedContract,
} from '@evidence-poc/evidence-api';

const dialect = 'https://json-schema.org/draft/2020-12/schema';

/** Reject external refs before handing a document to any resolver. */
export function assertLocalReferences(document: object): void {
  const pending: unknown[] = [document];
  const seen = new Set<object>();
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== 'object' || seen.has(node)) continue;
    seen.add(node);
    for (const [key, value] of Object.entries(node)) {
      if (
        (key === '$ref' || key === '$dynamicRef') &&
        (typeof value !== 'string' || !value.startsWith('#/'))
      )
        throw new Error(
          `Only document-local OpenAPI references are permitted: ${String(value)}`,
        );
      pending.push(value);
    }
  }
}

export async function prismOperations(document: object) {
  assertLocalReferences(document);
  await assertOpenApiContract(document);
  const { getHttpOperationsFromSpec } = await import('@stoplight/prism-http');
  const operations = await getHttpOperationsFromSpec({
    jsonSchemaDialect: dialect,
    ...structuredClone(document),
  });
  if (!operations.length)
    throw new Error('OpenAPI document has no HTTP operations');
  return operations;
}

export const readDriftContract = readPublishedContract;
