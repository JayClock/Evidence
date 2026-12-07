import type { EvidenceApiSnapshot } from '../types.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';

import { apiProjectionSchema } from '../schemas/apiProjectionSchema.js';
import { errorDiagnostic, type Diagnostic } from '../diagnostics.js';
import {
  hypermediaFormatOf,
  type HypermediaFormat,
} from '../hypermedia/format.js';

/** Use the release's declared format when regenerating its acceptance inputs. */
export function readPublishedContract(
  root: string,
): Record<string, unknown> | undefined {
  const file = path.join(workspacePaths(root).release, 'openapi.json');
  checkWorkspacePath(root, file, 'file');
  try {
    const document: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!document || typeof document !== 'object' || !('openapi' in document))
      throw new Error(`Expected an OpenAPI document in ${file}`);
    return document as Record<string, unknown>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export function readPublishedHypermediaFormat(root: string): HypermediaFormat {
  return hypermediaFormatOf(readPublishedContract(root) ?? {});
}

export function readPublishedProjection(root: string): EvidenceApiSnapshot {
  const file = path.join(workspacePaths(root).release, 'projection.json');
  checkWorkspacePath(root, file, 'file');
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const issues = validateProjection(data);
  if (issues.length)
    throw new Error(
      `Invalid projection ${file}: ${issues.map((issue) => issue.message).join(', ')}`,
    );
  return data as EvidenceApiSnapshot;
}

/** Validates a produced document against the projection contract. */
export const validateProjection = (
  document: unknown,
): readonly Diagnostic[] => {
  const result = apiProjectionSchema.safeParse(document);
  if (result.success) return [];
  return result.error.issues
    .map(({ path, message }) => {
      const location = `$${path.map((key) => `[${JSON.stringify(typeof key === 'symbol' ? String(key) : key)}]`).join('')}`;
      return errorDiagnostic(
        'PROJECTION_INVALID',
        message,
        undefined,
        location,
      );
    })
    .sort((left, right) => left.location!.localeCompare(right.location!));
};
