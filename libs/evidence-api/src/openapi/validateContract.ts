import { validate, type Filesystem } from '@scalar/openapi-parser';
import {
  bundleOpenApiContract,
  contractDocuments,
  contractReferenceTarget,
  mapUnitReferences,
  openApiEntry,
  type DeliveryFile,
} from './splitContract.js';

/** Validates OpenAPI 3.1, its local references, and Evidence's read policy. */
export async function assertOpenApiContract(contract: object): Promise<void> {
  if (Array.isArray(contract)) {
    const files = contract as readonly DeliveryFile[];
    const filesystem: Filesystem = [...contractDocuments(files)].map(
      ([filename, unit]) => ({
        filename,
        isEntrypoint: filename === openApiEntry,
        dir: '',
        references: [],
        specification: mapUnitReferences(filename, unit, (ref) => {
          const target = contractReferenceTarget(filename, ref);
          return (
            `${target.file === filename ? '' : target.file}${target.fragment ? `#${target.fragment}` : ''}` ||
            '#'
          );
        }),
      }),
    );
    await validateDocument(
      filesystem,
      filesystem.find((file) => file.isEntrypoint)?.specification ?? {},
    );
    // Scalar validates the entry structure before resolving refs. Validate the
    // reassembled structure too, so invalid external Path Items cannot hide behind a ref.
    const bundled = bundleOpenApiContract(files);
    await validateDocument(bundled, bundled);
    return;
  }
  const document: Record<string, unknown> = structuredClone({ ...contract });
  await validateDocument(document, document);
}

async function validateDocument(
  input: Filesystem | Record<string, unknown>,
  document: Record<string, unknown>,
) {
  const info = document.info;
  // Scalar supplies a default for missing or non-string versions before validation.
  if (
    typeof info !== 'object' ||
    info === null ||
    !('version' in info) ||
    typeof info.version !== 'string'
  )
    throw new Error('OPENAPI_INVALID: info.version must be a string');

  const result = await validate(input);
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
}
