import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { ResolvedStoryStep } from '../trace/storyResolver.js';
import type { RouteAddress } from './routeAddressing.js';

type StoryRoute = Pick<
  RouteAddress,
  | 'id'
  | 'entityRef'
  | 'method'
  | 'purpose'
  | 'path'
  | 'itemPath'
  | 'breachBranch'
>;

export function indexStoryRoutes<T extends StoryRoute>(
  model: DomainModelDocument,
  routes: readonly T[],
) {
  const evidence = new Set(
    model.entities
      .filter(({ category }) => category === 'evidence')
      .map(({ id }) => id),
  );
  const registrations = new Map<string, T[]>();
  const commands = new Map<string, T[]>();
  const details = new Map<string, T[]>();
  for (const route of routes) {
    const byEntity =
      route.purpose === 'register'
        ? registrations
        : route.method === 'POST'
          ? commands
          : details;
    if (byEntity !== registrations && !evidence.has(route.entityRef)) continue;
    if (byEntity === details && route.path !== route.itemPath) continue;
    const group = byEntity.get(route.entityRef) ?? [];
    group.push(route);
    byEntity.set(route.entityRef, group);
  }
  return { registrations, commands, details };
}

export function selectFixtureRoute<T>(
  workObjectRef: string,
  registrations: ReadonlyMap<string, readonly T[]>,
): T | undefined {
  const candidates = registrations.get(workObjectRef);
  return candidates?.length === 1 ? candidates[0] : undefined;
}

export function selectStepRoute<T extends StoryRoute>(
  step: ResolvedStoryStep,
  candidates: readonly T[],
  preceding: ReadonlyMap<string, string>,
): readonly T[] {
  const branches = candidates.filter((route) => route.breachBranch);
  if (branches.length) {
    const causes = [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ];
    const requests = new Set(causes.map((ref) => preceding.get(ref)));
    return branches.filter((route) =>
      requests.has(route.breachBranch!.breachedRequestRef),
    );
  }
  const proposalSignings = new Set(
    step.basedOn.map(
      (ref) => `route.sign-from-${preceding.get(ref)}.${step.workObjectRef}`,
    ),
  );
  const signings = candidates.filter((route) => proposalSignings.has(route.id));
  return signings.length
    ? signings
    : candidates.filter((route) => !route.id.startsWith('route.sign-from-'));
}
