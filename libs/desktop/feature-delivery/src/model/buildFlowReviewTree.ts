import type {
  DeliveryDomainContextMeta,
  DeliveryDomainResourceMeta,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  NegativeDefenseItem,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import { stableTopologicalOrder } from '@evidence-poc/evidence-model-core';
import {
  indexApiNetwork,
  storyRefsByRoute,
  type ApiNetworkEdge,
  type RouteStoryRef,
} from '@evidence-poc/evidence-api/delivery';
import {
  byNegativeStatus,
  deliveryNegativeStats,
  routeNegativeCasesOf,
  type RouteNegativeCase,
} from './routeNegativeCases';

type ReviewInput = Pick<
  LiveDeliveryPreview,
  | 'domainContexts'
  | 'contractFlows'
  | 'storyFlows'
  | 'reviewRoutes'
  | 'diff'
  | 'issues'
  | 'preview'
>;
type Change = NonNullable<ReviewInput['diff']>['changes'][number];
type Issue = ReviewInput['issues'][number];
export type FlowReviewStageKey = 'pre_contract' | 'signing' | 'fulfillment';

export interface FlowReviewNode {
  readonly route: DeliveryReviewRoute;
  readonly storyRefs: readonly RouteStoryRef[];
  readonly derivedDefenses: readonly NegativeDefenseItem[];
  readonly negativeCases: readonly RouteNegativeCase[];
  readonly flowLane: 'primary' | 'breach_compensation' | 'escalation';
  readonly attachedReads: readonly DeliveryReviewRoute[];
  readonly confirmations: readonly FlowReviewNode[];
  readonly breachChain: readonly FlattenedBreachNode[];
  readonly hasBreachCoverage?: boolean;
  readonly nextEdges: readonly ApiNetworkEdge[];
  readonly diffChanges: readonly Change[];
  readonly diffBadge: 'breaking' | 'modified' | 'added' | null;
  readonly diffSeverity: 'breaking' | 'warn' | 'info' | 'none';
  readonly issues: readonly Issue[];
  readonly issueSeverity: Issue['severity'] | null;
}

export interface FlattenedBreachNode {
  readonly node: FlowReviewNode;
  readonly depth: number;
  readonly breachedRequestRef: string;
  readonly parentRouteId: string;
  readonly isRuleBranch: boolean;
  readonly crossContextFromParent: boolean;
  readonly sharedReferenceOfRouteId?: string;
}

export interface FlowReviewStage {
  readonly key: FlowReviewStageKey;
  readonly label: string;
  readonly nodes: readonly FlowReviewNode[];
}

export interface DomainResourceNode {
  readonly entityRef: string;
  readonly entityLabel: string;
  readonly entityKind: DeliveryDomainResourceMeta['entityKind'];
  readonly primaryRoute: FlowReviewNode;
  readonly attachedReads: readonly FlowReviewNode[];
  readonly children: readonly DomainResourceNode[];
  readonly relatedEntityRefs: readonly string[];
  readonly breadcrumb: readonly string[];
}

export interface FlowReviewTree {
  readonly storyFlows: readonly DeliveryStoryFlow[];
  readonly byStoryId: ReadonlyMap<string, DeliveryStoryFlow>;
  readonly domainResources: readonly DomainResourceNode[];
  readonly domainNodeByEntityRef: ReadonlyMap<string, DomainResourceNode>;
  readonly domainNodeByRouteId: ReadonlyMap<string, DomainResourceNode>;
  readonly stages: readonly FlowReviewStage[];
  readonly contractLabels: ReadonlyMap<string, string>;
  readonly standaloneReads: readonly FlowReviewNode[];
  readonly byRouteId: ReadonlyMap<string, FlowReviewNode>;
  readonly negativeStats: ReturnType<typeof deliveryNegativeStats>;
  readonly stats: {
    domainResourceCount: number;
    contractWriteCount: number;
    primaryWriteCount: number;
    breachBranchCount: number;
    readCount: number;
    uncoveredRequestCount: number;
    breakingRouteCount: number;
  };
}

const groupBy = <T, K>(
  values: readonly T[],
  keyOf: (value: T) => K | undefined,
) => {
  const groups = new Map<K, T[]>();
  for (const value of values) {
    const key = keyOf(value);
    if (key === undefined) continue;
    const group = groups.get(key);
    if (group) group.push(value);
    else groups.set(key, [value]);
  }
  return groups;
};

const requestRefs = (route: DeliveryReviewRoute) =>
  route.requestRefs ?? (route.requestRef ? [route.requestRef] : []);
const address = (method: string, path: string) =>
  `${method.toUpperCase()} ${path}`;

export function routeFindings({
  diff,
  issues,
}: Pick<ReviewInput, 'diff' | 'issues'>) {
  const changes = groupBy(diff?.changes ?? [], (change) =>
    change.operation && change.path
      ? address(change.operation, change.path)
      : undefined,
  );
  const byOperation = groupBy(
    issues,
    ({ apiOperation }) =>
      apiOperation && address(apiOperation.method, apiOperation.path),
  );
  const byTarget = groupBy(issues, (issue) =>
    issue.apiOperation ? undefined : issue.targetNodeId?.split('#')[0],
  );
  return (route: DeliveryReviewRoute) => {
    const key = address(route.method, route.path);
    const diffChanges = changes.get(key) ?? [];
    const level = diffChanges.reduce(
      (max, change) => Math.max(max, change.level),
      0,
    );
    const targets = new Set([
      route.id,
      route.entityRef,
      route.contextRef,
      ...route.rules.map((rule) => rule.id),
    ]);
    if (route.breachBranch) targets.add(route.breachBranch.relationshipRef);
    const findings = [
      ...(byOperation.get(key) ?? []),
      ...Array.from(targets).flatMap((id) => byTarget.get(id) ?? []),
    ];
    return {
      diffChanges,
      diffSeverity:
        level === 3
          ? 'breaking'
          : level === 2
            ? 'warn'
            : level === 1
              ? 'info'
              : 'none',
      diffBadge:
        level >= 2
          ? 'breaking'
          : diffChanges.some((change) => change.id === 'endpoint-added')
            ? 'added'
            : level
              ? 'modified'
              : null,
      issues: findings,
      issueSeverity:
        (['block', 'warn', 'info'] as const).find((severity) =>
          findings.some((issue) => issue.severity === severity),
        ) ?? null,
    } satisfies Pick<
      FlowReviewNode,
      'diffChanges' | 'diffSeverity' | 'diffBadge' | 'issues' | 'issueSeverity'
    >;
  };
}

const stageOf = ({
  purpose,
  evidenceKind,
}: DeliveryReviewRoute): FlowReviewStageKey => {
  if (
    purpose === 'open' ||
    purpose === 'propose' ||
    evidenceKind === 'rfp' ||
    evidenceKind === 'proposal'
  )
    return 'pre_contract';
  return purpose === 'sign' || evidenceKind === 'contract'
    ? 'signing'
    : 'fulfillment';
};

type ReviewRoute = (route: DeliveryReviewRoute) => FlowReviewNode;

function buildDomainContext(
  { resources }: DeliveryDomainContextMeta,
  routes: readonly DeliveryReviewRoute[],
  review: ReviewRoute,
  index: (resource: DomainResourceNode) => void,
): DomainResourceNode[] {
  const routesByEntity = groupBy(routes, (route) => route.entityRef);
  const resourcesByParent = groupBy(
    resources,
    (resource) => resource.parentEntityRef,
  );
  function build(
    resource: DeliveryDomainResourceMeta,
    parents: readonly string[],
  ): DomainResourceNode[] {
    const {
      entityRef,
      label: entityLabel,
      entityKind,
      relatedEntityRefs,
    } = resource;
    const routes = routesByEntity.get(entityRef) ?? [];
    const main =
      routes.find((route) => route.responseShape === 'item') ?? routes[0];
    if (!main) return [];
    const reads = routes.filter((route) => route.id !== main.id);
    const breadcrumb = [...parents, entityLabel];
    const node: DomainResourceNode = {
      entityRef,
      entityLabel,
      entityKind,
      primaryRoute: { ...review(main), attachedReads: reads },
      attachedReads: reads.map(review),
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
function orderFulfillment(
  roots: readonly FlowReviewNode[],
  byId: ReadonlyMap<string, FlowReviewNode>,
) {
  const requestsByEntity = new Map(
    roots
      .filter((n) => n.route.purpose === 'request')
      .map((n) => [n.route.entityRef, n]),
  );
  const successors = new Map(
    roots.map((node) => [node, new Set<FlowReviewNode>()]),
  );
  for (const { route, nextEdges } of byId.values()) {
    const refs =
      route.purpose === 'request' ? [route.entityRef] : requestRefs(route);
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
    a.route.id.localeCompare(b.route.id),
  );
}

const isRequest = (route: DeliveryReviewRoute) =>
  route.purpose === 'request' || route.purpose === 'compensate';

function buildBusinessStages(
  routes: readonly DeliveryReviewRoute[],
  review: ReviewRoute,
) {
  const writes = routes.filter((route) => route.purpose !== 'read');
  const reads = routes.filter((route) => route.purpose === 'read');
  const entitiesWithWrites = new Set(writes.map((route) => route.entityRef));
  const readsByEntity = groupBy(reads, (route) => route.entityRef);
  const causes = groupBy(
    writes,
    (route) => route.breachBranch?.breachedRequestRef,
  );
  const requests = groupBy(
    writes.filter(isRequest),
    (route) => route.entityRef,
  );
  const confirmations = groupBy(
    writes
      .filter((route) => route.purpose === 'confirm')
      .flatMap((route) => requestRefs(route).map((ref) => ({ ref, route }))),
    (entry) => entry.ref,
  );
  const byRouteId = new Map(
    routes.map((route): [string, FlowReviewNode] => {
      const owners = requestRefs(route).flatMap(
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
        !requestRefs(route).some((ref) => requests.has(ref))
      );
    }),
    ...reads.filter((route) => !entitiesWithWrites.has(route.entityRef)),
  ];
  const grouped = groupBy(
    rootRoutes.map((route) => byRouteId.get(route.id)!),
    (node) => stageOf(node.route),
  );
  const preContractOrder = (node: FlowReviewNode) =>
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
  ] satisfies FlowReviewStage[];

  const placed = new Set(rootRoutes.map(({ id }) => id));
  for (const entries of confirmations.values())
    for (const { ref, route } of entries)
      if (requests.has(ref)) placed.add(route.id);

  // A modeled terminal is an entity; separate breach edges may project different
  // HTTP entrances to it. Keep each route indexed for route-specific review.
  const terminalRoutes = new Map<string, string>();
  function buildChain(root: FlowReviewNode): FlowReviewNode {
    if (!isRequest(root.route)) return root;
    const chain: FlattenedBreachNode[] = [];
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
      .find(({ key }) => key === stageOf(route))!
      .nodes.push(buildChain(byRouteId.get(route.id)!));
  }
  return { stages: withChains, byRouteId };
}

export function buildFlowReviewTree(input: ReviewInput): FlowReviewTree {
  const routes = [...input.reviewRoutes].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const domainIds = new Set(
    input.domainContexts.map(({ contextId }) => contextId),
  );
  const domainRoutes = groupBy(routes, (route) =>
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
  const findingsFor = routeFindings(input);
  const review: ReviewRoute = (route) => {
    const derivedDefenses =
      input.preview.negativeDefenses[route.id]?.toSorted(byNegativeStatus) ??
      [];
    return {
      route,
      storyRefs: stories.get(route.id) ?? [],
      derivedDefenses,
      negativeCases: routeNegativeCasesOf(route, derivedDefenses),
      flowLane: 'primary',
      attachedReads: [],
      confirmations: [],
      breachChain: [],
      nextEdges: next.get(route.id) ?? [],
      ...findingsFor(route),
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

  const domainNodeByEntityRef = new Map<string, DomainResourceNode>();
  const domainNodeByRouteId = new Map<string, DomainResourceNode>();
  const domainResources = input.domainContexts.flatMap((context) =>
    buildDomainContext(
      context,
      domainRoutes.get(context.contextId) ?? [],
      review,
      (resource) => {
        domainNodeByEntityRef.set(resource.entityRef, resource);
        for (const node of [resource.primaryRoute, ...resource.attachedReads]) {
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
    negativeStats: deliveryNegativeStats(input),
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
      breakingRouteCount: nodes.filter((n) => n.diffBadge === 'breaking')
        .length,
    },
  };
}
