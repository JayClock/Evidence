import { stableTopologicalOrder } from '@evidence/model-core';
import { compareText, groupDefinedBy } from '@evidence/schema';
import {
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkEdge,
} from '../hypermedia/network.js';
import type {
  DeliveryContractFlowMeta,
  DeliveryDomainContextMeta,
  DeliveryDomainResourceMeta,
} from './deliveryMeta.js';
import type { DeliveryReviewRoute } from './reviewRoutes.js';
import {
  routeRequestRefs,
  routeLifecycleStageOf,
  type RouteLifecycleStage,
} from './routeHelpers.js';
import {
  storyRefsByRoute,
  type RouteStoryRef,
  type DeliveryStoryFlow,
} from './storyBinding.js';

interface TopologyInput {
  readonly domainContexts: readonly DeliveryDomainContextMeta[];
  readonly contractFlows: readonly DeliveryContractFlowMeta[];
  readonly storyFlows: readonly DeliveryStoryFlow[];
  readonly reviewRoutes: readonly DeliveryReviewRoute[];
  readonly preview: {
    readonly network: ApiNetwork;
    readonly contexts: readonly { id: string; name: string }[];
  };
}

export type FlowReviewNode<Details extends object> = Details & {
  readonly route: DeliveryReviewRoute;
  readonly storyRefs: readonly RouteStoryRef[];
  readonly flowLane: 'primary' | 'breach_compensation' | 'escalation';
  readonly attachedReads: readonly DeliveryReviewRoute[];
  readonly confirmations: readonly FlowReviewNode<Details>[];
  readonly breachChain: readonly FlattenedBreachNode<Details>[];
  readonly hasBreachCoverage?: boolean;
  readonly nextEdges: readonly ApiNetworkEdge[];
};

export interface FlattenedBreachNode<Details extends object> {
  readonly node: FlowReviewNode<Details>;
  readonly depth: number;
  readonly breachedRequestRef: string;
  readonly parentRouteId: string;
  readonly isRuleBranch: boolean;
  readonly crossContextFromParent: boolean;
  readonly sharedReferenceOfRouteId?: string;
}

export interface FlowReviewStage<Details extends object> {
  readonly key: RouteLifecycleStage;
  readonly label: string;
  readonly nodes: readonly FlowReviewNode<Details>[];
}

export interface DomainResourceNode<Details extends object> {
  readonly entityRef: string;
  readonly entityLabel: string;
  readonly entityKind: DeliveryDomainResourceMeta['entityKind'];
  readonly primaryRoute: FlowReviewNode<Details>;
  readonly attachedReads: readonly FlowReviewNode<Details>[];
  readonly writes: readonly FlowReviewNode<Details>[];
  readonly children: readonly DomainResourceNode<Details>[];
  readonly relatedEntityRefs: readonly string[];
  readonly breadcrumb: readonly string[];
}

export interface FlowReviewTree<Details extends object> {
  readonly storyFlows: readonly DeliveryStoryFlow[];
  readonly byStoryId: ReadonlyMap<string, DeliveryStoryFlow>;
  readonly domainResources: readonly DomainResourceNode<Details>[];
  readonly domainNodeByEntityRef: ReadonlyMap<
    string,
    DomainResourceNode<Details>
  >;
  readonly domainNodeByRouteId: ReadonlyMap<
    string,
    DomainResourceNode<Details>
  >;
  readonly stages: readonly FlowReviewStage<Details>[];
  readonly contractLabels: ReadonlyMap<string, string>;
  readonly standaloneReads: readonly FlowReviewNode<Details>[];
  readonly byRouteId: ReadonlyMap<string, FlowReviewNode<Details>>;
  readonly stats: {
    domainResourceCount: number;
    contractWriteCount: number;
    primaryWriteCount: number;
    breachBranchCount: number;
    readCount: number;
    uncoveredRequestCount: number;
  };
}

type ReviewRoute<Details extends object> = (
  route: DeliveryReviewRoute,
) => FlowReviewNode<Details>;

