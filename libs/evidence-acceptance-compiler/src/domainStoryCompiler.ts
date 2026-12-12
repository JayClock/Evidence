import { rehearseAggregate } from '@evidence/fulfillment';
import type { AggregateStory, DomainModelDocument } from '@evidence/schema';
import type { DeliveryRoute } from '@evidence/api/delivery';
import { compilerFail } from './storyCompiler.js';
import type { AcceptanceFlow, AcceptanceStep } from './types.js';

export function compileDomainStory(
  model: DomainModelDocument,
  story: AggregateStory,
  routes: readonly DeliveryRoute[],
  schemaOf: (key: string) => string | undefined,
) {
  const trace = rehearseAggregate(model, story);
  const ref = (id: string) => `${story.id}#${id}`;
  const variable = (id: string) => `domain_${ref(id)}`;
  const steps = trace.map(
    ({ step, ancestors, result, ifMatchStepId }, index): AcceptanceStep => {
      const route =
        routes.find(
          (route) => route.id === `route.${step.operation}.${step.entityRef}`,
        ) ?? compilerFail(ref(step.id), 'Missing selected domain operation');
      const parameters: Record<string, string> = {};
      for (const [, name] of route.path.matchAll(/\{([^{}]+)\}/g)) {
        const source = ancestors.find(
          (id) =>
            story.steps.find((s) => s.id === id)?.entityRef ===
            route.parameterEntityRefs[name!],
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
        ifMatchStepId,
      ].flatMap((id) => (id ? [ref(id)] : []));
      return {
        ref: ref(step.id),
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
) {
  const prefix = prerequisites.flatMap(({ flow }) =>
    structuredClone(flow.steps),
  );
  const matched = new Map<string, AcceptanceStep>();
  for (const seed of flow.domainSeeds) {
    const creates = prefix.filter(
      (step) => step.route.entityRef === seed.entityRef && step.generatedId,
    );
    if (!creates.length) continue;
    const create =
      creates.length === 1
        ? creates[0]
        : creates.find((step) =>
            Object.entries(step.inputs).every(
              ([key, value]) => value === seed.values[key],
            ),
          );
    if (!create)
      return compilerFail(seed.ref, 'Ambiguous domain story fixture');
    matched.set(seed.ref, create);
    if (typeof seed.values.id === 'string') {
      const old = create.generatedId!;
      for (const step of prefix)
        if (step.assertions['$["id"]'] === old)
          step.assertions['$["id"]'] = seed.values.id;
      create.generatedId = seed.values.id;
    }
  }
  for (const read of flow.steps) {
    if (
      read.stepKind !== 'domain_read' ||
      read.navigation.kind !== 'entry' ||
      !matched.has(read.ref)
    )
      continue;
    read.seedFallbackPath = read.navigation.path;
    read.navigation.path = read.route.path;
    for (const [, name] of read.route.path.matchAll(/\{([^{}]+)\}/g)) {
      const create = [...matched.values()].find(
        (item) =>
          item.route.entityRef === read.route.parameterEntityRefs[name!],
      );
      if (!create)
        return compilerFail(read.ref, 'Incomplete domain story prerequisite');
      read.parameters[name!] = Object.keys(create.captures)[0]!;
    }
    read.dependencies = [...read.dependencies, prefix.at(-1)!.ref];
  }
  flow.steps.unshift(...prefix);
}
