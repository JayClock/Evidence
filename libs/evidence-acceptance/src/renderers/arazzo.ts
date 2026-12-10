import type { SuiteProjection } from '@evidence/acceptance-compiler';
import { parseResponsePath, readResponsePath } from '@evidence/fulfillment';
import { HAL_MEDIA_TYPE } from '@evidence/api/delivery';

const pointerPart = (value: string | number) =>
  String(value).replaceAll('~', '~0').replaceAll('/', '~1');
const bodyExpression = (path: string) => {
  const pointer = parseResponsePath(path)
    .map((key) => encodeURIComponent(pointerPart(key)))
    .join('/');
  return `$response.body${pointer ? `#/${pointer}` : ''}`;
};

/** Portable operation-based steps, with live hypermedia/acceptance behavior retained as extensions. */
export function renderArazzo(
  projection: SuiteProjection,
  sourceUrl: string,
): string {
  const { auth, acceptance } = projection.execution;
  const workflows = projection.flows.map((flow, index) => {
    const ids = new Map(flow.steps.map(({ ref }, i) => [ref, `step-${i + 1}`]));
    const captures = new Map<string, unknown>(
      flow.domainSeeds.flatMap(({ values, captures }) =>
        Object.entries(captures).map(
          ([name, path]) => [name, readResponsePath(values, path)] as const,
        ),
      ),
    );
    return {
      workflowId: `flow-${index + 1}`,
      summary: flow.id,
      'x-evidence-origin': flow.origin,
      ...(flow.derivation && { 'x-evidence-derivation': flow.derivation }),
      ...(flow.counterexample && {
        'x-evidence-counterexample': flow.counterexample,
      }),
      ...(flow.domainSeeds.length > 0 && {
        'x-evidence-domain-seeds': flow.domainSeeds,
      }),
      steps: flow.steps.map((step) => {
        const stepId = ids.get(step.ref)!;
        const nav = step.navigation;
        const parameters = Object.entries(step.parameters).map(
          ([name, capture]) => {
            if (!captures.has(capture))
              throw new Error(`Unknown capture '${capture}' in ${step.ref}`);
            return { name, in: 'path', value: captures.get(capture) };
          },
        );
        parameters.push({
          name: 'Accept',
          in: 'header',
          value: HAL_MEDIA_TYPE,
        });
        if (
          auth.scheme === 'header' &&
          !step.omitAuth &&
          step.route.requiresAuth !== false
        ) {
          parameters.push({
            name: auth.roleHeader,
            in: 'header',
            value: step.actingRoleRef,
          });
        }
        if (acceptance.clockHeader)
          parameters.push({
            name: acceptance.clockHeader,
            in: 'header',
            value: step.asOf,
          });
        for (const name of Object.keys(step.captures))
          captures.set(name, `$steps.${stepId}.outputs.${name}`);
        const prereqs = [
          ...new Set([
            ...step.dependencies,
            ...(nav.kind === 'entry' ? [] : [nav.fromStepRef]),
          ]),
        ].flatMap((ref) => ids.get(ref) ?? []);
        return {
          stepId,
          description: step.ref,
          ...(step.route.operationId
            ? { operationId: step.route.operationId }
            : {
                operationPath: `$sourceDescriptions.api#/paths/${encodeURIComponent(pointerPart(step.route.path))}/${step.route.method.toLowerCase()}`,
              }),
          parameters,
          ...(prereqs.length > 0 && { dependsOn: prereqs }),
          ...(step.route.method === 'POST' && {
            requestBody: {
              contentType: 'application/json',
              payload: step.inputs,
            },
          }),
          successCriteria: [
            { condition: `$statusCode == ${step.status}` },
            ...Object.entries(step.assertions).flatMap(([path, value]) =>
              (step.generatedId !== undefined &&
                parseResponsePath(path).join('/') === 'id') ||
              !['string', 'number', 'boolean'].includes(typeof value)
                ? []
                : [
                    {
                      condition: `${bodyExpression(path)} == ${JSON.stringify(value)}`,
                    },
                  ],
            ),
          ],
          ...(Object.keys(step.captures).length > 0 && {
            outputs: Object.fromEntries(
              Object.entries(step.captures).map(([name, path]) => [
                name,
                bodyExpression(path),
              ]),
            ),
          }),
          'x-evidence-navigation':
            nav.kind === 'entry'
              ? nav
              : { ...nav, fromStepId: ids.get(nav.fromStepRef) },
          'x-evidence-checks': {
            assertions: step.assertions,
            requiredLinkRels: step.requiredLinkRels,
            ...(step.forbiddenLinkRels && {
              forbiddenLinkRels: step.forbiddenLinkRels,
            }),
            roleRef: step.actingRoleRef,
            actorSlot: step.actorSlot,
            omitAuth: step.omitAuth,
            generatedId: step.generatedId,
            asyncPoll: step.asyncPoll,
            idempotencyMode: step.idempotencyMode,
            idempotencyConflictInputs: step.idempotencyConflictInputs,
            idempotencyInitialStatus: step.idempotencyInitialStatus,
            conditionalGet: step.conditionalGet,
            raceCount: step.raceCount,
          },
        };
      }),
    };
  });
  return `${JSON.stringify(
    {
      arazzo: '1.1.0',
      info: {
        title: `${projection.modelId} — HTTP acceptance`,
        version: '1.0.0',
        description:
          'Operation-based workflow. Live affordance discovery and specialized Evidence checks are described by x-evidence extensions.',
      },
      sourceDescriptions: [{ name: 'api', url: sourceUrl, type: 'openapi' }],
      workflows,
    },
    null,
    2,
  )}\n`;
}
