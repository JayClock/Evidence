import { problemAssertions } from './problemAssertions.js';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type ProblemResponse,
  type WorkspaceAcceptanceConfig,
} from '@evidence/delivery-contracts';
import {
  isRoleEntity,
  compareText,
  equalJsonData,
  canonicalStepRef,
  isTimestampText,
  timeAttributeOf,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  resolveJourneyLineage,
  createDomainGraph,
  storyStepInstanceId,
} from '@evidence/model-core';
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
import {
  compileRuleRejection,
  ruleCases,
  type RuleCase,
} from './ruleCounterexample.js';
import { copyAcceptancePrefix } from './acceptancePrefix.js';
import { createSkippedDerivationRecorder } from './skippedDerivations.js';
import {
  derivedNegativeContract,
  type FixedDerivedNegativeRule,
} from './negativeContracts.js';
import { compilerFail } from './storyCompiler.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  DerivedFlowMeta,
  SkippedDerivation,
} from './types.js';

type Rule = DerivedFlowMeta['rule'];
interface CapabilityRejection {
  problem: ProblemResponse<'capability.rejected'>;
  assertions: Record<string, unknown>;
}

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

function indexRuleCases(
  model: DomainModelDocument,
  flow: AcceptanceFlow,
  cases: RuleCase[],
) {
  const journey =
    cases.length && model.journeys.some(({ id }) => id === flow.id)
      ? resolveJourneyLineage(model, flow.id)
      : undefined;
  const checkpoints = new Set<number>();
  const byRef = Map.groupBy(
    cases.map((item) => {
      const { example } = item;
      const target = journey?.steps.find(
        ({ step }) => step.id === example.atStepId,
      );
      const resolve =
        target?.resolveRef ?? ((ref: string) => canonicalStepRef(flow.id, ref));
      const dependencies = example.basedOn?.map(resolve);
      // An HTTP client cannot hide a later payment or approval from the server.
      // Replay only through the last selected fact, or just the seeds for an empty prefix.
      const prefixLength =
        dependencies &&
        flow.steps.findLastIndex(({ ref }) => dependencies.includes(ref)) + 1;
      if (prefixLength !== undefined) checkpoints.add(prefixLength);
      return {
        ...item,
        ref: target?.ref ?? resolve(example.atStepId),
        dependencies,
        prefixLength,
      };
    }),
    ({ ref }) => ref,
  );
  return { byRef, checkpoints };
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
  const pending = (
    route: DeliveryRoute,
    rule: FixedDerivedNegativeRule,
    field?: string,
  ) => includeDerived && !covered.has(signature(route, rule, field));
  const graph = createDomainGraph(model);
  const counterexamples = Map.groupBy(
    ruleCases(model),
    ({ example }) => example.storyId,
  );
  const derived: AcceptanceFlow[] = [];
  if (!authored.length || (!includeDerived && !counterexamples.size))
    return derived;
  const recordDeadlineSkip =
    includeDerived && clockHeader === null
      ? createSkippedDerivationRecorder(
          skipped,
          'state.deadline_expired',
          'Test clock disabled by acceptance.clockHeader',
        )
      : undefined;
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
    const cases = counterexamples.get(flow.id) ?? [];
    if (!includeDerived && !cases.length) continue;
    const { byRef, checkpoints } = indexRuleCases(model, flow, cases);
    let runtime = createRuntime({
      clock: () => flow.steps[0]!.asOf,
      idGenerator: (key, n) => `${key}-${n}`,
    });
    const snapshots = new Map<number, typeof runtime>();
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
      if (checkpoints.has(index)) snapshots.set(index, runtime.fork());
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
        rule: FixedDerivedNegativeRule | RuleCase | CapabilityRejection,
        key: string,
        step: AcceptanceStep,
        prefixLength: number,
      ) {
        const derivedRule =
          typeof rule === 'string'
            ? rule
            : 'problem' in rule
              ? 'capability.error'
              : undefined;
        const ruleKey = derivedRule ?? 'rule_counterexample';
        const routeRule = signature(
          step.route,
          ruleKey,
          ruleKey === 'capability.error' || ruleKey === 'input.forbidden_field'
            ? key
            : undefined,
        );
        if (derivedRule && (!includeDerived || covered.has(routeRule))) return;
        // A replay must conflict because of business state, not because the
        // synthetic identity happens to match a previously emitted fact.
        const base =
          prefixLength < index ? snapshots.get(prefixLength)! : runtime;
        let trialId = storyStepInstanceId(`${flow.id}#derived`, {});
        while (base.get(trialId)) trialId += '-next';
        const trial = base.fork();
        trial.advanceClock(step.asOf);
        const call: DispatchResult = trial.dispatch({
          ...command(step),
          injectedInstanceId: trialId,
        });
        let checked: ReturnType<typeof compileRuleRejection> | undefined;
        let status: number;
        let assertions: Record<string, unknown>;
        if (typeof rule !== 'string' && 'example' in rule) {
          checked = compileRuleRejection(rule, source, call);
          ({ status, assertions } = checked);
        } else {
          const expected =
            typeof rule === 'string'
              ? derivedNegativeContract(rule)
              : rule.problem;
          const { code } = expected;
          status = expected.status;
          if (
            call.ok ||
            call.status !== status ||
            call.code !== code ||
            !step.route.responses.some((response) => response.status === status)
          )
            return;
          const field =
            rule === 'input.missing_required' ||
            rule === 'input.forbidden_field'
              ? fieldProblem(key, code)
              : undefined;
          assertions = {
            ...problemAssertions(expected),
            ...(field && {
              '$.errors[0].pointer': field.pointer,
              '$.errors[0].code': code,
            }),
            ...(typeof rule === 'object' && rule.assertions),
          };
          const response = problemBody(
            call.status,
            call.code,
            step.route.path,
            {
              failedRuleRef: call.failedRuleRef,
              capabilityRef: call.capabilityRef,
              detail: call.message,
              errors: field && [field],
            },
          );
          for (const [path, expected] of Object.entries(assertions))
            if (!equalJsonData(readResponsePath(response, path), expected))
              return;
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
              ...base.ancestors(id).map((fact) => fact.instanceId),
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
          if (
            new Set(producers.map((prior) => ids.get(prior.ref))).size !== 1
          ) {
            if (typeof rule !== 'string' && 'example' in rule)
              compilerFail(
                `${rule.ruleRef}/${rule.example.id}`,
                `cannot bind path parameter '${name}'`,
              );
            return;
          }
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
        const id =
          checked?.id ?? `${flow.id}__neg__${stepSlug}__${ruleSlug}${suffix}`;
        const negative: AcceptanceStep = {
          ref: `${id}#reject`,
          ...(source.provenance && {
            provenance: { ...source.provenance, purpose: 'negative' },
          }),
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
          origin: checked ? 'rule_counterexample' : 'derived',
          storyKind: flow.storyKind,
          tier: checked ? 'rule_counterexample' : 'derived_negative',
          parentFlowId: flow.id,
          ...(derivedRule
            ? {
                derivation: {
                  rule: derivedRule,
                  sourceFlowId: flow.id,
                  sourceStepRef: source.ref,
                  distinguishingKey: key,
                },
              }
            : { counterexample: checked!.counterexample }),
          ...(flow.tags && { tags: [...flow.tags] }),
          domainSeeds,
          steps: [...prefix, negative],
        });
      }
      const examples = byRef.get(source.ref);
      for (const item of examples ?? []) {
        const { ruleRef, example } = item;
        const dependencies = item.dependencies ?? source.dependencies;
        const unknown = dependencies.find((ref) => !ids.has(ref));
        if (unknown)
          compilerFail(
            `${ruleRef}/${example.id}`,
            `unknown preceding dependency '${unknown}'`,
          );
        const parameters =
          example.basedOn === undefined ? source.parameters : {};
        candidate(
          item,
          example.id,
          {
            ...source,
            dependencies,
            parameters,
            inputs: { ...source.inputs, ...example.inputs },
          },
          item.prefixLength ?? index,
        );
      }
      byRef.delete(source.ref);
      for (const capability of route.capabilities) {
        for (const error of capability.errors) {
          const key = `${capability.roleKey}.${capability.operation}`;
          candidate(
            {
              problem: {
                status: error.httpStatus,
                code: 'capability.rejected',
              },
              assertions: {
                '$.capabilityRef.roleRef': capability.roleRef,
                '$.capabilityRef.operation': capability.operation,
                '$.capabilityRef.errorCode': error.code,
                '$.capabilityRef.retryable': error.retryable,
              },
            },
            `${key}.${error.code}`,
            {
              ...source,
              capabilityResults: {
                ...source.capabilityResults,
                [key]: { ok: false, errorCode: error.code },
              },
            },
            index,
          );
        }
      }
      const causalRequests = new Map(
        (recordDeadlineSkip || pending(route, 'state.deadline_expired')
          ? parents(source)
          : []
        )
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
        if (!isTimestampText(due)) continue;
        if (recordDeadlineSkip) {
          recordDeadlineSkip(flow.id, source.ref);
          break;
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
      const forbidden =
        representative &&
        pending(route, 'input.forbidden_field', representative.name)
          ? representative
          : undefined;
      // These defenses run only after a successful authored write. Keep its
      // earlier prefix when there are still candidates to verify against it.
      const next =
        probeRole || required || forbidden ? runtime.fork() : runtime;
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
      if (forbidden)
        candidate(
          'input.forbidden_field',
          forbidden.name,
          {
            ...source,
            inputs: { ...source.inputs, [forbidden.name]: 'forged-value' },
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
    if (partialStoryIds.has(flow.id)) continue;
    for (const [ref, group] of byRef) {
      const { ruleRef, example } = group[0]!;
      compilerFail(
        `${ruleRef}/${example.id}`,
        `no executable POST step at '${ref}'`,
      );
    }
  }
  return derived;
}
