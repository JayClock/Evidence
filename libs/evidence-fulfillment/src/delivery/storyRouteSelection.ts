import type { DomainModelDocument } from '@evidence/schema';
import type { ResolvedStoryStep } from '@evidence/model-core';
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
  | 'channelBasisRef'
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
  const commands = new Map<string, T[]>();
  const details = new Map<string, T[]>();
  for (const route of routes) {
    if (!evidence.has(route.entityRef)) continue;
    const byEntity = route.method === 'POST' ? commands : details;
    if (byEntity === details && route.path !== route.itemPath) continue;
    const group = byEntity.get(route.entityRef) ?? [];
    group.push(route);
    byEntity.set(route.entityRef, group);
  }
  return { commands, details };
}

export function selectStepRoute<T extends StoryRoute>(
  step: {
    basedOn: readonly string[];
    pathParameters?: ResolvedStoryStep['pathParameters'];
  },
  candidates: readonly T[],
  preceding: ReadonlyMap<string, string>,
  parentsOf?: (ref: string) => readonly string[],
): readonly T[] {
  const branches = candidates.filter((route) => route.breachBranch);
  if (branches.length) {
    const causes = [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ];
    const pending = new Set(causes);
    const targets = new Set(
      branches.map((route) => route.breachBranch!.breachedRequestRef),
    );
    const requests = new Set<string>();
    for (const ref of pending) {
      const entity = preceding.get(ref);
      if (entity && targets.has(entity)) requests.add(entity);
      else for (const parent of parentsOf?.(ref) ?? []) pending.add(parent);
    }
    return branches.filter((route) =>
      requests.has(route.breachBranch!.breachedRequestRef),
    );
  }
  const causes = new Set(
    [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ].map((ref) => preceding.get(ref)),
  );
  const selected = candidates.filter(
    ({ channelBasisRef }) =>
      channelBasisRef !== undefined && causes.has(channelBasisRef),
  );
  return selected.length
    ? selected
    : candidates.filter(({ channelBasisRef }) => channelBasisRef === undefined);
}
