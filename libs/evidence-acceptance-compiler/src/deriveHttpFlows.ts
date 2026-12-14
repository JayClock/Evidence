import {
  equalJsonData,
  type WorkspaceAcceptanceConfig,
} from '@evidence/schema';
import type { DeliveryRoute } from '@evidence/api/delivery';
import { copyAcceptancePrefix } from './acceptancePrefix.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  DerivedRule,
  SkippedDerivation,
} from './types.js';

type Payload = AcceptanceStep['inputs'];

function firstDistinctPayloads(flows: readonly AcceptanceFlow[]) {
  const byRoute = new Map<string, [first: Payload, second?: Payload]>();
  for (const { steps } of flows) {
    for (const { route, inputs } of steps) {
      const pair = byRoute.get(route.id);
      if (!pair) byRoute.set(route.id, [inputs]);
      else if (!pair[1] && !equalJsonData(pair[0], inputs)) pair[1] = inputs;
    }
  }
  return byRoute;
}

function differentPayload(
  step: AcceptanceStep,
): Record<string, unknown> | undefined {
  // Change caller-owned data without violating its wire type. An empty write
  // schema has no second valid representation and cannot test this distinction.
  for (const { name, valueType, required } of step.route.fields) {
    const value = step.inputs[name];
    if (!required && Object.hasOwn(step.inputs, name)) {
      const inputs = { ...step.inputs };
      delete inputs[name];
      return inputs;
    }
    let alternate: string | number | boolean;
    if (typeof value === 'boolean') alternate = !value;
    else if (typeof value === 'number') alternate = value === 1 ? 2 : 1;
    else if (typeof value !== 'string') continue;
    else if (valueType === 'timestamp')
      alternate = new Date(Date.parse(value) + 1000).toISOString();
    else if (valueType === 'decimal') alternate = value === '1' ? '2' : '1';
    else if (valueType === 'date')
      alternate = value === '2026-01-01' ? '2026-01-02' : '2026-01-01';
    else if (valueType === 'text' || valueType === 'string')
      alternate = `${value} alternate`;
    else continue;
    return { ...step.inputs, [name]: alternate };
  }
  return undefined;
}

