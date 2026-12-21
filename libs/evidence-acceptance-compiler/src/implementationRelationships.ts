import type { DeliveryRoute } from '@evidence/api/delivery';
import { compareText } from '@evidence/schema';
import type { AcceptancePlanStep } from './acceptancePlanSchema.js';
import type { ImplementationOccurrence } from './implementationIdentity.js';
import type { ImplementationOperation } from './implementationSliceSchema.js';
import { domainSeedResourceId } from './pathValues.js';
import type { DomainSeed, SuiteFlow, SuiteStep } from './types.js';

type DependencyStep = Pick<SuiteStep, 'dependencies' | 'navigation'>;

export function visitImplementationInputs<Step extends DependencyStep>(
  roots: Iterable<Step>,
  resolveInput: (ref: string) => Step | undefined,
  additionalInputs?: (step: Step, add: (ref: string) => void) => void,
): void {
  const pending = new Set<string>();
  const add = (ref: string) => {
    pending.add(ref);
  };
  function visit(step: Step) {
    for (const ref of step.dependencies) add(ref);
    if (step.navigation.kind !== 'entry') add(step.navigation.fromStepRef);
    additionalInputs?.(step, add);
  }
  for (const root of roots) visit(root);
  for (const ref of pending) {
    const prior = resolveInput(ref);
    if (prior) visit(prior);
  }
}

export function implementationSeedOf<Seed extends DomainSeed>(
  seed: Seed,
  flowId: string,
) {
  return {
    ...seed,
    flowId,
    instanceId: domainSeedResourceId(seed.ref, seed.values),
  };
}

export function implementationDomainReads(
  routes: readonly DeliveryRoute[],
  contexts: readonly { id: string; kind: string }[],
  seeds: Iterable<Pick<DomainSeed, 'entityRef'>>,
): DeliveryRoute[] {
  const domainContexts = new Set(
    contexts.filter(({ kind }) => kind === 'domain').map(({ id }) => id),
  );
  const seedEntities = new Set(Array.from(seeds, ({ entityRef }) => entityRef));
  return routes.filter(
    ({ method, contextRef, entityRef, exposure }) =>
      method === 'GET' &&
      (domainContexts.has(contextRef) ||
        (exposure === 'internal' && seedEntities.has(entityRef))),
  );
}

export function indexImplementationDetails(
  routes: readonly DeliveryRoute[],
  { legacy = false } = {},
) {
  const byItemPath = Map.groupBy(
    routes.filter(
      ({ method, responseShape, itemPath, path }) =>
        method === 'GET' && responseShape === 'item' && path === itemPath,
    ),
    ({ itemPath }) => itemPath,
  );
  return (route: DeliveryRoute) => {
    const matchingEntity = (byItemPath.get(route.itemPath) ?? []).filter(
      ({ entityRef }) => entityRef === route.entityRef,
    );
    // Preserve the published legacy index's selection order.
    if (legacy) return matchingEntity.at(-1);
    // Writes can enter through another context with extra parameters on that route.
    const candidates = matchingEntity.filter((candidate) => {
      for (const [, name] of candidate.itemPath.matchAll(/\{([^{}]+)\}/g)) {
        const owner = candidate.parameterEntityRefs[name!];
        if (owner === undefined || owner !== route.parameterEntityRefs[name!])
          return false;
      }
      return true;
    });
    const activated = candidates.filter((candidate) =>
      (candidate.activatedByStories ?? []).some((storyId) =>
        (route.activatedByStories ?? []).includes(storyId),
      ),
    );
    return (activated.length ? activated : candidates).sort((a, b) =>
      compareText(a.id, b.id),
    )[0];
  };
}

export function implementationRuleRefs(route: DeliveryRoute) {
  return [
    ...route.rules.map(({ id }) => id),
    ...Object.values(route.operation).flat(),
  ];
}

export function implementationForbiddenFields(
  route: DeliveryRoute,
  order: readonly ('derived' | 'stamped' | 'serviceIds' | 'serviceValues')[] = [
    'derived',
    'stamped',
    'serviceIds',
    'serviceValues',
  ],
): ImplementationOperation['contract']['forbiddenFields'] {
  const fields = new Map(
    order.flatMap((group) =>
      route[group].map(({ name, reason }) => [name, { name, reason }] as const),
    ),
  );
  if (!fields.has('id')) fields.set('id', { name: 'id', reason: 'service-id' });
  return [...fields.values()];
}

export function implementationNegativeSource({
  derivation,
  counterexample,
}: Pick<SuiteFlow, 'derivation' | 'counterexample'>):
  | ImplementationOccurrence
  | undefined {
  const source = derivation ?? counterexample;
  return (
    source && {
      flowId: source.sourceFlowId,
      occurrenceId: source.sourceStepRef,
    }
  );
}

/** Follow resolved captures and parent parameters within one execution flow. */
export function* implementationDetailOccurrences(
  steps: readonly AcceptancePlanStep[],
  writeIndex: number,
  operation: ImplementationOperation | undefined,
): IterableIterator<string> {
  if (!operation?.canonicalReadRouteId) return;
  const write = steps[writeIndex]!;
  const targetParameters = Object.entries(write.route.parameterEntityRefs);
  const latestCapture = new Map<string, number>();
  for (const capture of Object.keys(write.captures))
    latestCapture.set(capture, writeIndex);
  for (let index = writeIndex + 1; index < steps.length; index++) {
    const read = steps[index]!;
    if (
      read.route.id === operation.canonicalReadRouteId &&
      Object.entries(read.route.parameterEntityRefs).every(
        ([name, entityRef]) => {
          const value = read.parameters[name];
          if (value === undefined) return false;
          if (entityRef === write.route.entityRef) {
            if (latestCapture.has(value))
              return latestCapture.get(value) === writeIndex;
            // A write to an existing item may address it with an inherited capture.
            return value === write.parameters[name];
          }
          return !targetParameters.some(
            ([parameter, owner]) =>
              owner === entityRef && write.parameters[parameter] !== value,
          );
        },
      )
    )
      yield read.occurrenceId;
    for (const capture of Object.keys(read.captures))
      latestCapture.set(capture, index);
  }
}
