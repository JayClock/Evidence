import path from 'node:path';
import {
  checkWorkspacePath,
  entryAt,
  readRegularFile,
  workspacePaths,
} from '@evidence/model-io';
import {
  bundleContractDocuments,
  contractReferenceTarget,
  mapUnitReferences,
  openApiEntry,
  type DeliveryFile,
} from '../openapi/splitContract.js';

function visitContractFiles(
  entry: string,
  check: (file: string) => void,
  accept: (file: DeliveryFile, document: Record<string, unknown>) => void,
): void {
  const seen = new Map<string, string>();
  function visit(relative: string) {
    const key = relative.toLowerCase();
    const existing = seen.get(key);
    if (existing === relative) return;
    if (existing !== undefined)
      throw new Error(
        `OPENAPI_INVALID: invalid or duplicate contract file ${relative}`,
      );
    const file =
      relative === openApiEntry
        ? entry
        : path.join(path.dirname(entry), relative);
    check(file);
    const bytes = readRegularFile(file);
    if (!bytes) throw new Error(`Missing OpenAPI file: ${file}`);
    const content = bytes.toString('utf8');
    const document = JSON.parse(content) as Record<string, unknown>;
    seen.set(key, relative);
    accept({ path: relative, content }, document);
    mapUnitReferences(relative, document, (ref) => {
      if (!ref.startsWith('#'))
        visit(contractReferenceTarget(relative, ref).file);
      return ref;
    });
  }
  visit(openApiEntry);
}

/** Read only reachable local units, with the caller's file ownership checks. */
export function readOpenApiContractFiles(
  entry: string,
  check: (file: string) => void,
): DeliveryFile[] {
  const files: DeliveryFile[] = [];
  visitContractFiles(entry, check, (file) => files.push(file));
  return files;
}

export function readPublishedContract(
  root: string,
): Record<string, unknown> | undefined {
  const entry = path.join(workspacePaths(root).release, openApiEntry);
  checkWorkspacePath(root, entry, 'file');
  if (!entryAt(entry)) return undefined;
  const documents = new Map<string, Record<string, unknown>>();
  visitContractFiles(
    entry,
    (file) => checkWorkspacePath(root, file, 'file'),
    ({ path }, document) => documents.set(path, document),
  );
  const document = bundleContractDocuments(documents);
  if (!('openapi' in document))
    throw new Error(`Expected an OpenAPI document in ${entry}`);
  return document;
}
