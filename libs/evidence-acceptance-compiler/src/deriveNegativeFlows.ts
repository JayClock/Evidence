import {
  DEFAULT_WORKSPACE_CONFIG,
  isRoleEntity,
  compareText,
  equalJsonData,
  canonicalStepRef,
  resolveJourneyLineage,
  isTimestampText,
  timeAttributeOf,
  type DomainModelDocument,
  type RuleCounterexample,
  type WorkspaceAcceptanceConfig,
} from '@evidence/schema';
import { createDomainGraph, storyStepInstanceId } from '@evidence/model-core';
import {
  prepareFulfillmentRuntime,
  type DispatchResult,
  readResponsePath,
} from '@evidence/fulfillment';
import {
  fieldProblem,
  problemBody,
  type DeliveryRoute,
} from '@evidence/api/delivery';
import { domainSeedResourceId } from './pathValues.js';
import { copyAcceptancePrefix } from './acceptancePrefix.js';
import { compilerFail } from './storyCompiler.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  DerivedFlowMeta,
  RuleCounterexampleMeta,
  SkippedDerivation,
} from './types.js';

type Rule = DerivedFlowMeta['rule'];
type ModelRule = keyof typeof expectations;

const expectations = {
  'auth.forbidden_role': [403, 'role.forbidden'],
  'input.missing_required': [422, 'input.invalid'],
  'input.forbidden_field': [422, 'input.forbiddenField'],
  'state.duplicate_singleton': [409, 'state.conflict'],
  'state.breach_not_open': [409, 'state.conflict'],
  'state.deadline_expired': [409, 'state.conflict'],
  'capability.error': [503, 'capability.rejected'],
} as const;

const signature = (
  route: DeliveryRoute,
  rule: Rule | 'rule_counterexample',
  role?: string,
) => JSON.stringify([route.id, rule, role]);

const singleton = (route: DeliveryRoute) =>
  route.uniquenessScope !== undefined &&
  ['request', 'compensate', 'confirm'].includes(route.purpose);

function slug(text: string): string {
  return encodeURIComponent(text);
}

