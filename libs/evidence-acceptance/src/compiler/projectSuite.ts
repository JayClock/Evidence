import {
  assertValidDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  bindStoryFlowsToRoutes,
  buildDeliveryContract,
  buildDeliveryRoutes,
  compareText,
  hypermediaFormatOf,
  resolveEffectiveRoutes,
  type DeliveryContract,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import { createHypermediaNavigation } from './hypermediaRequirements.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';
import { compilerFail, projectStory } from './storyCompiler.js';
import type { AcceptanceProjection } from './types.js';

/** Compile each selected story with its inherited steps and its own response captures. */
export function projectAcceptanceTests(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[] = resolveEffectiveRoutes(
    model,
    buildDeliveryRoutes(model),
  ).effectiveRoutes,
  storyId?: string,
  contract: DeliveryContract = buildDeliveryContract(model, routes),
  {
    includeDerivedNegative = storyId === undefined,
  }: { includeDerivedNegative?: boolean } = {},
): AcceptanceProjection {
  assertValidDomainModel(model);
  const format = hypermediaFormatOf(contract);
  const candidates = buildDeliveryRoutes(model);
  const navigationOf = createHypermediaNavigation(model, routes);
  const readRoutes = new Map(
    routes
      .filter(
        (route) => route.method === 'GET' && route.path === route.itemPath,
      )
      .map((route) => [route.entityRef, route]),
  );
  if (!model.stories.length)
    compilerFail(model.manifest.id, 'no domain stories');
  const bound = bindStoryFlowsToRoutes(model, routes);
  // Resolve gaps against every candidate so an invalid actor or branch keeps its modeling diagnostic.
  if (bound.some((flow) => flow.steps.some((step) => !step.route))) {
    const full = bindStoryFlowsToRoutes(model, candidates);
    const reasons = new Map(
      full.flatMap((flow) =>
        flow.steps.map((step) => [step.ref, step.bindingError] as const),
      ),
    );
    for (const flow of bound)
      for (const step of flow.steps) {
        const reason = reasons.get(step.ref);
        if (!step.route && reason) step.bindingError = reason;
      }
  }
  const seedRoutes = new Map(
    candidates
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map((route) => [
        route.entityRef,
        readRoutes.get(route.entityRef) ?? route,
      ]),
  );
  const selected =
    storyId === undefined
      ? bound
      : bound.filter((flow) => flow.storyId === storyId);
  if (!selected.length) compilerFail(storyId!, 'unknown story');
  const tags = new Map(model.stories.map((story) => [story.id, story.tags]));
  const flows = selected
    .sort((a, b) => compareText(a.storyId, b.storyId))
    .map((flow) =>
      projectStory(
        model,
        flow,
        tags.get(flow.storyId),
        contract,
        navigationOf,
        readRoutes,
        seedRoutes,
        format,
      ),
    );
  if (includeDerivedNegative)
    flows.push(...deriveNegativeFlows(model, flows, routes));
  flows.sort((a, b) => compareText(a.id, b.id));
  return { modelId: model.manifest.id, hypermediaFormat: format, flows };
}
