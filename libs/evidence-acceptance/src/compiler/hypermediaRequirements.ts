import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  type DeliveryRoute,
  type HypermediaAffordance,
  type HypermediaFormat,
  type HypermediaGraph,
  type HypermediaLink,
  weaveHypermedia,
} from '@evidence-poc/evidence-api/delivery';
import type { HypermediaRequirements } from './types.js';

export function requirementsOf(
  { links, affordances }: HypermediaGraph,
  format: HypermediaFormat,
): HypermediaRequirements {
  const requiredLinkRels = [
    'self',
    'curies',
    ...new Set(
      links
        .filter(({ rel }) => rel === 'ev:subject' || rel === 'ev:party')
        .map(({ rel }) => rel),
    ),
  ];
  const actions = affordances.filter(({ breachBranch }) => !breachBranch);
  if (format === 'hal')
    return {
      requiredLinkRels: [...requiredLinkRels, ...actions.map(({ rel }) => rel)],
    };
  return {
    requiredLinkRels,
    ...(actions.length > 0 && {
      requiredTemplateKeys: actions.map(({ templateKey }) => templateKey),
    }),
  };
}

function bySource<T extends HypermediaLink | HypermediaAffordance>(
  edges: readonly T[],
) {
  const groups = new Map<string, T[]>();
  for (const edge of edges) {
    const group = groups.get(edge.sourceRouteId) ?? [];
    group.push(edge);
    groups.set(edge.sourceRouteId, group);
  }
  return groups;
}

export function createHypermediaNavigation(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
): (routeId: string) => HypermediaGraph {
  const hypermedia = weaveHypermedia(model, routes);
  const links = bySource(hypermedia.links);
  const affordances = bySource(hypermedia.affordances);
  return (id: string): HypermediaGraph => ({
    links: links.get(id) ?? [],
    affordances: affordances.get(id) ?? [],
  });
}
