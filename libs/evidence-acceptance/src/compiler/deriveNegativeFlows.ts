import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  createFulfillmentRuntime,
  storyStepInstanceId,
} from '@evidence-poc/evidence-model-core';
import {
  compareText,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import { domainSeedResourceId } from '../pathValues.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  DerivedFlowMeta,
} from './types.js';

type Rule = DerivedFlowMeta['rule'];

const expectations = {
  'auth.forbidden_role': [403, 'role.forbidden'],
  'input.missing_required': [422, 'input.invalid'],
  'input.forbidden_field': [422, 'input.forbiddenField'],
  'state.duplicate_singleton': [409, 'state.conflict'],
  'state.breach_not_open': [409, 'state.conflict'],
} as const;

const signature = (route: DeliveryRoute, rule: Rule, key: string) =>
  JSON.stringify([route.id, ...expectations[rule], key]);

const singleton = (route: DeliveryRoute) =>
  route.shape === 'singleton' &&
  ['request', 'compensate', 'confirm'].includes(route.purpose);

function authoredCoverage(flows: readonly AcceptanceFlow[]) {
  const covered = new Set<string>();
  for (const flow of flows) {
    for (const [index, step] of flow.steps.entries()) {
      const { route, status, inputs } = step;
      if (route.method !== 'POST' || status < 400) continue;
      const code = step.assertions['$.code'] ?? step.assertions['$["code"]'];
      if (status === 403 && code === 'role.forbidden')
        covered.add(
          signature(route, 'auth.forbidden_role', step.actingRoleRef),
        );
      if (status === 422 && code === 'input.invalid') {
        const missing = route.fields.filter(
          (field) => field.required && !Object.hasOwn(inputs, field.name),
        );
        if (missing.length === 1)
          covered.add(
            signature(route, 'input.missing_required', missing[0]!.name),
          );
      }
      if (status === 422 && code === 'input.forbiddenField')
        for (const field of [
          ...route.serviceIds,
          ...route.stamped,
          ...route.derived,
        ])
          if (Object.hasOwn(inputs, field.name))
            covered.add(signature(route, 'input.forbidden_field', field.name));
      if (status === 409 && code === 'state.conflict') {
        if (
          singleton(route) &&
          flow.steps
            .slice(0, index)
            .some(
              (prior) =>
                prior.route.id === route.id &&
                prior.status < 400 &&
                JSON.stringify([...prior.dependencies].sort(compareText)) ===
                  JSON.stringify([...step.dependencies].sort(compareText)),
            )
        )
          covered.add(
            signature(route, 'state.duplicate_singleton', route.entityRef),
          );
        if (route.breachBranch)
          covered.add(
            signature(
              route,
              'state.breach_not_open',
              route.breachBranch.breachedRequestRef,
            ),
          );
      }
    }
  }
  return covered;
}

function slug(text: string): string {
  return encodeURIComponent(text);
}

