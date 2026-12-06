import {
  indexApiNetwork,
  type ApiNetwork,
  type HypermediaFormat,
  type HypermediaGraph,
  type HypermediaLink,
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

export function createHypermediaNavigation(
  links: readonly HypermediaLink[],
  network: ApiNetwork,
): (routeId: string) => HypermediaGraph {
  const bySource = new Map<string, HypermediaLink[]>();
  for (const link of links) {
    const group = bySource.get(link.sourceRouteId);
    if (group) group.push(link);
    else bySource.set(link.sourceRouteId, [link]);
  }
  const { outgoing } = indexApiNetwork(network);
  return (id: string): HypermediaGraph => ({
    links: bySource.get(id) ?? [],
    affordances: (outgoing.get(id) ?? []).flatMap(
      ({ affordance }) => affordance ?? [],
    ),
  });
}
