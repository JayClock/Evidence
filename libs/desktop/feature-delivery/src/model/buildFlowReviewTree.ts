import {
  byNegativeStatus,
  routeNegativeCasesOf,
  type RouteNegativeCase,
} from '@evidence-poc/evidence-acceptance/projection';
import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  indexSensorIssues,
  sensorOperationKey,
} from '@evidence-poc/evidence-agent-sensors/browser';
import { groupDefinedBy } from '@evidence-poc/evidence-schema';
import {
  buildFlowReviewTopology,
  type DomainResourceNode as Resource,
  type FlattenedBreachNode as Breach,
  type FlowReviewNode as Node,
  type FlowReviewStage as Stage,
  type FlowReviewTree as Tree,
} from '@evidence-poc/evidence-api/delivery';
import { deliveryNegativeStats } from './routeNegativeCases';

export function routeFindings({
  diff,
  issues,
}: Pick<ReviewInput, 'diff' | 'issues'>) {
  const changes = groupDefinedBy(diff?.changes ?? [], (change) =>
    change.operation && change.path
      ? sensorOperationKey(change.operation, change.path)
      : undefined,
  );
  const { byOperation, byTarget } = indexSensorIssues(issues);
  return (route: DeliveryReviewRoute) => {
    const key = sensorOperationKey(route.method, route.path);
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
    } as const;
  };
}

type RouteReviewDetails = ReturnType<ReturnType<typeof routeFindings>> & {
  readonly derivedDefenses: readonly RouteNegativeCase[];
  readonly negativeCases: readonly RouteNegativeCase[];
};

export type FlowReviewNode = Node<RouteReviewDetails>;
export type DomainResourceNode = Resource<RouteReviewDetails>;
export type FlattenedBreachNode = Breach<RouteReviewDetails>;
export type FlowReviewStage = Stage<RouteReviewDetails>;
export type FlowReviewTree = Tree<RouteReviewDetails> & {
  readonly negativeStats: ReturnType<typeof deliveryNegativeStats>;
  readonly stats: { readonly breakingRouteCount: number };
};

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

export function buildFlowReviewTree(input: ReviewInput): FlowReviewTree {
  const findingsFor = routeFindings(input);
  const tree = buildFlowReviewTopology(input, (route): RouteReviewDetails => {
    const derivedDefenses =
      input.preview.negativeDefenses[route.id]?.toSorted(byNegativeStatus) ??
      [];
    return {
      derivedDefenses,
      negativeCases: routeNegativeCasesOf(route, derivedDefenses),
      ...findingsFor(route),
    };
  });
  return {
    ...tree,
    negativeStats: deliveryNegativeStats(input),
    stats: {
      ...tree.stats,
      breakingRouteCount: [...tree.byRouteId.values()].filter(
        (node) => node.diffBadge === 'breaking',
      ).length,
    },
  };
}
