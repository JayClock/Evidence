import type {
  DeliveryHypermediaEdge,
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';

type ReviewInput = Pick<
  LiveDeliveryPreview,
  'reviewRoutes' | 'hypermedia' | 'diff' | 'issues'
>;
type Change = NonNullable<ReviewInput['diff']>['changes'][number];
type Issue = ReviewInput['issues'][number];
export type FlowReviewStageKey = 'pre_contract' | 'signing' | 'fulfillment';

export interface FlowReviewNode {
  readonly route: DeliveryReviewRoute;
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

export interface FlowReviewTree {
  readonly stages: readonly FlowReviewStage[];
  readonly standaloneReads: readonly FlowReviewNode[];
  readonly byRouteId: ReadonlyMap<string, FlowReviewNode>;
  readonly stats: {
    primaryWriteCount: number;
    breachBranchCount: number;
    readCount: number;
    uncoveredRequestCount: number;
    breakingRouteCount: number;
  };
}

const groupBy = <T>(
  values: readonly T[],
  keyOf: (value: T) => string | undefined,
) => {
  const groups = new Map<string, T[]>();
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

function routeFindings({ diff, issues }: ReviewInput) {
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

const stageOf = ({ purpose }: DeliveryReviewRoute): FlowReviewStageKey => {
  if (purpose === 'open' || purpose === 'propose') return 'pre_contract';
  return purpose === 'sign' ? 'signing' : 'fulfillment';
};

/** Within one contract an upstream request (or its confirmation) can enable a later request. */
function orderFulfillment(
  roots: FlowReviewNode[],
  byId: ReadonlyMap<string, FlowReviewNode>,
  edges: readonly DeliveryHypermediaEdge[],
) {
  const requests = new Map(
    roots
      .filter((n) => n.route.purpose === 'request')
      .map((n) => [n.route.entityRef, n]),
  );
  const prerequisites = new Map<string, Set<FlowReviewNode>>();
  for (const edge of edges) {
    if (!edge.rel.startsWith('next:')) continue;
    const source = byId.get(edge.fromRouteId)?.route;
    const target = byId.get(edge.toRouteId)?.route;
    if (!source || target?.purpose !== 'request') continue;
    for (const ref of requestRefs(source)) {
      const upstream = requests.get(ref);
      if (
        !upstream ||
        upstream.route.id === target.id ||
        upstream.route.contractRef !== target.contractRef
      )
        continue;
      const required = prerequisites.get(target.id) ?? new Set();
      required.add(upstream);
      prerequisites.set(target.id, required);
    }
  }
  const ordered: FlowReviewNode[] = [];
  const seen = new Set<string>();
  const visit = (node: FlowReviewNode) => {
    if (seen.has(node.route.id)) return;
    seen.add(node.route.id);
    prerequisites.get(node.route.id)?.forEach(visit);
    ordered.push(node);
  };
  roots.forEach(visit);
  return ordered;
}

export function buildFlowReviewTree(input: ReviewInput): FlowReviewTree {
  const routes = [...input.reviewRoutes].sort(
    (a, b) =>
      (a.contractRef ?? '').localeCompare(b.contractRef ?? '') ||
      a.id.localeCompare(b.id),
  );
  const writes = routes.filter((route) => route.purpose !== 'read');
  const reads = routes.filter((route) => route.purpose === 'read');
  const entitiesWithWrites = new Set(writes.map((route) => route.entityRef));
  const readsByEntity = groupBy(reads, (route) => route.entityRef);
  const next = groupBy(input.hypermedia, (edge) => edge.fromRouteId);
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
  const findingsFor = routeFindings(input);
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
      route,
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
      nextEdges: next.get(route.id) ?? [],
      ...findingsFor(route),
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
  const standaloneReads = reads
    .map(build)
    .filter((n) => !entitiesWithWrites.has(n.route.entityRef));
  const grouped = groupBy(roots, (node) => stageOf(node.route));
  const preContract = grouped.get('pre_contract') ?? [];
  const stages: FlowReviewStage[] = [
    {
      key: 'pre_contract',
      label: '签约前征询与提案',
      nodes: [
        ...preContract.filter((n) => n.route.purpose === 'open'),
        ...preContract.filter((n) => n.route.purpose === 'propose'),
      ],
    },
    { key: 'signing', label: '契约签署', nodes: grouped.get('signing') ?? [] },
    {
      key: 'fulfillment',
      label: '正常履约',
      nodes: orderFulfillment(
        grouped.get('fulfillment') ?? [],
        byRouteId,
        input.hypermedia,
      ),
    },
  ];
  const nodes = [...byRouteId.values()];
  return {
    stages,
    standaloneReads,
    byRouteId,
    stats: {
      primaryWriteCount: nodes.filter(
        (n) => n.route.method === 'POST' && n.flowLane === 'primary',
      ).length,
      breachBranchCount: writes.filter((r) => r.breachBranch).length,
      readCount: reads.length,
      uncoveredRequestCount: nodes.filter((n) => n.hasBreachCoverage === false)
        .length,
      breakingRouteCount: nodes.filter((n) => n.diffBadge === 'breaking')
        .length,
    },
  };
}
