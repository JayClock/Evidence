import { current, isDraft } from 'immer';
import type {
  DomainModelDocument,
  StoryStepAST,
} from '@evidence-poc/evidence-schema';
import type { RouteAddress } from '../delivery/routeAddressing.js';
import {
  indexStoryRoutes,
  selectFixtureRoute,
  selectStepRoute,
} from '../delivery/storyRouteSelection.js';
import {
  resolveStoryFixtures,
  resolveStorySteps,
} from '../trace/storyResolver.js';

type Captures = NonNullable<StoryStepAST['pathParameters']>;

/** Map actual URI parameters only. An entrance can also describe a different canonical itemPath. */
function parameterChanges(before: RouteAddress, after: RouteAddress) {
  const namesByEntity = new Map(
    Array.from(after.path.matchAll(/\{([^}]+)\}/g), ([, name]) => [
      after.parameterEntityRefs[name!],
      name!,
    ]),
  );
  const changes = new Map<string, string>();
  for (const [, name] of before.path.matchAll(/\{([^}]+)\}/g)) {
    const next = namesByEntity.get(before.parameterEntityRefs[name!]);
    if (next !== undefined) changes.set(name!, next);
  }
  return changes;
}

export function migrateStoryPathParameters(
  draft: DomainModelDocument,
  before: RouteAddress[],
  after: RouteAddress[],
) {
  const byId = new Map(after.map((route) => [route.id, route]));
  const changes = new Map(
    before.map((route) => [
      route.id,
      parameterChanges(route, byId.get(route.id)!),
    ]),
  );
  const { registrations, commands, details } = indexStoryRoutes(draft, before);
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
      if (names.size === 1 && next !== name) moves.set(name, next!);
    }
    if (!moves.size) return;
    // Preserve every authored capture if a stale or ambiguous key occupies its destination.
    const renamed = entries.map(
      ([name, capture]) => [moves.get(name) ?? name, capture] as const,
    );
    if (new Set(renamed.map(([name]) => name)).size === entries.length)
      source.pathParameters = Object.fromEntries(renamed);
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
      const route = selectFixtureRoute(fixture.workObjectRef, registrations);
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