/** Replay authored facts once, then fork the runtime for each candidate rejection. */
export function deriveNegativeFlows(
  model: DomainModelDocument,
  authored: readonly AcceptanceFlow[],
  routes: readonly DeliveryRoute[],
  includeDerived = true,
  {
    clockHeader,
  }: Pick<
    WorkspaceAcceptanceConfig,
    'clockHeader'
  > = DEFAULT_WORKSPACE_CONFIG.acceptance,
  skipped: SkippedDerivation[] = [],
  testRole = true,
  partialStoryIds: ReadonlySet<string> = new Set(),
): AcceptanceFlow[] {
  const covered = new Set<string>();
  const pending = (route: DeliveryRoute, rule: ModelRule, field?: string) =>
    includeDerived && !covered.has(signature(route, rule, field));
  const graph = createDomainGraph(model);
  const flowIds = new Set(authored.map(({ id }) => id));
  const journeyIds = new Set(model.journeys.map(({ id }) => id));
  const lineage = new Map<string, ReturnType<typeof resolveJourneyLineage>>();
  const keyOf = (flowId: string, ref: string) => `${flowId}:${ref}`;
  const counterexamples = new Map<
    string,
    {
      ruleRef: string;
      example: RuleCounterexample;
      resolveRef: (ref: string) => string;
    }[]
  >();
  for (const { id: ruleRef, counterexamples: examples } of model.rules) {
    for (const example of examples ?? []) {
      if (!flowIds.has(example.storyId)) continue;
      let target;
      if (journeyIds.has(example.storyId)) {
        if (!lineage.has(example.storyId))
          lineage.set(
            example.storyId,
            resolveJourneyLineage(model, example.storyId),
          );
        target = lineage
          .get(example.storyId)!
          .steps.find(({ step }) => step.id === example.atStepId);
        if (!target) continue;
      }
      const resolveRef =
        target?.resolveRef ??
        ((ref: string) => canonicalStepRef(example.storyId, ref));
      const key = keyOf(
        example.storyId,
        target?.ref ?? resolveRef(example.atStepId),
      );
      const group = counterexamples.get(key) ?? [];
      group.push({ ruleRef, example, resolveRef });
      counterexamples.set(key, group);
    }
  }
  const derived: AcceptanceFlow[] = [];
  if (!authored.length || (!includeDerived && !counterexamples.size))
    return derived;
  const exampleByRoute = new Map<string, AcceptanceStep>();
  for (const { steps } of authored)
    for (const step of steps)
      if (!exampleByRoute.has(step.route.id))
        exampleByRoute.set(step.route.id, step);
  const branchesByRequest = Map.groupBy(
    routes.filter((route) => route.method === 'POST' && route.breachBranch),
    (route) => route.breachBranch!.breachedRequestRef,
  );
  const rolesByContext = Map.groupBy(
    model.entities
      .filter(isRoleEntity)
      .filter(({ kind }) => kind === 'party')
      .sort((a, b) => compareText(a.id, b.id)),
    ({ contextRef }) => contextRef,
  );
  const createRuntime = prepareFulfillmentRuntime(model, graph);
  for (const flow of authored) {
    let runtime = createRuntime({
      clock: () => flow.steps[0]!.asOf,
      idGenerator: (key, n) => `${key}-${n}`,
    });
    const ids = new Map<string, string>();
    for (const seed of flow.domainSeeds) {
      const id = domainSeedResourceId(seed.ref, seed.values);
      runtime.seedDomainFact({
        entityRef: seed.entityRef,
        instanceId: id,
        parentRefs: seed.dependsOn.map((ref) => ids.get(ref)!),
        values: seed.values,
      });
      ids.set(seed.ref, id);
    }
    const parents = (step: AcceptanceStep) =>
      step.dependencies.flatMap((ref) => ids.get(ref) ?? []);
    const command = (step: AcceptanceStep) => ({
      entityRef: step.route.entityRef,
      routeId: step.route.id,
      actingRoleRef: step.actingRoleRef,
      asOf: step.asOf,
      callerInputs: step.inputs,
      parentInstanceIds: parents(step),
      injectedCapabilityResults: step.capabilityResults,
    });
    for (const [index, source] of flow.steps.entries()) {
      runtime.advanceClock(source.asOf);
      const route = source.route;
      if (route.method !== 'POST') {
        const id = parents(source).find(
          (id) => runtime.get(id)?.entityRef === route.entityRef,
        );
        if (id) ids.set(source.ref, id);
        continue;
      }
      function candidate(
        rule: ModelRule | RuleCounterexampleMeta,
        key: string,
        step: AcceptanceStep,
        prefixLength: number,
        statusOverride?: number,
        extraAssertions?: Record<string, unknown>,
      ) {
        const example = typeof rule === 'string' ? undefined : rule;
        const [defaultStatus, code] =
          typeof rule === 'string'
            ? expectations[rule]
            : [422, extraAssertions?.['$.code'] ?? 'guard.rejected'];
        const status = statusOverride ?? defaultStatus;
        const field =
          rule === 'input.missing_required' || rule === 'input.forbidden_field'
            ? fieldProblem(key, String(code))
            : undefined;
        const assertions = {
          '$.status': status,
          '$.code': code,
          ...(field && {
            '$.errors[0].pointer': field.pointer,
            '$.errors[0].code': code,
          }),
          ...extraAssertions,
        };
        const ruleKey = typeof rule === 'string' ? rule : 'rule_counterexample';
        const routeRule = signature(
          step.route,
          ruleKey,
          ruleKey === 'capability.error' || ruleKey === 'input.forbidden_field'
            ? key
            : undefined,
        );
        const failExample = (message: string) => {
          if (example)
            compilerFail(
              `${example.ruleRef}/${example.counterexampleId}`,
              message,
            );
        };
        if (!example && (!includeDerived || covered.has(routeRule))) return;
        if (
          !step.route.responses.some((response) => response.status === status)
        )
          return failExample(
            `status ${status} is not declared by ${step.route.id}`,
          );
        // A replay must conflict because of business state, not because the
        // synthetic identity happens to match a previously emitted fact.
        let trialId = storyStepInstanceId(`${flow.id}#derived`, {});
        while (runtime.get(trialId)) trialId += '-next';
        const trial = runtime.fork();
        trial.advanceClock(step.asOf);
        const call: DispatchResult = trial.dispatch({
          ...command(step),
          injectedInstanceId: trialId,
        });
        if (
          call.ok ||
          call.status !== status ||
          call.code !== code ||
          (example && call.failedRuleRef !== example.ruleRef)
        )
          return failExample(
            call.ok
              ? 'runtime accepted the counterexample'
              : `runtime returned ${call.status} ${call.code}${call.failedRuleRef ? ` (${call.failedRuleRef})` : ''}, expected ${status} ${String(code)} (${example?.ruleRef ?? ''})`,
          );
        const response = problemBody(status, call.code, step.route.path, {
          failedRuleRef: call.failedRuleRef,
          capabilityRef: call.capabilityRef,
          detail: call.message,
          errors: field && [field],
        });
        for (const [path, expected] of Object.entries(assertions)) {
          if (!equalJsonData(readResponsePath(response, path), expected))
            return failExample(
              `runtime response disagrees with assertion '${path}'`,
            );
        }
        const prefix = copyAcceptancePrefix(flow.steps, prefixLength);
        const domainSeeds = structuredClone(flow.domainSeeds);
        const parameters = { ...step.parameters };
        // Entry navigation needs concrete bindings even when the authored call used a link.
        const available = [...domainSeeds, ...prefix];
        for (const [, name] of step.route.path.matchAll(/\{([^{}]+)\}/g)) {
          if (parameters[name!]) continue;
          const entityRef = step.route.parameterEntityRefs[name!];
          const ancestorIds = new Set(
            parents(step).flatMap((id) => [
              id,
              ...runtime.ancestors(id).map((fact) => fact.instanceId),
            ]),
          );
          const producers = available.filter(
            (prior) =>
              ('route' in prior ? prior.route.entityRef : prior.entityRef) ===
                entityRef &&
              ancestorIds.has(ids.get(prior.ref)!) &&
              ('route' in prior
                ? prior.route.outputFields.some((field) => field.name === 'id')
                : Object.hasOwn(prior.values, 'id')),
          );
          // A discovery/re-read can observe the same instance as its producer.
          if (new Set(producers.map((prior) => ids.get(prior.ref))).size !== 1)
            return failExample(`cannot bind path parameter '${name}'`);
          const producer = producers[0]!;
          const existing = Object.entries(producer.captures).find(
            ([, path]) => path === '$.id',
          );
          const variable =
            existing?.[0] ?? `derived_capture_${available.indexOf(producer)}`;
          producer.captures[variable] = '$.id';
          parameters[name!] = variable;
        }
        const stepSlug = slug(
          source.ref.startsWith(`${flow.id}#`)
            ? source.ref.slice(flow.id.length + 1)
            : source.ref,
        );
        const ruleSlug = ruleKey.replace(/[._]/g, '-');
        const suffix =
          ruleKey === 'state.breach_not_open'
            ? `-${slug(step.route.id)}`
            : ruleKey.startsWith('input.') || ruleKey === 'capability.error'
              ? `-${slug(key)}`
              : '';
        const counterexampleSlug = (value: string) =>
          slug(value).replace(/_/g, '%5F');
        const id = example
          ? `rule__${counterexampleSlug(example.ruleRef)}__${counterexampleSlug(example.counterexampleId)}`
          : `${flow.id}__neg__${stepSlug}__${ruleSlug}${suffix}`;
        const negative: AcceptanceStep = {
          ref: `${id}#reject`,
          contextRef: step.route.contextRef,
          route: step.route,
          navigation: { kind: 'entry', path: step.route.path },
          dependencies: [...step.dependencies],
          asOf: step.asOf,
          actingRoleRef: step.actingRoleRef,
          status,
          inputs: structuredClone(step.inputs),
          assertions,
          parameters,
          captures: {},
          requiredLinkRels: [],
          ...(step.capabilityResults && {
            capabilityResults: structuredClone(step.capabilityResults),
          }),
        };
        covered.add(routeRule);
        derived.push({
          id,
          origin: example ? 'rule_counterexample' : 'derived',
          storyKind: flow.storyKind,
          tier: example ? 'rule_counterexample' : 'derived_negative',
          parentFlowId: flow.id,
          ...(typeof rule === 'string'
            ? {
                derivation: {
                  rule,
                  sourceFlowId: flow.id,
                  sourceStepRef: source.ref,
                  distinguishingKey: key,
                },
              }
            : { counterexample: rule }),
          ...(flow.tags && { tags: [...flow.tags] }),
          domainSeeds,
          steps: [...prefix, negative],
        });
      }
      const examples = counterexamples.get(keyOf(flow.id, source.ref));
      for (const { ruleRef, example, resolveRef } of examples ?? []) {
        if (example.storyId !== flow.id) continue;
        const dependencies =
          example.basedOn?.map(resolveRef) ?? source.dependencies;
        const unknown = dependencies.find((ref) => !ids.has(ref));
        if (unknown)
          compilerFail(
            `${ruleRef}/${example.id}`,
            `unknown preceding dependency '${unknown}'`,
          );
        const parameters =
          example.basedOn === undefined ? source.parameters : {};
        candidate(
          {
            ruleRef,
            counterexampleId: example.id,
            title: example.title,
            sourceFlowId: flow.id,
            sourceStepRef: source.ref,
          },
          example.id,
          {
            ...source,
            dependencies,
            parameters,
            inputs: { ...source.inputs, ...example.inputs },
          },
          index,
          example.expectedStatus,
          { '$.failedRuleRef': ruleRef, ...example.expect },
        );
      }
      if (examples?.[0]?.example.storyId === flow.id)
        counterexamples.delete(keyOf(flow.id, source.ref));
      for (const capability of route.capabilities) {
        for (const error of capability.errors) {
          const key = `${capability.roleKey}.${capability.operation}`;
          candidate(
            'capability.error',
            `${key}.${error.code}`,
            {
              ...source,
              capabilityResults: {
                ...source.capabilityResults,
                [key]: { ok: false, errorCode: error.code },
              },
            },
            index,
            error.httpStatus,
            {
              '$.capabilityRef.roleRef': capability.roleRef,
              '$.capabilityRef.operation': capability.operation,
              '$.capabilityRef.errorCode': error.code,
              '$.capabilityRef.retryable': error.retryable,
            },
          );
        }
      }
      const causalRequests = new Map(
        (pending(route, 'state.deadline_expired') ? parents(source) : [])
          .flatMap((id) => [runtime.get(id), ...runtime.ancestors(id)])
          .filter((fact) => fact !== undefined)
          .map((fact) => [fact.instanceId, fact]),
      );
      for (const request of causalRequests.values()) {
        if (
          request.requestState !== 'open' ||
          !graph
            .fulfillmentPair(request.entityRef)
            ?.confirmations.some(({ id }) => id === route.entityRef)
        )
          continue;
        const entity = graph.getEntity(request.entityRef)!;
        const deadline = timeAttributeOf(entity, 'deadline');
        const due = deadline && request.values[deadline.name];
        if (isTimestampText(due)) {
          if (clockHeader === null) {
            const key = signature(route, 'state.deadline_expired');
            if (includeDerived && !covered.has(key)) {
              covered.add(key);
              skipped.push({
                rule: 'state.deadline_expired',
                sourceStepRef: source.ref,
                reason: 'Test clock disabled by acceptance.clockHeader',
              });
            }
            continue;
          }
          const asOf = new Date(
            Math.max(Date.parse(source.asOf), Date.parse(due) + 1000),
          ).toISOString();
          candidate(
            'state.deadline_expired',
            request.entityRef,
            { ...source, asOf },
            index,
          );
        }
      }
      const id =
        source.generatedId ??
        storyStepInstanceId(source.ref, { id: source.assertions['$["id"]'] });
      const probeRole = testRole && pending(route, 'auth.forbidden_role');
      const required = pending(route, 'input.missing_required')
        ? route.fields
            .filter(
              (field) =>
                field.required && Object.hasOwn(source.inputs, field.name),
            )
            .sort((a, b) => compareText(a.name, b.name))[0]
        : undefined;
      const representative = [
        ...route.derived,
        ...route.stamped,
        ...route.serviceIds,
      ][0];
      const forbidden = [
        ...(representative ? [representative] : []),
        ...route.serviceValues.filter(
          ({ preceding }) => preceding !== undefined,
        ),
      ].filter(({ name }) => pending(route, 'input.forbidden_field', name));
      // These defenses run only after a successful authored write. Keep its
      // earlier prefix when there are still candidates to verify against it.
      const next =
        probeRole || required || forbidden.length ? runtime.fork() : runtime;
      const call = next.dispatch({
        ...command(source),
        injectedInstanceId: id,
      });
      if (!call.ok) break;
      if (probeRole) {
        const allowed = new Set([
          ...route.allowedPartyRoleRefs,
          ...(route.allowedCallbackRoleRefs ?? []),
        ]);
        const role =
          rolesByContext
            .get(route.contextRef)
            ?.find(({ id }) => !allowed.has(id))?.id ?? 'role.unauthorized';
        candidate(
          'auth.forbidden_role',
          role,
          { ...source, actingRoleRef: role },
          index,
        );
      }
      if (required) {
        const inputs = { ...source.inputs };
        delete inputs[required.name];
        candidate(
          'input.missing_required',
          required.name,
          { ...source, inputs },
          index,
        );
      }
      for (const field of forbidden)
        candidate(
          'input.forbidden_field',
          field.name,
          {
            ...source,
            inputs: {
              ...source.inputs,
              [field.name]:
                field.preceding &&
                ['int', 'uint', 'money'].includes(field.valueType)
                  ? 1
                  : 'forged-value',
            },
          },
          index,
        );
      runtime = next;
      ids.set(source.ref, call.instance.instanceId);
      if (singleton(route))
        candidate(
          'state.duplicate_singleton',
          route.entityRef,
          source,
          index + 1,
        );
      if (call.instance.requestState !== 'open') continue;
      for (const branch of branchesByRequest.get(route.entityRef) ?? []) {
        if (!pending(branch, 'state.breach_not_open')) continue;
        const example = exampleByRoute.get(branch.id);
        const actor =
          example?.actingRoleRef ??
          branch.allowedPartyRoleRefs[0] ??
          branch.allowedCallbackRoleRefs?.[0];
        if (!actor) continue;
        const inputs =
          example?.inputs ??
          Object.fromEntries(
            branch.fields
              .filter(({ required }) => required)
              .map((field) => [
                field.name,
                field.valueType === 'timestamp'
                  ? source.asOf
                  : field.valueType === 'bool'
                    ? true
                    : ['int', 'uint', 'double', 'decimal'].includes(
                          field.valueType,
                        )
                      ? 1
                      : field.valueType === 'list'
                        ? []
                        : field.valueType === 'map'
                          ? {}
                          : 'example',
              ]),
          );
        candidate(
          'state.breach_not_open',
          branch.breachBranch!.breachedRequestRef,
          {
            ...(example ?? source),
            route: branch,
            actingRoleRef: actor,
            inputs,
            capabilityResults: example?.capabilityResults,
            asOf: source.asOf,
            dependencies: [source.ref],
            parameters: {},
          },
          index + 1,
        );
      }
    }
  }
  for (const [ref, group] of counterexamples) {
    const { ruleRef, example } = group[0]!;
    if (partialStoryIds.has(example.storyId)) continue;
    compilerFail(
      `${ruleRef}/${example.id}`,
      `no executable POST step at '${ref}'`,
    );
  }
  return derived;
}
