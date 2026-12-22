import { rehearseAggregate } from '@evidence/fulfillment';
import {
  equalJsonData,
  type AggregateStory,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  requirementsOf,
  type createHypermediaNavigation,
} from './hypermediaRequirements.js';
import { rootEntries, type DeliveryRoute } from '@evidence/api/delivery';
import { compilerFail } from './storyCompiler.js';
import { bindCompiledExample } from './compiledExamples.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  CompiledExample,
} from './types.js';

export function compileDomainStory(
  model: DomainModelDocument,
  story: AggregateStory,
  routes: readonly DeliveryRoute[],
  schemaOf: (key: string) => string | undefined,
) {
  const trace = rehearseAggregate(model, story);
  const routesById = new Map<string, DeliveryRoute>();
  for (const route of routes)
    if (!routesById.has(route.id)) routesById.set(route.id, route);
  const entitiesByStep = new Map(
    story.steps.map(({ id, entityRef }) => [id, entityRef]),
  );
  const ref = (id: string) => `${story.id}#${id}`;
  const variable = (id: string) => `domain_${ref(id)}`;
  const steps = trace.map(
    ({ step, ancestors, result, ifMatchStepId }, index): AcceptanceStep => {
      const route =
        routesById.get(`route.${step.operation}.${step.entityRef}`) ??
        compilerFail(ref(step.id), 'Missing selected domain operation');
      const parameters: Record<string, string> = {};
      for (const [, name] of route.path.matchAll(/\{([^{}]+)\}/g)) {
        const source = ancestors.find(
          (id) => entitiesByStep.get(id) === route.parameterEntityRefs[name!],
        );
        if (!source)
          return compilerFail(
            ref(step.id),
            `Unresolved domain parameter ${name}`,
          );
        parameters[name!] = variable(source);
      }
      const create = step.operation === 'create';
      const represented = result.status !== 204;
      const assertions = Object.fromEntries(
        Object.entries(result.values).map(([key, value]) => [
          `$[${JSON.stringify(key)}]`,
          value,
        ]),
      );
      const refs = [
        step.parentStepRef,
        step.targetStepRef,
        trace[index]!.previousStepId,
      ].flatMap((id) => (id ? [ref(id)] : []));
      return {
        ref: ref(step.id),
        provenance: { kind: 'aggregate', storyId: story.id, stepRef: step.id },
        stepKind: step.operation === 'read' ? 'aggregate_read' : 'domain_write',
        contextRef: story.contextRef,
        route,
        navigation: { kind: 'entry', path: route.path },
        dependencies: [...new Set(refs)],
        parameters,
        actingRoleRef: step.actingRoleRef,
        actorSlot: step.actorSlot,
        ...(route.requiresAuth === false &&
          step.operation === 'read' && { omitAuth: true }),
        asOf:
          step.asOf ??
          new Date(Date.UTC(2000, 0, 1, 0, 0, index)).toISOString(),
        status: result.status,
        inputs: step.values ?? {},
        assertions: { ...assertions, ...step.expect },
        captures: create ? { [variable(step.id)]: '$.id' } : {},
        ...(create &&
          route.shape === 'singleton' && { singletonLocation: true }),
        ...(create && { requiresLocation: true, generatedId: result.id }),
        ...(ifMatchStepId && { ifMatchFrom: ref(ifMatchStepId) }),
        ...(represented && { responseSchemaRef: schemaOf(route.entityKey) }),
        requiredLinkRels: represented ? ['self'] : [],
      };
    },
  );
  const flow: AcceptanceFlow = {
    id: story.id,
    origin: 'authored',
    primaryContextRef: story.contextRef,
    storyKind: 'primary',
    tier: 'happy',
    tags: story.tags,
    domainSeeds: [],
    steps,
  };
  return { story, flow, trace };
}
export type CompiledDomainStory = ReturnType<typeof compileDomainStory>;

/** In a journey the created IDs replace matching fixture identities. Keep the
 * original concrete URI so a scoped business run can use its own seed data. */
