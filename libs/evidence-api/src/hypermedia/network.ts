import {
  isContextEntity,
  isRoleEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import { indexDomainHierarchies } from '@evidence/model-core';
import { allowedCallerRoleRefs } from '../projection/addressing.js';
import type { DeliveryRoute } from '../projection/routes.js';
import type { HypermediaAffordance, HypermediaGraph } from './format.js';

export type ApiNetworkEdgeLayer =
  | 'transition'
  | 'breach'
  | 'navigation'
  | 'reference'
  | 'capability';

export interface ApiNetworkNode {
  readonly id: string;
  readonly kind: 'route' | 'capability';
  readonly entityRef?: string;
  readonly contextRef: string;
  readonly label: string;
  readonly method?: DeliveryRoute['method'];
  readonly path?: string;
  readonly purpose?: DeliveryRoute['purpose'];
  readonly exposure?: DeliveryRoute['exposure'];
  readonly allowedRoleRefs: readonly string[];
  readonly isEntrypoint: boolean;
  readonly reachable: boolean;
  readonly pruned: boolean;
}

export interface ApiNetworkEdge {
  readonly id: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly sourceEntityRef?: string;
  readonly targetEntityRef?: string;
  readonly rel: string;
  readonly layer: ApiNetworkEdgeLayer;
  readonly allowedRoleRefs: readonly string[];
  readonly brokenByOverlay: boolean;
  readonly affordance?: HypermediaAffordance;
}

export interface ApiNetwork {
  readonly nodes: readonly ApiNetworkNode[];
  readonly edges: readonly ApiNetworkEdge[];
  readonly clusters: readonly {
    contextRef: string;
    nodeIds: readonly string[];
  }[];
  readonly entrypoints: readonly string[];
  readonly prunedEdges: readonly ApiNetworkEdge[];
  readonly breachDeclarations: readonly {
    id: string;
    requestRef: string;
    outcomeRef: string;
    label: string;
  }[];
  readonly roleLabels: Readonly<Record<string, string>>;
}

function append<K, V>(groups: Map<K, V[]>, key: K, value: V) {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
}

function adjacency(edges: readonly ApiNetworkEdge[]) {
  const incoming = new Map<string, ApiNetworkEdge[]>();
  const outgoing = new Map<string, ApiNetworkEdge[]>();
  for (const edge of edges) {
    append(incoming, edge.targetId, edge);
    append(outgoing, edge.sourceId, edge);
  }
  return { incoming, outgoing };
}

const indexes = new WeakMap<
  ApiNetwork,
  {
    nodes: ReadonlyMap<string, ApiNetworkNode>;
    incoming: ReadonlyMap<string, readonly ApiNetworkEdge[]>;
    outgoing: ReadonlyMap<string, readonly ApiNetworkEdge[]>;
  }
>();

/** Reuse the same route adjacency for inspectors, diagnostics and agent queries. */
export function indexApiNetwork(network: ApiNetwork) {
  const cached = indexes.get(network);
  if (cached) return cached;
  const index = {
    nodes: new Map(network.nodes.map((node) => [node.id, node])),
    ...adjacency(network.edges),
  };
  indexes.set(network, index);
  return index;
}

const navigation = ({ layer }: ApiNetworkEdge) =>
  layer === 'transition' || layer === 'breach' || layer === 'navigation';

function reachableFrom(
  entrypoints: readonly string[],
  edges: readonly ApiNetworkEdge[],
) {
  const { outgoing } = adjacency(edges.filter(navigation));
  const reached = new Set(entrypoints);
  const queue = [...reached];
  for (const id of queue) {
    for (const { targetId } of outgoing.get(id) ?? []) {
      if (reached.has(targetId)) continue;
      reached.add(targetId);
      queue.push(targetId);
    }
  }
  return reached;
}

export function selectHypermedia(
  graph: HypermediaGraph,
  included: ReadonlySet<string>,
): HypermediaGraph {
  const selected = ({
    sourceRouteId,
    targetRouteId,
  }: HypermediaGraph['links'][number] | HypermediaAffordance) =>
    included.has(sourceRouteId) && included.has(targetRouteId);
  return {
    links: graph.links.filter(selected),
    affordances: graph.affordances.filter(selected),
  };
}

/** Use the candidate graph to retain evidence of links removed by Route Overlay. */
export function buildApiNetwork(
  document: DomainModelDocument,
  effectiveRoutes: readonly DeliveryRoute[],
  candidates: readonly DeliveryRoute[],
  hypermedia: HypermediaGraph,
  hierarchyOf?: ReturnType<typeof indexDomainHierarchies>,
): ApiNetwork {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const routes = new Map(candidates.map((route) => [route.id, route]));
  const included = new Set(effectiveRoutes.map(({ id }) => id));
  for (const route of effectiveRoutes) routes.set(route.id, route);

  const roots = new Set<string>();
  for (const entity of document.entities) {
    if (isContextEntity(entity) && entity.kind === 'domain') {
      hierarchyOf ??= indexDomainHierarchies(document);
      for (const root of hierarchyOf(entity).roots) roots.add(root.id);
    }
  }
  const nodes = new Map<string, ApiNetworkNode>();
  const edges = new Map<string, ApiNetworkEdge>();
  for (const route of routes.values()) {
    const { id, entityRef, contextRef, method, path, purpose, exposure } =
      route;
    nodes.set(id, {
      id,
      kind: 'route',
      entityRef,
      contextRef,
      method,
      path,
      purpose,
      exposure,
      label: entities.get(entityRef)?.label ?? route.summary,
      allowedRoleRefs: allowedCallerRoleRefs(route),
      isEntrypoint: false,
      reachable: false,
      pruned: !included.has(id),
    });
  }
  const addEdge = (
    sourceId: string,
    targetId: string,
    rel: string,
    layer: ApiNetworkEdgeLayer,
    affordance?: HypermediaAffordance,
  ) => {
    const source = nodes.get(sourceId);
    const target = nodes.get(targetId);
    if (!source || !target || source === target) return;
    const id = JSON.stringify([sourceId, rel, targetId]);
    const allowedRoleRefs =
      source.allowedRoleRefs.length === 0
        ? target.allowedRoleRefs
        : target.allowedRoleRefs.length === 0
          ? source.allowedRoleRefs
          : target.allowedRoleRefs.filter((ref) =>
              source.allowedRoleRefs.includes(ref),
            );
    edges.set(id, {
      id,
      sourceId,
      targetId,
      rel,
      layer,
      allowedRoleRefs,
      ...(source.entityRef && { sourceEntityRef: source.entityRef }),
      ...(target.entityRef && { targetEntityRef: target.entityRef }),
      ...(affordance && { affordance }),
      brokenByOverlay: false,
    });
  };
  for (const link of hypermedia.links) {
    const reference =
      ['ev:party', 'ev:subject', 'ev:related'].includes(link.rel) ||
      link.rel.startsWith('ev:capability-');
    addEdge(
      link.sourceRouteId,
      link.targetRouteId,
      link.rel,
      reference ? 'reference' : 'navigation',
    );
  }
  for (const action of hypermedia.affordances)
    addEdge(
      action.sourceRouteId,
      action.targetRouteId,
      action.rel,
      action.breachBranch ? 'breach' : 'transition',
      action,
    );
  for (const route of routes.values()) {
    // A collection exposes each item's detail through the embedded summaries' self links.
    if (route.collectionRel)
      addEdge(
        route.id,
        `route.read.${route.entityRef}`,
        route.collectionRel,
        'navigation',
      );

    const addCapability = (
      roleRef: string,
      operation: string,
      label: string,
      rel: string,
    ) => {
      const id = `capability:${roleRef}:${operation}`;
      const entity = entities.get(roleRef);
      const prior = nodes.get(id);
      nodes.set(id, {
        id,
        kind: 'capability',
        entityRef: roleRef,
        contextRef: isRoleEntity(entity) ? entity.contextRef : route.contextRef,
        label,
        allowedRoleRefs: [roleRef],
        isEntrypoint: false,
        reachable: false,
        pruned: (prior?.pruned ?? true) && !included.has(route.id),
      });
      addEdge(route.id, id, rel, 'capability');
    };
    for (const { roleRef, operation, label } of route.capabilities)
      addCapability(roleRef, operation, label, 'ev:capability');
    for (const roleRef of route.allowedCallbackRoleRefs ?? [])
      addCapability(
        roleRef,
        route.operationId,
        entities.get(roleRef)?.label ?? roleRef,
        'ev:callback',
      );
  }

  const allEdges = [...edges.values()];
  const { incoming } = adjacency(allEdges.filter(navigation));
  const candidateEntries = [...routes.values()]
    .filter((route) => {
      if (route.domainWrite && !route.domainWrite.requiresIfMatch) return true;
      if (
        route.method === 'GET' &&
        roots.has(route.entityRef) &&
        (route.id === `route.read.${route.entityRef}` ||
          route.id === `route.list.${route.entityRef}`)
      )
        return true;
      return (
        route.exposure === 'external' &&
        !(
          route.method === 'GET' && /^route\.(?:read|list)-from-/.test(route.id)
        ) &&
        !incoming.has(route.id) &&
        Object.values(route.parameterEntityRefs).every(
          (ref) => ref === route.entityRef,
        )
      );
    })
    .map(({ id }) => id);
  const entrypoints = candidateEntries.filter((id) => included.has(id));
  const active = allEdges.filter(
    ({ sourceId, targetId }) =>
      !nodes.get(sourceId)!.pruned && !nodes.get(targetId)!.pruned,
  );
  const reached = reachableFrom(entrypoints, active);
  const candidateReached = reachableFrom(candidateEntries, allEdges);
  const entrySet = new Set(entrypoints);

  // Walk back from retained routes that lost their entrance. Optional leaves and
  // alternate paths that still reach their destination do not break a chain.
  const disconnected = [...included].filter(
    (id) => candidateReached.has(id) && !reached.has(id),
  );
  const visited = new Set(disconnected);
  const broken = new Set<string>();
  for (const id of disconnected) {
    for (const edge of incoming.get(id) ?? []) {
      if (!candidateReached.has(edge.sourceId)) continue;
      if (
        edge.layer === 'transition' &&
        (nodes.get(id)!.pruned || nodes.get(edge.sourceId)!.pruned)
      )
        broken.add(edge.id);
      if (reached.has(edge.sourceId) || visited.has(edge.sourceId)) continue;
      visited.add(edge.sourceId);
      disconnected.push(edge.sourceId);
    }
  }
  for (const edge of active)
    if (edge.layer === 'capability' && reached.has(edge.sourceId))
      reached.add(edge.targetId);

  const clusters = new Map<string, string[]>();
  const resultNodes = [...nodes.values()].map((node) => {
    append(clusters, node.contextRef, node.id);
    return {
      ...node,
      isEntrypoint: entrySet.has(node.id),
      reachable: reached.has(node.id),
    };
  });
  return {
    nodes: resultNodes,
    edges: active,
    clusters: [...clusters].map(([contextRef, nodeIds]) => ({
      contextRef,
      nodeIds,
    })),
    entrypoints,
    prunedEdges: allEdges.flatMap((edge) =>
      nodes.get(edge.sourceId)!.pruned || nodes.get(edge.targetId)!.pruned
        ? [{ ...edge, brokenByOverlay: broken.has(edge.id) }]
        : [],
    ),
    breachDeclarations: document.relationships.flatMap(
      ({ id, kind, flowKind, sourceRef, targetRef }) =>
        kind === 'references' &&
        (flowKind === 'breach_compensation' || flowKind === 'escalation')
          ? [
              {
                id,
                outcomeRef: sourceRef,
                requestRef: targetRef,
                label: entities.get(targetRef)?.label ?? targetRef,
              },
            ]
          : [],
    ),
    roleLabels: Object.fromEntries(
      document.entities
        .filter(isRoleEntity)
        .map(({ id, label }) => [id, label]),
    ),
  };
}