function buildDomainContext<Details extends object>(
  { resources }: DeliveryDomainContextMeta,
  routes: readonly DeliveryReviewRoute[],
  review: ReviewRoute<Details>,
  index: (resource: DomainResourceNode<Details>) => void,
): DomainResourceNode<Details>[] {
  const routesByEntity = groupDefinedBy(routes, (route) => route.entityRef);
  const resourcesByParent = groupDefinedBy(
    resources,
    (resource) => resource.parentEntityRef,
  );
  function build(
    resource: DeliveryDomainResourceMeta,
    parents: readonly string[],
  ): DomainResourceNode<Details>[] {
    const {
      entityRef,
      label: entityLabel,
      entityKind,
      relatedEntityRefs,
    } = resource;
    const routes = routesByEntity.get(entityRef) ?? [];
    const main =
      routes.find(
        (route) => route.method === 'GET' && route.responseShape === 'item',
      ) ??
      routes.find((route) => route.method === 'GET') ??
      routes[0];
    if (!main) return [];
    const attached = routes.filter((route) => route.id !== main.id);
    const reads = attached.filter((route) => route.method === 'GET');
    const breadcrumb = [...parents, entityLabel];
    const node: DomainResourceNode<Details> = {
      entityRef,
      entityLabel,
      entityKind,
      primaryRoute: { ...review(main), attachedReads: reads },
      attachedReads: reads.map(review),
      writes: attached.filter((route) => route.method !== 'GET').map(review),
      children: (resourcesByParent.get(entityRef) ?? []).flatMap((child) =>
        build(child, breadcrumb),
      ),
      relatedEntityRefs,
      breadcrumb,
    };
    index(node);
    return [node];
  }
  return (resourcesByParent.get(null) ?? []).flatMap((root) => build(root, []));
}

/** An upstream request or its confirmation can enable a later request, even across contracts. */
function orderFulfillment<Details extends object>(
  roots: readonly FlowReviewNode<Details>[],
  byId: ReadonlyMap<string, FlowReviewNode<Details>>,
) {
  const requestsByEntity = new Map(
    roots
      .filter((n) => n.route.purpose === 'request')
      .map((n) => [n.route.entityRef, n]),
  );
  const successors = new Map(
    roots.map((node) => [node, new Set<FlowReviewNode<Details>>()]),
  );
  for (const { route, nextEdges } of byId.values()) {
    const refs =
      route.purpose === 'request' ? [route.entityRef] : routeRequestRefs(route);
    for (const edge of nextEdges) {
      if (edge.layer !== 'transition') continue;
      const target = byId.get(edge.targetId);
      if (target?.route.purpose !== 'request' || !successors.has(target))
        continue;
      for (const ref of refs) {
        const upstream = requestsByEntity.get(ref);
        if (upstream && upstream !== target)
          successors.get(upstream)!.add(target);
      }
    }
  }
  return stableTopologicalOrder(successors, (a, b) =>
    compareText(a.route.id, b.route.id),
  );
}

const isRequest = (route: DeliveryReviewRoute) =>
  route.purpose === 'request' || route.purpose === 'compensate';

