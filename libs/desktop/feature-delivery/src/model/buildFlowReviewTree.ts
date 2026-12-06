import type {
  DeliveryContractFlowMeta,
  DeliveryDomainContextMeta,
  DeliveryDomainResourceMeta,
  DeliveryHypermediaEdge,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DerivedNegativeDefenseItem,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import { stableTopologicalOrder } from '@evidence-poc/evidence-model-core';
import {
  storyRefsByRoute,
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
  | 'hypermedia'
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
  readonly derivedDefenses: readonly DerivedNegativeDefenseItem[];
  readonly negativeCases: readonly RouteNegativeCase[];
  readonly flowLane: 'primary' | 'breach_compensation' | 'escalation';
  readonly attachedReads: readonly DeliveryReviewRoute[];
  readonly confirmations: readonly FlowReviewNode[];
  readonly breachBranches: readonly FlowReviewNode[];
  readonly hasBreachCoverage?: boolean;
  readonly nextEdges: readonly DeliveryHypermediaEdge[];
  readonly diffChanges: readonly Change[];
  readonly diffBadge: 'breaking' | 'modified' | 'added' | null;
  readonly diffSeverity: 'breaking' | 'warn' | 'info' | 'none';
  readonly issues: readonly Issue[];
  readonly issueSeverity: Issue['severity'] | null;
}

export interface FlowReviewStage {
  readonly key: FlowReviewStageKey;
  readonly label: string;
  readonly nodes: readonly FlowReviewNode[];
}

export interface ContractFlowReview
  extends Omit<DeliveryContractFlowMeta, 'preContractContextIds'> {
  readonly stages: readonly FlowReviewStage[];
  readonly unlinkedChannel?: boolean;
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

export interface DomainContextReview {
  readonly contextId: string;
  readonly label: string;
  readonly roots: readonly DomainResourceNode[];
}

export interface FlowReviewTree {
  readonly storyFlows: readonly DeliveryStoryFlow[];
  readonly byStoryId: ReadonlyMap<string, DeliveryStoryFlow>;
  readonly domainContexts: readonly DomainContextReview[];
  readonly domainNodeByEntityRef: ReadonlyMap<string, DomainResourceNode>;
  readonly domainNodeByRouteId: ReadonlyMap<string, DomainResourceNode>;
  readonly flows: readonly ContractFlowReview[];
  readonly ungroupedStages: readonly FlowReviewStage[];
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
  { contextId, label, resources }: DeliveryDomainContextMeta,
  routes: readonly DeliveryReviewRoute[],
  review: ReviewRoute,
  index: (resource: DomainResourceNode) => void,
): DomainContextReview {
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
  return {
    contextId,
    label,
    roots: (resourcesByParent.get(null) ?? []).flatMap((root) =>
      build(root, []),
    ),
  };
}

/** Within one contract an upstream request (or its confirmation) can enable a later request. */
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
      if (edge.method !== 'POST' || edge.breachBranch) continue;
      const target = byId.get(edge.toRouteId);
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

function buildRouteGroup(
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
  const parents = groupBy(
    writes.filter(
      (route) => route.purpose === 'request' || route.purpose === 'compensate',
    ),
    (route) => route.entityRef,
  );
  const confirmations = groupBy(
    writes
      .filter((route) => route.purpose === 'confirm')
      .flatMap((route) => requestRefs(route).map((ref) => ({ ref, route }))),
    (entry) => entry.ref,
  );
  const byRouteId = new Map<string, FlowReviewNode>();
  const visiting = new Set<string>();

  function build(route: DeliveryReviewRoute): FlowReviewNode {
    const existing = byRouteId.get(route.id);
    if (existing) return existing;
    visiting.add(route.id);
    const isRequest =
      route.purpose === 'request' || route.purpose === 'compensate';
    const breachBranches = isRequest
      ? (causes.get(route.entityRef) ?? [])
          .filter((child) => !visiting.has(child.id))
          .map(build)
      : [];
    const owners = requestRefs(route).flatMap((ref) => parents.get(ref) ?? []);
    const compensationResult =
      route.purpose === 'confirm' &&
      owners.length > 0 &&
      owners.every((owner) => owner.purpose === 'compensate');
    const node: FlowReviewNode = {
      ...review(route),
      flowLane:
        route.breachBranch?.kind ??
        (compensationResult ? 'breach_compensation' : 'primary'),
      attachedReads:
        route.purpose === 'read'
          ? []
          : (readsByEntity.get(route.entityRef) ?? []),
      confirmations: isRequest
        ? (confirmations.get(route.entityRef) ?? []).map((entry) =>
            build(entry.route),
          )
        : [],
      breachBranches,
      ...(route.purpose === 'request'
        ? { hasBreachCoverage: breachBranches.length > 0 }
        : {}),
    };
    byRouteId.set(route.id, node);
    visiting.delete(route.id);
    return node;
  }

  const roots = writes
    .filter((route) => {
      if (route.breachBranch)
        return !parents.has(route.breachBranch.breachedRequestRef);
      return (
        route.purpose !== 'confirm' ||
        !requestRefs(route).some((ref) => parents.has(ref))
      );
    })
    .map(build);
  // Invalid drafts can contain a cycle with no root. Keep its operations reviewable once.
  for (const route of writes)
    if (!byRouteId.has(route.id)) roots.push(build(route));
  for (const route of reads) {
    const node = build(route);
    if (!entitiesWithWrites.has(route.entityRef)) roots.push(node);
  }
  const grouped = groupBy(roots, (node) => stageOf(node.route));
  const preContract = grouped.get('pre_contract') ?? [];
  const stages: FlowReviewStage[] = [
    {
      key: 'pre_contract',
      label: '签约前征询与提案',
      nodes: [
        ...preContract.filter((n) => n.route.purpose === 'open'),
        ...preContract.filter((n) => n.route.purpose === 'propose'),
        ...preContract.filter((n) => n.route.purpose === 'read'),
      ],
    },
    { key: 'signing', label: '契约签署', nodes: grouped.get('signing') ?? [] },
    {
      key: 'fulfillment',
      label: '正常履约',
      nodes: orderFulfillment(grouped.get('fulfillment') ?? [], byRouteId),
    },
  ];
  return { stages, byRouteId };
}

export function buildFlowReviewTree(input: ReviewInput): FlowReviewTree {
  const byContract = new Map<string, string>();
  const flowContexts = new Set<string>();
  for (const flow of input.contractFlows) {
    if (flow.contractRef !== null)
      byContract.set(flow.contractRef, flow.contextId);
    flowContexts.add(flow.contextId);
    for (const channel of flow.preContractContextIds) flowContexts.add(channel);
  }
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
  const buckets = groupBy(
    otherRoutes.filter((route) => !isIndependentRead(route)),
    (route) =>
      flowContexts.has(route.contextRef)
        ? route.contextRef
        : ((route.contractRef !== null
            ? byContract.get(route.contractRef)
            : undefined) ?? null),
  );
  const next = groupBy(input.hypermedia, (edge) => edge.fromRouteId);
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
      negativeCases: routeNegativeCasesOf(route, byStoryId, derivedDefenses),
      flowLane: 'primary',
      attachedReads: [],
      confirmations: [],
      breachBranches: [],
      nextEdges: next.get(route.id) ?? [],
      ...findingsFor(route),
    };
  };
  const byRouteId = new Map<string, FlowReviewNode>();
  const stagesFor = (routes: readonly DeliveryReviewRoute[]) => {
    const group = buildRouteGroup(routes, review);
    for (const [id, node] of group.byRouteId) byRouteId.set(id, node);
    return group.stages;
  };
  const flows: ContractFlowReview[] = input.contractFlows.map(
    ({
      contextId,
      contractRef,
      label,
      isEntry,
      dependsOnContextIds,
      preContractContextIds,
    }) => ({
      contextId,
      contractRef,
      label,
      isEntry,
      dependsOnContextIds,
      stages: stagesFor([
        ...(buckets.get(contextId) ?? []),
        ...preContractContextIds.flatMap((id) => buckets.get(id) ?? []),
      ]),
    }),
  );

  const unassigned = groupBy(
    buckets.get(null) ?? [],
    (route) => route.contextRef,
  );
  const channelLabels = new Map(
    input.preview.contexts
      .filter(({ kind }) => kind === 'channel')
      .map(({ id, name }) => [id, name]),
  );
  // A modeled negotiation channel can have routes before an agreement adopts it.
  for (const [contextId, label] of channelLabels) {
    const routes = unassigned.get(contextId);
    if (!routes) continue;
    flows.push({
      contextId,
      label,
      contractRef: null,
      isEntry: false,
      dependsOnContextIds: [],
      unlinkedChannel: true,
      stages: stagesFor(routes),
    });
    unassigned.delete(contextId);
  }
  const contractWrites = [...byRouteId.values()].filter(
    ({ route }) => route.method === 'POST',
  );

  const fallback = [...unassigned]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, routes]) => stagesFor(routes));
  const ungroupedStages = (fallback[0] ?? [])
    .map((stage, index) => ({
      ...stage,
      nodes: fallback.flatMap((stages) => stages[index]?.nodes ?? []),
    }))
    .filter((stage) => stage.nodes.length > 0);

  const standaloneReads = otherRoutes.filter(isIndependentRead).map(review);
  for (const node of standaloneReads) byRouteId.set(node.route.id, node);

  const domainNodeByEntityRef = new Map<string, DomainResourceNode>();
  const domainNodeByRouteId = new Map<string, DomainResourceNode>();
  const domainContexts = input.domainContexts.map((context) =>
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
    domainContexts,
    domainNodeByEntityRef,
    domainNodeByRouteId,
    flows,
    storyFlows: input.storyFlows,
    byStoryId,
    ungroupedStages,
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
