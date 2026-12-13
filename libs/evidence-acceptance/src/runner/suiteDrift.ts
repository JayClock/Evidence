import { HAL_MEDIA_TYPE } from '@evidence/api/delivery';
import type { IHttpResponse } from '@stoplight/prism-http';
import prismRouter from '@stoplight/prism-http/dist/router/index.js';
import type { SuiteProjection, SuiteStep } from '@evidence/acceptance-compiler';
import {
  inspectResponseDrift,
  loadManifestResponses,
  loadResponseOperations,
  type DriftIssue,
} from './driftInspector.js';

const route: typeof prismRouter.default =
  typeof prismRouter === 'function' ? prismRouter : prismRouter.default;

export async function createSuiteDrift(
  projection: SuiteProjection,
  document?: object,
) {
  const operations = document && (await loadResponseOperations(document));
  const reads = Map.groupBy(
    operations ? operations.filter(({ method }) => method === 'get') : [],
    ({ path }) => path.split('/').length,
  );
  const routes = Map.groupBy(
    operations || [],
    ({ method, path }) => `${method} ${path}`,
  );
  const statusesBySchema = new Map<string, Set<number>>();
  if (!operations) {
    for (const flow of projection.flows) {
      for (const { responseSchemaRef: ref, status } of flow.steps) {
        if (!ref) continue;
        let statuses = statusesBySchema.get(ref);
        if (!statuses) statusesBySchema.set(ref, (statuses = new Set([200])));
        statuses.add(status);
      }
    }
  }
  const compiled = operations
    ? undefined
    : await loadManifestResponses(
        [...statusesBySchema].map(([ref, statuses]) => {
          const schema = projection.responseSchemas?.[ref];
          if (!schema) throw new Error(`Unknown response schema '${ref}'`);
          return { ref, schema, statuses };
        }),
        HAL_MEDIA_TYPE,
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
    let operation = compiled
      ?.get(step.responseSchemaRef ?? '')
      ?.get(expectedStatus);
    if (operations) {
      if (!read)
        operation = routes
          .get(`${step.route.method.toLowerCase()} ${step.route.path}`)
          ?.find(
            (op) =>
              !step.route.operationId || step.route.operationId === op.iid,
          );
      else {
        const matched = route({
          resources: reads.get(pathname.split('/').length) ?? [],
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
