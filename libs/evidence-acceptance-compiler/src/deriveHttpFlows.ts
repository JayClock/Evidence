import {
  equalJsonData,
  type WorkspaceAcceptanceConfig,
} from '@evidence/schema';
import type { DeliveryRoute } from '@evidence/api/delivery';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  DerivedRule,
  SkippedDerivation,
} from './types.js';

function differentPayload(
  step: AcceptanceStep,
): Record<string, unknown> | undefined {
  // Change caller-owned data without violating its wire type. An empty write
  // schema has no second valid representation and cannot test this distinction.
  for (const { name, valueType, required } of step.route.fields) {
    const inputs = { ...step.inputs };
    if (!required && Object.hasOwn(inputs, name)) {
      delete inputs[name];
      return inputs;
    }
    const value = inputs[name];
    if (typeof value === 'boolean') inputs[name] = !value;
    else if (typeof value === 'number') inputs[name] = value === 1 ? 2 : 1;
    else if (typeof value === 'string') {
      if (valueType === 'timestamp')
        inputs[name] = new Date(Date.parse(value) + 1000).toISOString();
      else if (valueType === 'decimal')
        inputs[name] = value === '1' ? '2' : '1';
      else if (valueType === 'date')
        inputs[name] = value === '2026-01-01' ? '2026-01-02' : '2026-01-01';
      else if (valueType === 'text' || valueType === 'string')
        inputs[name] = `${value} alternate`;
      else continue;
    } else continue;
    if (!equalJsonData(inputs, step.inputs)) return inputs;
  }
  return undefined;
}

/** HTTP policy checks reuse proven story inputs, but do not simulate transport behavior in FM. */
export function deriveHttpFlows(
  authored: readonly AcceptanceFlow[],
  routes: readonly DeliveryRoute[],
  options: WorkspaceAcceptanceConfig,
  skipped: SkippedDerivation[],
): AcceptanceFlow[] {
  const checks: AcceptanceFlow[] = [];
  const covered = new Set<string>();
  const detail = new Map(
    routes
      .filter(({ id, entityRef }) => id === `route.read.${entityRef}`)
      .map((route) => [route.entityRef, route]),
  );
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
        const prefix = structuredClone(flow.steps.slice(0, length));
        const rejectionCode =
          rule === 'auth.foreign_instance'
            ? changes.status === 404
              ? 'resource.missing'
              : 'role.forbidden'
            : rule;
        const refs = new Set(prefix.map(({ ref }) => ref));
        for (const step of prefix)
          if (step.asyncPoll)
            step.asyncPoll = {
              ...step.asyncPoll,
              results: step.asyncPoll.results.filter(({ afterStepRef }) =>
                refs.has(afterStepRef),
              ),
            };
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
      function readChecks(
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
          const methods = routes
            .filter(
              (candidate) =>
                candidate.contextRef === route.contextRef &&
                candidate.path === route.path,
            )
            .map((candidate) => candidate.method);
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
      if (source.stepKind === 'domain_write') continue;
      if (route.requiresAuth === true) {
        add('auth.unauthenticated', source, index, {
          omitAuth: true,
          status: 401,
        });
        if (owned && options.ownership.mode === 'strict')
          add('auth.foreign_instance', source, index, {
            actorSlot: 'foreign',
            status: options.ownership.rejectionStatus,
          });
      }
      if (route.idempotencyHeader?.required) {
        add('idempotency.replay', source, index, { idempotencyMode: 'replay' });
        const payload =
          differentPayload(source) ??
          authored
            .flatMap(({ steps }) => steps)
            .find(
              (step) =>
                step.route.id === route.id &&
                !equalJsonData(step.inputs, source.inputs),
            )?.inputs;
        if (payload !== undefined)
          add('idempotency.conflict', source, index, {
            idempotencyMode: 'conflict',
            idempotencyInitialStatus: source.status === 202 ? 202 : 201,
            idempotencyConflictInputs: payload,
            status: route.idempotencyHeader.payloadMismatchStatus,
          });
        else if (
          !skipped.some(
            ({ rule, sourceStepRef }) =>
              rule === 'idempotency.conflict' && sourceStepRef === source.ref,
          )
        )
          skipped.push({
            rule: 'idempotency.conflict',
            sourceStepRef: source.ref,
            reason: 'No distinct caller payload available for this write',
          });
      }
      if (route.uniquenessScope && options.singletonRaceConcurrency > 1)
        add('concurrency.singleton_race', source, index, {
          raceCount: options.singletonRaceConcurrency,
        });
      const read = detail.get(route.entityRef);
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
