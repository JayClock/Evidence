import type { EvidenceApiSnapshot } from '../types.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';

import { API_PROJECTION_SCHEMA } from '../schemas/apiProjectionSchema.js';
import { compileSchema, type CompiledSchema } from '../schemas/jsonSchema.js';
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

let projectionValidator: CompiledSchema | undefined;

/** `$` plus `["items"][0]["id"]`, the location form the reports print. */
const pointerOf = (instancePath: string): string => {
  if (instancePath === '') {
    return '$';
  }

  const parts = instancePath
    .split('/')
    .slice(1)
    .map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'));

  return `$${parts
    .map((part) =>
      /^\d+$/.test(part) ? `[${part}]` : `[${JSON.stringify(part)}]`,
    )
    .join('')}`;
};

const messagesOf = (
  validator: CompiledSchema,
): { message: string; location: string }[] =>
  validator
    .errors()
    .map((item) => ({
      message: item.message ?? 'invalid',
      location: pointerOf(item.instancePath),
    }))
    .sort((left, right) => left.location.localeCompare(right.location));

/** Validates a produced document against the projection contract. */
export const validateProjection = (
  document: unknown,
): readonly Diagnostic[] => {
  const validate = (projectionValidator ??= compileSchema(
    API_PROJECTION_SCHEMA,
  ));

  if (validate.validate(document)) {
    return [];
  }

  return messagesOf(validate).map((item) =>
    errorDiagnostic(
      'PROJECTION_INVALID',
      item.message,
      undefined,
      item.location,
    ),
  );
};