function buildBusinessStages<Details extends object>(
  routes: readonly DeliveryReviewRoute[],
  review: ReviewRoute<Details>,
) {
  const writes = routes.filter((route) => route.purpose !== 'read');
  const reads = routes.filter((route) => route.purpose === 'read');
  const entitiesWithWrites = new Set(writes.map((route) => route.entityRef));
  const readsByEntity = groupDefinedBy(reads, (route) => route.entityRef);
  const causes = groupDefinedBy(
    writes,
    (route) => route.breachBranch?.breachedRequestRef,
  );
  const requests = groupDefinedBy(
    writes.filter(isRequest),
    (route) => route.entityRef,
  );
  const confirmations = groupDefinedBy(
    writes
      .filter((route) => route.purpose === 'confirm')
      .flatMap((route) =>
        routeRequestRefs(route).map((ref) => ({ ref, route })),
      ),
    (entry) => entry.ref,
  );
  const byRouteId = new Map(
    routes.map((route): [string, FlowReviewNode<Details>] => {
      const owners = routeRequestRefs(route).flatMap(
        (ref) => requests.get(ref) ?? [],
      );
      const compensationResult =
        route.purpose === 'confirm' &&
        owners.length > 0 &&
        owners.every((owner) => owner.purpose === 'compensate');
      return [
        route.id,
        {
          ...review(route),
          flowLane:
            route.breachBranch?.kind ??
            (compensationResult ? 'breach_compensation' : 'primary'),
          attachedReads:
            route.purpose === 'read'
              ? []
              : (readsByEntity.get(route.entityRef) ?? []),
          ...(route.purpose === 'request'
            ? { hasBreachCoverage: causes.has(route.entityRef) }
            : {}),
        },
      ];
    }),
  );
  for (const route of writes.filter(isRequest)) {
    byRouteId.set(route.id, {
      ...byRouteId.get(route.id)!,
      confirmations: (confirmations.get(route.entityRef) ?? []).map(
        ({ route }) => byRouteId.get(route.id)!,
      ),
    });
  }

  const rootRoutes = [
    ...writes.filter((route) => {
      if (route.breachBranch)
        return !requests.has(route.breachBranch.breachedRequestRef);
      return (
        route.purpose !== 'confirm' ||
        !routeRequestRefs(route).some((ref) => requests.has(ref))
      );
    }),
    ...reads.filter((route) => !entitiesWithWrites.has(route.entityRef)),
  ];
  const grouped = groupDefinedBy(
    rootRoutes.map((route) => byRouteId.get(route.id)!),
    (node) => routeLifecycleStageOf(node.route, node.route.evidenceKind),
  );
  const preContractOrder = (node: FlowReviewNode<Details>) =>
    node.route.purpose === 'open'
      ? 0
      : node.route.purpose === 'propose'
        ? 1
        : 2;
  const stages = [
    {
      key: 'pre_contract',
      label: '签约前',
      nodes: (grouped.get('pre_contract') ?? []).sort(
        (a, b) => preContractOrder(a) - preContractOrder(b),
      ),
    },
    { key: 'signing', label: '契约签署', nodes: grouped.get('signing') ?? [] },
    {
      key: 'fulfillment',
      label: '正常履约',
      nodes: orderFulfillment(grouped.get('fulfillment') ?? [], byRouteId),
    },
  ] satisfies FlowReviewStage<Details>[];

  const placed = new Set(rootRoutes.map(({ id }) => id));
  for (const entries of confirmations.values())
    for (const { ref, route } of entries)
      if (requests.has(ref)) placed.add(route.id);

  // A modeled terminal is an entity; separate breach edges may project different
  // HTTP entrances to it. Keep each route indexed for route-specific review.
  const terminalRoutes = new Map<string, string>();
  function buildChain(root: FlowReviewNode<Details>): FlowReviewNode<Details> {
    if (!isRequest(root.route)) return root;
    const chain: FlattenedBreachNode<Details>[] = [];
    const expanded = new Set([root.route.id]);
    type Entry = {
      parent: DeliveryReviewRoute;
      route: DeliveryReviewRoute;
      depth: number;
      isRuleBranch: boolean;
    };
    function outgoing(parent: DeliveryReviewRoute, depth: number): Entry[] {
      const branches = causes.get(parent.entityRef) ?? [];
      return branches
        .map((route) => ({
          parent,
          route,
          depth,
          isRuleBranch: branches.length > 1,
        }))
        .reverse();
    }
    const pending = outgoing(root.route, 1);
    while (pending.length) {
      const { parent, route, depth, isRuleBranch } = pending.pop()!;
      const node = byRouteId.get(route.id)!;
      const canContinue = isRequest(route);
      if (canContinue && expanded.has(route.id)) continue;
      let sharedReferenceOfRouteId: string | undefined;
      if (node.flowLane === 'escalation') {
        sharedReferenceOfRouteId = terminalRoutes.get(route.entityRef);
        if (!sharedReferenceOfRouteId)
          terminalRoutes.set(route.entityRef, route.id);
      }
      chain.push({
        node,
        depth,
        parentRouteId: parent.id,
        breachedRequestRef: parent.entityRef,
        isRuleBranch,
        // A branch's contractRef can describe the upstream URL scope.
        crossContextFromParent: route.contextRef !== parent.contextRef,
        sharedReferenceOfRouteId,
      });
      placed.add(route.id);
      if (canContinue) {
        expanded.add(route.id);
        for (const entry of outgoing(route, depth + 1)) pending.push(entry);
      }
    }
    if (!chain.length) return root;
    const node = { ...root, breachChain: chain };
    byRouteId.set(root.route.id, node);
    return node;
  }
  const withChains = stages.map((stage) => ({
    ...stage,
    nodes: stage.nodes.map(buildChain),
  }));
  // Cyclic drafts have no entry request. Pick one starting point and visit once.
  for (const route of writes) {
    if (placed.has(route.id)) continue;
    placed.add(route.id);
    withChains
      .find(
        ({ key }) => key === routeLifecycleStageOf(route, route.evidenceKind),
      )!
      .nodes.push(buildChain(byRouteId.get(route.id)!));
  }
  return { stages: withChains, byRouteId };
}

