import { validate } from '@scalar/openapi-parser';

/** Validates a local OpenAPI 3.1 document, its references, and Evidence's read policy. */
export const assertOpenApiContract = async (
  contract: object,
): Promise<void> => {
  const document: Record<string, unknown> = structuredClone({ ...contract });
  const info = document.info;
  // Scalar supplies a default for missing or non-string versions before validation.
  if (
    typeof info !== 'object' ||
    info === null ||
    !('version' in info) ||
    typeof info.version !== 'string'
  )
    throw new Error('OPENAPI_INVALID: info.version must be a string');

  const result = await validate(document);
  if (!result.valid)
    throw new Error(`OPENAPI_INVALID: ${JSON.stringify(result.errors)}`);
  if (result.version !== '3.1')
    throw new Error(
      `OPENAPI_INVALID: expected OpenAPI 3.1, got ${result.version}`,
    );
  for (const [path, item] of Object.entries(result.schema.paths ?? {})) {
    // OpenAPI 3.1 permits a GET body; Evidence read operations never do.
    if (item?.get && 'requestBody' in item.get)
      throw new Error(`OPENAPI_INVALID: GET request body: ${path}`);
  }
};
