import path from 'node:path';
import {
  checkWorkspacePath,
  entryAt,
  readRegularFile,
  readWorkspaceFile,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import {
  hypermediaFormatOf,
  type HypermediaFormat,
} from '../hypermedia/format.js';
import {
  bundleOpenApiContract,
  contractReferenceTarget,
  mapUnitReferences,
  openApiEntry,
  type DeliveryFile,
} from '../openapi/splitContract.js';

/** Read only reachable local units, with the caller's file ownership checks. */
export function readOpenApiContractFiles(
  entry: string,
  check: (file: string) => void,
): DeliveryFile[] {
  const files = new Map<string, DeliveryFile>();
  function visit(relative: string) {
    if (files.has(relative)) return;
    const file =
      relative === openApiEntry
        ? entry
        : path.join(path.dirname(entry), relative);
    check(file);
    const bytes = readRegularFile(file);
    if (!bytes) throw new Error(`Missing OpenAPI file: ${file}`);
    const content = bytes.toString('utf8');
    files.set(relative, { path: relative, content });
    mapUnitReferences(relative, JSON.parse(content), (ref) => {
      if (!ref.startsWith('#'))
        visit(contractReferenceTarget(relative, ref).file);
      return ref;
    });
  }
  visit(openApiEntry);
  return [...files.values()];
}

export function readPublishedContract(
  root: string,
): Record<string, unknown> | undefined {
  const entry = path.join(workspacePaths(root).release, openApiEntry);
  checkWorkspacePath(root, entry, 'file');
  if (!entryAt(entry)) return undefined;
  const files = readOpenApiContractFiles(entry, (file) =>
    checkWorkspacePath(root, file, 'file'),
  );
  const document = bundleOpenApiContract(files);
  if (!('openapi' in document))
    throw new Error(`Expected an OpenAPI document in ${entry}`);
  return document;
}

export function readPublishedHypermediaFormat(root: string): HypermediaFormat {
  const entry = path.join(workspacePaths(root).release, openApiEntry);
  const bytes = readWorkspaceFile(root, entry);
  return hypermediaFormatOf(bytes ? JSON.parse(bytes.toString('utf8')) : {});
}