export function buildFlowReviewTopology<Details extends object>(
  input: TopologyInput,
  describeRoute: (route: DeliveryReviewRoute) => Details,
): FlowReviewTree<Details> {
  const routes = [...input.reviewRoutes].sort((a, b) =>
    compareText(a.id, b.id),
  );
  const domainIds = new Set(
    input.domainContexts.map(({ contextId }) => contextId),
  );
  const domainRoutes = groupDefinedBy(routes, (route) =>
    domainIds.has(route.contextRef) ? route.contextRef : undefined,
  );
  const isIndependentRead = (route: DeliveryReviewRoute) =>
    route.purpose === 'read' &&
    route.evidenceKind === 'other_evidence' &&
    route.contractRef === null;
  const otherRoutes = routes.filter(
    (route) => !domainIds.has(route.contextRef),
  );
  const contractLabels = new Map<string, string>();
  for (const context of input.preview.contexts)
    contractLabels.set(context.id, context.name);
  for (const { contextId, contractRef, label } of input.contractFlows) {
    contractLabels.set(contextId, label);
    if (contractRef !== null) contractLabels.set(contractRef, label);
  }
  const { outgoing: next } = indexApiNetwork(input.preview.network);
  const stories = storyRefsByRoute(input.storyFlows, (step) => step.routeId);
  const byStoryId = new Map(
    input.storyFlows.map((flow) => [flow.storyId, flow]),
  );
  const review: ReviewRoute<Details> = (route) => {
    return {
      ...describeRoute(route),
      route,
      storyRefs: stories.get(route.id) ?? [],
      flowLane: 'primary',
      attachedReads: [],
      confirmations: [],
      breachChain: [],
      nextEdges: next.get(route.id) ?? [],
    };
  };
  const { stages, byRouteId } = buildBusinessStages(
    otherRoutes.filter((route) => !isIndependentRead(route)),
    review,
  );
  const contractWrites = [...byRouteId.values()].filter(
    ({ route }) => route.method === 'POST',
  );

  const standaloneReads = otherRoutes.filter(isIndependentRead).map(review);
  for (const node of standaloneReads) byRouteId.set(node.route.id, node);

  const domainNodeByEntityRef = new Map<string, DomainResourceNode<Details>>();
  const domainNodeByRouteId = new Map<string, DomainResourceNode<Details>>();
  const domainResources = input.domainContexts.flatMap((context) =>
    buildDomainContext(
      context,
      domainRoutes.get(context.contextId) ?? [],
      review,
      (resource) => {
        domainNodeByEntityRef.set(resource.entityRef, resource);
        for (const node of [
          resource.primaryRoute,
          ...resource.attachedReads,
          ...resource.writes,
        ]) {
          byRouteId.set(node.route.id, node);
          domainNodeByRouteId.set(node.route.id, resource);
        }
      },
    ),
  );
  const nodes = [...byRouteId.values()];
  return {
    domainResources,
    domainNodeByEntityRef,
    domainNodeByRouteId,
    stages,
    contractLabels,
    storyFlows: input.storyFlows,
    byStoryId,
    standaloneReads,
    byRouteId,
    stats: {
      domainResourceCount: domainNodeByEntityRef.size,
      contractWriteCount: contractWrites.length,
      primaryWriteCount: contractWrites.filter((n) => n.flowLane === 'primary')
        .length,
      breachBranchCount: nodes.filter(
        (n) => n.route.breachBranch && n.route.purpose !== 'read',
      ).length,
      readCount: nodes.filter((n) => n.route.purpose === 'read').length,
      uncoveredRequestCount: nodes.filter((n) => n.hasBreachCoverage === false)
        .length,
    },
  };
}
