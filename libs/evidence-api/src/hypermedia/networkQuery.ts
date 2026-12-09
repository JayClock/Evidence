import {
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkNode,
} from './network.js';
import type { HypermediaAffordance } from './format.js';
import type { DeliveryBreachBranch } from '../projection/routes.js';

export interface ApiNetworkQuery {
  readonly routeId?: string;
  readonly roleRef: string;
}

interface NetworkAddress {
  readonly routeId: string;
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly pathParameters: readonly string[];
}

export type ApiNetworkQueryResult =
  | { readonly entrypoints: readonly NetworkAddress[] }
  | { readonly routeId: string; readonly status: 'unavailable' }
  | {
      readonly route: NetworkAddress;
      readonly links: readonly (NetworkAddress & { readonly rel: string })[];
      readonly affordances: readonly {
        readonly routeId: string;
        readonly rel: string;
        readonly actionKey: string;
        readonly pathParameters: readonly string[];
        readonly title: string;
        readonly method: 'POST';
        readonly target: string;
        readonly contentType: HypermediaAffordance['contentType'];
        readonly properties: HypermediaAffordance['properties'];
        readonly breachBranch?: DeliveryBreachBranch;
      }[];
    };

function address(node: ApiNetworkNode | undefined): NetworkAddress | undefined {
  if (node?.kind !== 'route' || node.pruned || !node.method || !node.path)
    return;
  return {
    routeId: node.id,
    method: node.method,
    path: node.path,
    pathParameters: [...node.path.matchAll(/\{([^{}]+)\}/gu)].map(
      ([, name]) => name!,
    ),
  };
}

/** Discover modeled actions. Conditional availability and authorization are decided at runtime. */
export function queryApiNetwork(
  network: ApiNetwork,
  { routeId, roleRef }: ApiNetworkQuery,
): ApiNetworkQueryResult {
  const { nodes, outgoing } = indexApiNetwork(network);
  const available = (id: string) => {
    const node = nodes.get(id);
    if (node?.allowedRoleRefs.length && !node.allowedRoleRefs.includes(roleRef))
      return;
    return address(node);
  };
  if (routeId === undefined) {
    return {
      entrypoints: network.entrypoints.flatMap((id) => available(id) ?? []),
    };
  }
  const route = available(routeId);
  if (!route) return { routeId, status: 'unavailable' };
  const links: Extract<
    ApiNetworkQueryResult,
    { route: NetworkAddress }
  >['links'][number][] = [];
  const affordances: Extract<
    ApiNetworkQueryResult,
    { route: NetworkAddress }
  >['affordances'][number][] = [];
  for (const edge of outgoing.get(routeId) ?? []) {
    const targetRoute = available(edge.targetId);
    if (!targetRoute) continue;
    if (!edge.affordance) {
      links.push({ ...targetRoute, rel: edge.rel });
      continue;
    }
    const { actionKey, title, target, contentType, properties, breachBranch } =
      edge.affordance;
    affordances.push({
      routeId: edge.targetId,
      rel: edge.rel,
      actionKey,
      pathParameters: targetRoute.pathParameters,
      title,
      method: 'POST',
      target,
      contentType,
      properties,
      ...(breachBranch && { breachBranch }),
    });
  }
  return { route, links, affordances };
}
