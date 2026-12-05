import { current, isDraft } from 'immer';
import type {
  DomainModelDocument,
  StoryStepAST,
} from '@evidence-poc/evidence-schema';
import type { RouteAddress } from '../delivery/routeAddressing.js';
import {
  indexStoryRoutes,
  selectStepRoute,
} from '../delivery/storyRouteSelection.js';
import {
  resolveStoryFixtures,
  resolveStorySteps,
} from '../trace/storyResolver.js';

type Captures = NonNullable<StoryStepAST['pathParameters']>;

/** Map actual URI parameters only. An entrance can also describe a different canonical itemPath. */
function pathParametersOf(route: RouteAddress) {
  return Object.entries(route.parameterEntityRefs).filter(([name]) =>
    route.path.includes(`{${name}}`),
  );
}

function parameterChanges(before: RouteAddress, after: RouteAddress) {
  const namesByEntity = new Map(
    pathParametersOf(after).map(([name, ref]) => [ref, name]),
  );
  return new Map(
    pathParametersOf(before).map(([name, ref]) => [
      name,
      namesByEntity.get(ref) ?? name,
    ]),
  );
}

export function migrateStoryPathParameters(
  draft: DomainModelDocument,
  before: RouteAddress[],
  after: RouteAddress[],
) {
  const byId = new Map(after.map((route) => [route.id, route]));
  const domainDetails = new Map(
    before
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map((route) => [route.entityRef, route]),
  );
  const changes = new Map(
    before.map((route) => [
      route.id,
      parameterChanges(route, byId.get(route.id)!),
    ]),
  );
  const { commands, details } = indexStoryRoutes(draft, before);
  function migrate(
    source: { pathParameters?: Captures },
    routes: readonly RouteAddress[],
  ) {
    if (!source.pathParameters || !routes.length) return;
    const entries = Object.entries(source.pathParameters);
    const moves = new Map<string, string>();
    for (const [name] of entries) {
      const names = new Set(
        routes
          .map(({ id }) => changes.get(id)?.get(name))
          .filter((key) => key !== undefined),
      );
      const [next] = names;
      if (names.size === 1 && next !== undefined && next !== name)
        moves.set(name, next);
    }
    // Withhold only moves that would overwrite a capture. A blocked move can in turn
    // occupy another destination; swaps and independent moves are still safe.
    while (moves.size) {
      const occupied = new Set<string>();
      const conflicts = new Set<string>();
      for (const [name] of entries) {
        const target = moves.get(name) ?? name;
        if (occupied.has(target)) conflicts.add(target);
        occupied.add(target);
      }
      if (!conflicts.size) {
        source.pathParameters = Object.fromEntries(
          entries.map(([name, capture]) => [moves.get(name) ?? name, capture]),
        );
        return;
      }
      for (const [name, target] of moves) {
        if (conflicts.has(target)) moves.delete(name);
      }
    }
  }
  // The resolver clones and canonicalizes the lineage. Only write back to authored sources.
  const model = {
    ...draft,
    stories: isDraft(draft.stories) ? current(draft.stories) : draft.stories,
  };
  for (const story of draft.stories) {
    const fixtures = new Map(
      story.fixtures?.filter((f) => f.pathParameters).map((f) => [f.id, f]),
    );
    const steps = new Map(
      story.steps.filter((s) => s.pathParameters).map((s) => [s.id, s]),
    );
    if (!fixtures.size && !steps.size) continue;
    const preceding = new Map<string, string>();
    for (const fixture of resolveStoryFixtures(model, story.id)) {
      const local = !fixture.inherited && fixtures.get(fixture.id);
      const route = domainDetails.get(fixture.workObjectRef);
      if (local && route) migrate(local, [route]);
      preceding.set(fixture.ref, fixture.workObjectRef);
    }
    for (const step of resolveStorySteps(model, story.id)) {
      const local = !step.inherited && steps.get(step.id);
      if (local) {
        const candidates =
          (step.expectedStatus === 200 ? details : commands).get(
            step.workObjectRef,
          ) ?? [];
        const matches = selectStepRoute(step, candidates, preceding);
        migrate(local, matches.length ? matches : candidates);
      }
      preceding.set(step.ref, step.workObjectRef);
    }
  }
}