export function prependDomainStories(
  flow: AcceptanceFlow,
  prerequisites: CompiledDomainStory[],
  examples: Map<string, CompiledExample>,
) {
  const prefix = prerequisites.flatMap(({ flow }) =>
    structuredClone(flow.steps),
  );
  const prefixByRef = new Map(prefix.map((step) => [step.ref, step]));
  // Match the final representation of each live instance, within its own
  // parent, so two columns with different chapters cannot exchange IDs.
  const created = prerequisites.flatMap(({ story, trace }) => {
    const finalByInstance = new Map<string, (typeof trace)[number]>();
    const lastWriteByRoot = new Map<string, string>();
    const deleted = new Set<string>();
    for (const event of trace) {
      const { operation, id } = event.step;
      const instance = operation === 'create' ? id : event.ancestors.at(-1);
      if (instance !== undefined) {
        finalByInstance.set(instance, event);
        if (operation === 'delete') deleted.add(instance);
      }
      if (operation !== 'read') lastWriteByRoot.set(event.root, id);
    }
    return trace.flatMap((event) => {
      if (event.step.operation !== 'create') return [];
      const ref = (id: string) => `${story.id}#${id}`;
      if (
        deleted.has(event.step.id) ||
        event.ancestors.some((id) => deleted.has(id))
      )
        return [];
      return [
        {
          step: prefixByRef.get(ref(event.step.id))!,
          values: finalByInstance.get(event.step.id)!.result.values,
          latest: ref(lastWriteByRoot.get(event.root)!),
          ancestors: event.ancestors.map(ref),
          storyId: story.id,
        },
      ];
    });
  });
  const matched = new Map<string, (typeof created)[number]>();
  for (const seed of flow.domainSeeds) {
    const parents = seed.dependsOn.flatMap(
      (ref) => matched.get(ref)?.step.ref ?? [],
    );
    const candidates = created.filter(
      (item) =>
        item.step.route.entityRef === seed.entityRef &&
        parents.every((parent) => item.ancestors.includes(parent)),
    );
    if (!candidates.length) continue;
    const options =
      candidates.length === 1
        ? candidates
        : candidates.filter((item) =>
            Object.entries(seed.values).every(
              ([key, value]) =>
                key === 'id' || equalJsonData(value, item.values[key]),
            ),
          );
    if (options.length !== 1)
      return compilerFail(seed.ref, 'Ambiguous domain story fixture');
    const selected = options[0]!;
    matched.set(seed.ref, selected);
    if (typeof seed.values.id === 'string') {
      const old = selected.step.generatedId!;
      for (const step of prefix)
        if (
          step.ref.startsWith(`${selected.storyId}#`) &&
          step.assertions['$["id"]'] === old
        ) {
          step.assertions['$["id"]'] = seed.values.id;
          if (step.exampleRef)
            bindCompiledExample(examples, step, {
              ...examples.get(step.exampleRef)!.value,
              id: seed.values.id,
            });
        }
      selected.step.generatedId = seed.values.id;
    }
  }
  for (const read of flow.steps) {
    const source = matched.get(read.ref);
    if (
      read.stepKind !== 'domain_read' ||
      read.navigation.kind !== 'entry' ||
      !source
    )
      continue;
    read.seedFallbackPath = read.navigation.path;
    read.navigation.path = read.route.path;
    read.parameters = { ...source.step.parameters };
    for (const [, name] of read.route.path.matchAll(/\{([^{}]+)\}/g)) {
      if (read.route.parameterEntityRefs[name!] === source.step.route.entityRef)
        read.parameters[name!] = Object.keys(source.step.captures)[0]!;
      if (!read.parameters[name!])
        return compilerFail(read.ref, 'Incomplete domain story prerequisite');
    }
    read.dependencies = [...new Set([...read.dependencies, source.latest])];
  }
  flow.steps.unshift(...prefix);
}

/** Add discovery after negative probes so the aggregate trace retains one event per command. */
export function followDomainActions(
  flow: AcceptanceFlow,
  routes: readonly DeliveryRoute[],
  navigationOf: ReturnType<typeof createHypermediaNavigation>,
) {
  const entries = rootEntries(routes);
  const output: AcceptanceStep[] = [];
  const byRef = new Map(flow.steps.map((s) => [s.ref, s]));
  const rejectsAccess =
    flow.derivation?.rule === 'auth.foreign_instance' ||
    flow.derivation?.rule === 'auth.forbidden_role';
  for (const step of flow.steps) {
    const target = step.route;
    const denied = step.status >= 400 && rejectsAccess;
    if (!target.domainWrite || (step.status >= 400 && !denied)) {
      output.push(step);
      continue;
    }
    const root = !target.domainWrite.requiresIfMatch;
    const parent = root
      ? undefined
      : step.dependencies
          .map((ref) => byRef.get(ref))
          .find(
            (s) =>
              s &&
              (target.method === 'POST'
                ? s.route.entityRef !== target.entityRef
                : s.route.entityRef === target.entityRef) &&
              navigationOf(s.route.id).affordances.some(
                (a) => a.targetRouteId === target.id,
              ),
          );
    const source = root
      ? undefined
      : routes.find(
          (r) =>
            r.id ===
            `route.read.${parent?.route.entityRef ?? target.entityRef}`,
        );
    const action = source
      ? navigationOf(source.id).affordances.find(
          (a) => a.targetRouteId === target.id,
        )
      : undefined;
    const rel = root
      ? entries.find((e) => e.route.id === target.id)?.rel
      : action?.rel;
    if (!rel || (root && target.hypermedia?.exposeApiRoot === false)) {
      output.push(step);
      continue;
    }
    const ref = `${step.ref}-discover`;
    // Even on a public representation, action links depend on the command actor.
    const discovery: DeliveryRoute = source
      ? { ...source, requiresAuth: target.requiresAuth }
      : {
          ...target,
          id: 'api.root',
          method: 'GET',
          operationId: 'getApiRoot',
          domainWrite: undefined,
          path: '/',
          itemPath: '/',
          cacheContract: undefined,
          parameterEntityRefs: {},
          responseShape: 'item',
        };
    const parameters = Object.fromEntries(
      Object.entries(step.parameters).filter(([key]) =>
        discovery.path.includes(`{${key}}`),
      ),
    );
    const requirements = requirementsOf(
      { links: [], affordances: !denied && action ? [action] : [] },
      action ? [action] : [],
    );
    output.push({
      ref,
      ...(step.provenance && {
        provenance: { ...step.provenance, purpose: 'discovery' },
      }),
      route: discovery,
      contextRef: step.contextRef,
      navigation: { kind: 'entry', path: discovery.path },
      dependencies: step.dependencies,
      actingRoleRef: step.actingRoleRef,
      actorSlot: step.actorSlot,
      asOf: step.asOf,
      status: 200,
      parameters,
      captures: {},
      inputs: {},
      assertions: {},
      ...(source && { stepKind: 'aggregate_read' as const }),
      ...requirements,
      ...(root && {
        requiredLinkRels: denied ? ['self'] : ['self', rel],
        ...(denied && { forbiddenLinkRels: [rel] }),
      }),
    });
    if (!denied)
      step.navigation = { kind: 'follow-hal', fromStepRef: ref, rel };
    step.dependencies = [...step.dependencies, ref];
    if (!root) step.ifMatchFrom = ref;
    output.push(step);
  }
  flow.steps = output;
}
