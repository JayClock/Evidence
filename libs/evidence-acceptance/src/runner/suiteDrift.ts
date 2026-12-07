import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import { HYPERMEDIA_MEDIA_TYPES } from '@evidence-poc/evidence-api/delivery';
import type { IHttpResponse } from '@stoplight/prism-http';
import prismRouter from '@stoplight/prism-http/dist/router/index.js';
import type { SuiteProjection, SuiteStep } from '../compiler/types.js';
import {
  inspectResponseDrift,
  loadResponseOperations,
  responseSchemaDocument,
  type ContractOperation,
  type DriftIssue,
} from './driftInspector.js';

const route: typeof prismRouter.default =
  typeof prismRouter === 'function' ? prismRouter : prismRouter.default;

export async function readDriftContract(root: string) {
  const file = path.join(workspacePaths(root).release, 'openapi.json');
  try {
    checkWorkspacePath(root, file, 'file');
    return JSON.parse(await readFile(file, 'utf8')) as object;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function createSuiteDrift(
  projection: SuiteProjection,
  document?: object,
) {
  const operations = document && (await loadResponseOperations(document));
  const mediaType = HYPERMEDIA_MEDIA_TYPES[projection.hypermediaFormat];
  const fallbacks = new Map<string, Promise<ContractOperation[]>>();
  for (const flow of projection.flows) {
    for (const step of flow.steps) {
      const ref = step.responseSchemaRef;
      if (!ref || operations) continue;
      const schema = projection.responseSchemas?.[ref];
      if (!schema) throw new Error(`Unknown response schema '${ref}'`);
      for (const status of new Set([step.status, 200])) {
        const key = JSON.stringify([ref, status]);
        if (!fallbacks.has(key))
          fallbacks.set(
            key,
            loadResponseOperations(
              responseSchemaDocument(schema, status, mediaType),
            ),
          );
      }
    }
  }
  const compiled = new Map(
    await Promise.all(
      [...fallbacks].map(
        async ([key, operation]) => [key, (await operation)[0]!] as const,
      ),
    ),
  );
  return (
    step: SuiteStep,
    response: IHttpResponse,
    pathname: string,
    expectedStatus: number,
    read: boolean,
  ): readonly DriftIssue[] | undefined => {
    let operation = compiled.get(
      JSON.stringify([step.responseSchemaRef, expectedStatus]),
    );
    if (operations) {
      if (!read)
        operation = operations.find(
          (op) =>
            op.method === step.route.method.toLowerCase() &&
            op.path === step.route.path &&
            (!step.route.operationId || step.route.operationId === op.iid),
        );
      else {
        const matched = route({
          resources: operations,
          input: { method: 'get', url: { path: pathname } },
        });
        if (matched._tag === 'Right') operation = matched.right;
      }
      if (!operation)
        return [
          {
            type: 'schema_mismatch',
            path: '',
            keyword: 'operation',
            message: `No OpenAPI operation for ${read ? 'GET' : step.route.method} ${read ? pathname : step.route.path}`,
          },
        ];
    }
    return operation && inspectResponseDrift(operation, response).issues;
  };
}

export type SuiteDrift = Awaited<ReturnType<typeof createSuiteDrift>>;