/** Replay authored facts once, then fork the runtime for each candidate rejection. */
export function deriveNegativeFlows(
  model: DomainModelDocument,
  authored: readonly AcceptanceFlow[],
  routes: readonly DeliveryRoute[],
): AcceptanceFlow[] {
  const covered = authoredCoverage(authored);
  const positive = new Set(
    model.stories
      .filter((story) => story.kind !== 'negative')
      .map(({ id }) => id),
  );
  const derived: AcceptanceFlow[] = [];
  const positiveSteps = authored.flatMap(({ steps }) =>
    steps.filter(({ status }) => status < 400),
  );
  for (const flow of authored) {
    if (!positive.has(flow.id)) continue;
    let runtime = createFulfillmentRuntime(model, {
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
      actingRoleRef: step.actingRoleRef,
      asOf: step.asOf,
      callerInputs: step.inputs,
      parentInstanceIds: parents(step),
      injectedCapabilityResults: step.capabilityResults,
    });
    for (const [index, source] of flow.steps.entries()) {
      if (source.status >= 400) break;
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
        rule: Rule,
        key: string,
        step: AcceptanceStep,
        prefixLength: number,
      ) {
        const [status, code] = expectations[rule];
        if (
          !step.route.responses.some(
            (response) => response.status === status,
          ) ||
          covered.has(signature(step.route, rule, key))
        )
          return;
        // A replay must conflict because of business state, not because the
        // synthetic identity happens to match a previously emitted fact.
        let trialId = storyStepInstanceId(`${flow.id}#derived`, {});
        while (runtime.get(trialId)) trialId += '-next';
        const call = runtime
          .fork()
          .dispatch({ ...command(step), injectedInstanceId: trialId });
        if (call.ok || call.status !== status || call.code !== code) return;
        const prefix = structuredClone(flow.steps.slice(0, prefixLength));
        const domainSeeds = structuredClone(flow.domainSeeds);
        const refs = new Set(prefix.map(({ ref }) => ref));
        for (const prior of prefix)
          if (prior.asyncPoll)
            prior.asyncPoll = {
              ...prior.asyncPoll,
              results: prior.asyncPoll.results.filter(({ afterStepRef }) =>
                refs.has(afterStepRef),
              ),
            };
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
          if (producers.length !== 1) return;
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
        const ruleSlug = rule.replace(/[._]/g, '-');
        const suffix =
          rule === 'state.breach_not_open'
            ? `-${slug(step.route.id)}`
            : rule.startsWith('input.')
              ? `-${slug(key)}`
              : '';
        const id = `${flow.id}__neg__${stepSlug}__${ruleSlug}${suffix}`;
        const derivation = {
          rule,
          sourceFlowId: flow.id,
          sourceStepRef: source.ref,
          distinguishingKey: key,
        };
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
          assertions: { '$.code': code },
          parameters,
          captures: {},
          requiredLinkRels: [],
          ...(step.capabilityResults && {
            capabilityResults: structuredClone(step.capabilityResults),
          }),
        };
        derived.push({
          id,
          origin: 'derived',
          derivation,
          tags: [
            ...new Set([
              ...(flow.tags ?? []),
              'origin:derived',
              `negative:${rule.split('.')[0]}`,
            ]),
          ].sort(compareText),
          domainSeeds,
          steps: [...prefix, negative],
        });
      }
      const id =
        source.generatedId ??
        storyStepInstanceId(source.ref, { id: source.assertions['$["id"]'] });
      const next = runtime.fork();
      const call = next.dispatch({
        ...command(source),
        injectedInstanceId: id,
      });
      if (!call.ok) break;
      const allowed = new Set([
        ...route.allowedPartyRoleRefs,
        ...(route.allowedCallbackRoleRefs ?? []),
      ]);
      const role =
        model.entities
          .filter(
            (entity) =>
              entity.category === 'role' &&
              entity.kind === 'party' &&
              entity.contextRef === route.contextRef &&
              !allowed.has(entity.id),
          )
          .sort((a, b) => compareText(a.id, b.id))[0]?.id ??
        'role.unauthorized';
      candidate(
        'auth.forbidden_role',
        role,
        { ...source, actingRoleRef: role },
        index,
      );
      for (const field of route.fields
        .filter((field) => field.required)
        .sort((a, b) => compareText(a.name, b.name))) {
        const inputs = { ...source.inputs };
        delete inputs[field.name];
        candidate(
          'input.missing_required',
          field.name,
          { ...source, inputs },
          index,
        );
      }
      const forbidden = [
        ...route.serviceIds,
        ...route.stamped,
        ...route.derived,
      ][0];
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
      if (runtime.get(call.instance.instanceId)?.requestState !== 'open')
        continue;
      for (const branch of routes.filter(
        (route) =>
          route.method === 'POST' &&
          route.breachBranch?.breachedRequestRef === source.route.entityRef,
      )) {
        const example = positiveSteps.find(
          (step) => step.route.id === branch.id,
        );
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
  return derived.sort((a, b) => compareText(a.id, b.id));
}
