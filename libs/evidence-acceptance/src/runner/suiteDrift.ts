import { HAL_MEDIA_TYPE } from '@evidence/api/delivery';
import type { IHttpResponse } from '@stoplight/prism-http';
import prismRouter from '@stoplight/prism-http/dist/router/index.js';
import type { SuiteProjection, SuiteStep } from '@evidence/acceptance-compiler';
import {
  inspectResponseDrift,
  loadResponseOperations,
  responseSchemaDocument,
  type ContractOperation,
  type DriftIssue,
} from './driftInspector.js';

const route: typeof prismRouter.default =
  typeof prismRouter === 'function' ? prismRouter : prismRouter.default;

export async function createSuiteDrift(
  projection: SuiteProjection,
  document?: object,
) {
  const operations = document && (await loadResponseOperations(document));
  const mediaType = HAL_MEDIA_TYPE;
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
    // A disabled method deliberately has no OpenAPI operation. The runner
    // checks the problem body and Allow against the effective methods.
    if (
      step.expectedAllow &&
      expectedStatus === 405 &&
      response.statusCode === 405
    )
      return [];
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
