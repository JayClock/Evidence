import path from 'node:path';
import {
  checkWorkspacePath,
  directoryHasEntries,
  entryAt,
  readRegularFile,
  readWorkspaceJson,
  workspacePaths,
} from '@evidence/model-io';
import { digestBytes, isRecord } from '@evidence/schema';
import {
  assertLocalOpenApiDocument,
  openApiEntry,
} from '../openapi/contractDocument.js';

/** Read the selected JSON once, without following references to other files. */
export function readOpenApiContract(
  entry: string,
  check: (file: string) => void,
) {
  check(entry);
  const bytes = readRegularFile(entry);
  if (!bytes)
    throw new Error(
      `OPENAPI_BASELINE_MISSING: Missing OpenAPI file: ${entry}. Rebuild it from the corresponding model version.`,
    );
  const document: unknown = JSON.parse(bytes.toString('utf8'));
  assertLocalOpenApiDocument(document);
  return { bytes, document };
}

/** An absent or empty release permits manifest mode. A partial release blocks it. */
export function publishedOpenApiPath(root: string): string | undefined {
  const { release } = workspacePaths(root);
  checkWorkspacePath(root, release, 'directory');
  if (!entryAt(release)) return undefined;
  const entry = path.join(release, openApiEntry);
  checkWorkspacePath(root, entry, 'file');
  if (entryAt(entry)) return entry;
  if (directoryHasEntries(release))
    throw new Error(
      `OPENAPI_BASELINE_MISSING: Missing ${entry} in an existing release. Preserve the old outputs and rebuild from the corresponding model version.`,
    );
  return undefined;
}

export const deliveryStatusFile = 'delivery-status.json';

/** Check the recorded owner and bytes of the selected workspace contract. */
export function readPublishedOpenApi(root: string, modelId?: string) {
  const entry = publishedOpenApiPath(root);
  if (!entry) return undefined;
  const contract = readOpenApiContract(entry, (file) =>
    checkWorkspacePath(root, file, 'file'),
  );
  const { manifest, release } = workspacePaths(root);
  const statusPath = path.join(release, deliveryStatusFile);
  const unowned = () =>
    new Error(
      `OPENAPI_BASELINE_UNOWNED: ${statusPath} must record the selected model and the digest of ${openApiEntry}. Verify the release and rebuild it from the corresponding model version.`,
    );
  let status: unknown;
  try {
    status = readWorkspaceJson(root, statusPath);
    if (modelId === undefined) {
      const source = readWorkspaceJson(root, manifest);
      if (isRecord(source) && typeof source.id === 'string')
        modelId = source.id;
    }
  } catch (error) {
    if (error instanceof SyntaxError) throw unowned();
    throw error;
  }
  if (
    !modelId ||
    !isRecord(status) ||
    status.status !== 'synced' ||
    status.modelId !== modelId ||
    !isRecord(status.outputs)
  )
    throw unowned();
  const digest = status.outputs[openApiEntry];
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))
    throw unowned();
  if (digestBytes(contract.bytes) !== digest)
    throw new Error(
      `OPENAPI_BASELINE_MODIFIED: ${entry} does not match the digest in ${statusPath}. Preserve the release and rebuild it from the corresponding model version.`,
    );
  return { ...contract, digest, modelId, outputs: status.outputs };
}

export function readPublishedContract(
  root: string,
): Record<string, unknown> | undefined {
  return readPublishedOpenApi(root)?.document;
}