/** HTTP policy checks reuse proven story inputs, but do not simulate transport behavior in FM. */
export function deriveHttpFlows(
  authored: readonly AcceptanceFlow[],
  routes: readonly DeliveryRoute[],
  readRoutes: ReadonlyMap<string, DeliveryRoute>,
  options: WorkspaceAcceptanceConfig,
  skipped: SkippedDerivation[],
  readsOnly = false,
): AcceptanceFlow[] {
  const checks: AcceptanceFlow[] = [];
  const covered = new Set<string>();
  const skippedConflicts = new Set(
    skipped.flatMap(({ rule, sourceStepRef }) =>
      rule === 'idempotency.conflict' ? [sourceStepRef] : [],
    ),
  );
  let payloads: ReturnType<typeof firstDistinctPayloads> | undefined;
  const alternatePayload = ({ route, inputs }: AcceptanceStep) => {
    const pair = (payloads ??= firstDistinctPayloads(authored)).get(route.id);
    return pair && (equalJsonData(pair[0], inputs) ? pair[1] : pair[0]);
  };
  const addressKey = ({ contextRef, path }: DeliveryRoute) =>
    JSON.stringify([contextRef, path]);
  const routesByAddress = Map.groupBy(routes, addressKey);
  for (const flow of authored) {
    const seeds = new Set(flow.domainSeeds.map(({ ref }) => ref));
    for (const [index, source] of flow.steps.entries()) {
      function add(
        rule: DerivedRule,
        step: AcceptanceStep,
        length: number,
        changes: Partial<AcceptanceStep>,
      ) {
        const key = `${step.route.id}:${rule}`;
        if (covered.has(key)) return;
        covered.add(key);
        const id = `${flow.id}__http__${encodeURIComponent(source.ref.split('#').at(-1)!)}__${encodeURIComponent(step.route.id)}__${rule.replace(/[._]/g, '-')}`;
        const prefix = copyAcceptancePrefix(flow.steps, length);
        const rejectionCode =
          rule === 'auth.foreign_instance'
            ? changes.status === 404
              ? 'resource.missing'
              : 'role.forbidden'
            : rule;
        checks.push({
          id,
          origin: 'derived',
          tier: 'derived_negative',
          storyKind: flow.storyKind,
          parentFlowId: flow.id,
          tags: flow.tags,
          derivation: {
            rule,
            sourceFlowId: flow.id,
            sourceStepRef: source.ref,
            distinguishingKey: step.route.id,
          },
          domainSeeds: structuredClone(flow.domainSeeds),
          steps: [
            ...prefix,
            {
              ...structuredClone(step),
              ref: `${id}#check`,
              captures: {},
              generatedId: undefined,
              asyncPoll: undefined,
              requiresLocation: undefined,
              assertions:
                changes.status && changes.status >= 400
                  ? { '$.status': changes.status, '$.code': rejectionCode }
                  : {},
              requiredLinkRels: [],
              responseSchemaRef: undefined,
              ...changes,
            },
          ],
        });
      }
      function authChecks(
        step: AcceptanceStep,
        prefixLength: number,
        owned: boolean,
      ) {
        if (step.route.requiresAuth === true) {
          add('auth.unauthenticated', step, prefixLength, {
            omitAuth: true,
            status: 401,
          });
          if (owned && options.ownership.mode === 'strict')
            add('auth.foreign_instance', step, prefixLength, {
              actorSlot: 'foreign',
              status: options.ownership.rejectionStatus,
            });
        }
      }
      function readChecks(
        step: AcceptanceStep,
        prefixLength: number,
        owned: boolean,
      ) {
        authChecks(step, prefixLength, owned);
        if (
          (options.verifyConditionalGet ||
            step.stepKind === 'domain_read' ||
            step.stepKind === 'aggregate_read') &&
          step.route.cacheContract?.supportsEtag
        )
          add('cache.conditional_get', step, prefixLength, {
            conditionalGet: true,
            status: 304,
          });
      }
      const { route } = source;
      if (readsOnly) {
        if (
          source.ref.startsWith(`${flow.id}#`) &&
          route.cacheContract?.supportsEtag
        )
          add('cache.conditional_get', source, index, {
            conditionalGet: true,
            status: 304,
          });
        continue;
      }
      const owned =
        Object.keys(route.parameterEntityRefs).length > 0 &&
        source.dependencies.some((ref) => !seeds.has(ref));
      if (route.method === 'GET') {
        readChecks(
          source,
          index,
          owned && source.stepKind !== 'aggregate_read',
        );
        if (
          (source.stepKind === 'domain_read' ||
            source.stepKind === 'aggregate_read') &&
          source.navigation.kind === 'entry'
        ) {
          add('resource.missing', source, index, {
            status: 404,
            navigation: {
              kind: 'entry',
              path:
                source.stepKind === 'aggregate_read'
                  ? source.navigation.path.replace(
                      /\{[^{}]+\}(?=[^{}]*$)/,
                      '__missing__',
                    )
                  : source.navigation.path.replace(/[^/]+$/, '__missing__'),
            },
          });
          const methods = (routesByAddress.get(addressKey(route)) ?? []).map(
            ({ method }) => method,
          );
          const disabled =
            methods.length === 1
              ? 'POST'
              : (['PATCH', 'PUT', 'DELETE', 'POST'] as const).find(
                  (method) => !methods.includes(method),
                );
          if (disabled && !methods.includes(disabled))
            add('method.notAllowed', source, index, {
              route: { ...route, method: disabled },
              status: 405,
              expectedAllow: methods,
              assertions: {
                '$.status': 405,
                '$.code': 'route.methodNotAllowed',
              },
            });
        }
        continue;
      }
      if (source.stepKind === 'domain_write') {
        authChecks(source, index, false);
        continue;
      }
      authChecks(source, index, owned);
      if (route.idempotencyHeader?.required) {
        add('idempotency.replay', source, index, { idempotencyMode: 'replay' });
        const payload = differentPayload(source) ?? alternatePayload(source);
        if (payload !== undefined)
          add('idempotency.conflict', source, index, {
            idempotencyMode: 'conflict',
            idempotencyInitialStatus: source.status === 202 ? 202 : 201,
            idempotencyConflictInputs: payload,
            status: route.idempotencyHeader.payloadMismatchStatus,
          });
        else if (!skippedConflicts.has(source.ref)) {
          skippedConflicts.add(source.ref);
          skipped.push({
            rule: 'idempotency.conflict',
            sourceStepRef: source.ref,
            reason: 'No distinct caller payload available for this write',
          });
        }
      }
      if (route.uniquenessScope && options.singletonRaceConcurrency > 1)
        add('concurrency.singleton_race', source, index, {
          raceCount: options.singletonRaceConcurrency,
        });
      const read = readRoutes.get(route.entityRef);
      const role =
        read &&
        [source.actingRoleRef, ...read.allowedPartyRoleRefs].find((role) =>
          read.allowedPartyRoleRefs.includes(role),
        );
      if (read && (role || !read.requiresAuth) && source.requiresLocation) {
        readChecks(
          {
            ...source,
            route: read,
            contextRef: read.contextRef,
            actingRoleRef: role ?? source.actingRoleRef,
            inputs: {},
            parameters: {},
            dependencies: [source.ref],
            navigation: { kind: 'follow-location', fromStepRef: source.ref },
          },
          index + 1,
          true,
        );
      }
    }
  }
  return checks;
}
