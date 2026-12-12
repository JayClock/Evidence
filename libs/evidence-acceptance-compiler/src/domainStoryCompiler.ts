import { rehearseAggregate } from '@evidence/fulfillment';
import {
  equalJsonData,
  type AggregateStory,
  type DomainModelDocument,
} from '@evidence/schema';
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
        trace[index]!.previousStepId,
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
) {
  const prefix = prerequisites.flatMap(({ flow }) =>
    structuredClone(flow.steps),
  );
  // Match the final representation of each live instance, within its own
  // parent, so two columns with different chapters cannot exchange IDs.
  const created = prerequisites.flatMap(({ story, trace }) =>
    trace.flatMap((event) => {
      if (event.step.operation !== 'create') return [];
      const ref = (id: string) => `${story.id}#${id}`;
      const final = trace.findLast(
        (item) =>
          item === event ||
          (item.step.operation !== 'create' &&
            item.ancestors.at(-1) === event.step.id),
      )!;
      if (final.step.operation === 'delete') return [];
      const latest = trace.findLast(
        (item) => item.root === event.root && item.step.operation !== 'read',
      )!;
      return [
        {
          step: prefix.find((item) => item.ref === ref(event.step.id))!,
          values: final.result.values,
          latest: ref(latest.step.id),
          ancestors: event.ancestors.map(ref),
          storyId: story.id,
        },
      ];
    }),
  );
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
        )
          step.assertions['$["id"]'] = seed.values.id;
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
