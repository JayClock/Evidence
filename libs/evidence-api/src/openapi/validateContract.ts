import { validate } from '@scalar/openapi-parser';

/** Validates a local contract against the bundled OpenAPI 3.1 meta-schema. */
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
};
