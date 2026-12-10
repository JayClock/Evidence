import {
  indexApiNetwork,
  type ApiNetwork,
  type HypermediaGraph,
  type HypermediaLink,
} from '@evidence/api/delivery';
import type { HypermediaRequirements } from './types.js';

export function requirementsOf(
  { links, affordances }: HypermediaGraph,
  possibleActions: HypermediaGraph['affordances'] = [],
): HypermediaRequirements {
  const required = new Set([
    'self',
    'curies',
    ...links.map(({ rel }) => rel),
    ...affordances.map(({ rel }) => rel),
  ]);
  const forbiddenLinkRels = [
    ...new Set(possibleActions.map(({ rel }) => rel)),
  ].filter((rel) => !required.has(rel));
  return {
    requiredLinkRels: [...required],
    ...(forbiddenLinkRels.length && { forbiddenLinkRels }),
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
