import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  ownerContextOf,
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { pairEdgeId } from '../adapter/domainToLayoutTree.js';
import { domainRuleDependencies } from './domainRuleDependencies.js';
import type {
  ArchitectureRoute,
  ApiNetworkProjection,
  HypermediaStatus,
  ArchitectureTopology,
  DevEdgeOverlay,
  DevNodeOverlay,
  DevOverlaySnapshot,
  EvolutionStabilityTier,
  ArchitectureContextKind,
} from './types.js';

const tierOfContext: Record<ArchitectureContextKind, EvolutionStabilityTier> = {
  channel: 'volatile_edge',
  fulfillment: 'core_skeleton',
  domain: 'domain_policy',
  capability: 'volatile_edge',
};

export const EVOLUTION_TIER_LABELS = {
  core_skeleton: '核心骨架',
  domain_policy: '策略独立演化',
  volatile_edge: '高频变化边界',
} satisfies Record<EvolutionStabilityTier, string>;

const syncSign = {
  couplingStatus: 'neutral',
  flowMode: 'sync_sign',
  badge: '同步签约切换',
} as const;
const asyncWait = {
  couplingStatus: 'neutral',
  flowMode: 'async_wait',
  badge: '异步履约窗口',
} as const;
const asyncCapability = {
  couplingStatus: 'neutral',
  flowMode: 'async_capability',
  badge: '异步能力协作',
} as const;
const domainRead = {
  couplingStatus: 'neutral',
  flowMode: 'domain_read',
  badge: '领域只读调用',
} as const;
const domainSubject = {
  couplingStatus: 'neutral',
  flowMode: 'domain_read',
  badge: '领域对象引用',
} as const;

const contextPair = (from: string, to: string, viaRef?: string) =>
  JSON.stringify([from, to, viaRef]);

export function buildDevOverlay(
  graph: DomainGraph,
  topology: ArchitectureTopology | null,
  network: ApiNetworkProjection | null,
): DevOverlaySnapshot {
  const contexts = new Map(
    topology?.contexts.map((service) => [
      service.id,
      {
        contextId: service.id,
        contextKind: service.kind,
        stabilityTier: tierOfContext[service.kind],
        routePrefixes: service.routePrefixes,
        summary: service.notes,
      },
    ]),
  );
  const signing = new Set<string>();
  const capabilities = new Set<string>();
  const domainReads = new Set<string>();
  const subjects = new Set<string>();
  for (const { from, to, kind, mode, viaRef } of topology?.links ?? []) {
    if (kind === 'signs' && mode === 'sync') signing.add(contextPair(from, to));
    if (kind === 'capability' && mode === 'async')
      capabilities.add(contextPair(from, to, viaRef));
    if (kind === 'reads' && mode === 'reference')
      domainReads.add(contextPair(from, to));
    if (kind === 'subject' && mode === 'reference')
      subjects.add(contextPair(from, to, viaRef));
  }

  const routeNodes =
    network?.nodes.filter(({ kind }) => kind === 'route') ?? [];
  const routesByEntity = new Map<string, typeof routeNodes>();
  for (const route of routeNodes) {
    if (!route.entityRef) continue;
    const group = routesByEntity.get(route.entityRef) ?? [];
    group.push(route);
    routesByEntity.set(route.entityRef, group);
  }
  const broken =
    network?.prunedEdges.filter(({ brokenByOverlay }) => brokenByOverlay) ?? [];
  const brokenEntities = new Set(
    broken.flatMap(({ sourceEntityRef, targetEntityRef }) =>
      [sourceEntityRef, targetEntityRef].filter(
        (ref): ref is string => ref !== undefined,
      ),
    ),
  );
  const unreachableRoutes = routeNodes.filter(
    ({ pruned, reachable }) => !pruned && !reachable,
  );
  const unreachableEntities = new Set(
    unreachableRoutes.flatMap(({ entityRef }) =>
      entityRef ? [entityRef] : [],
    ),
  );
  const modelEdges = new Map<string, string>();
  const protocolEdges = new Map<
    string,
    DevOverlaySnapshot['protocolEdges'][number]
  >();
  const pairKey = (source: string, target: string) =>
    JSON.stringify([source, target].sort());
  const waitPoints = new Set<string>();
  const edges = new Map<string, DevEdgeOverlay>();
  const directPairs = new Set<string>();
  for (const edge of graph.relationships()) {
    const source = graph.getEntity(edge.sourceRef);
    const target = graph.getEntity(edge.targetRef);
    if (!source || !target) continue;
    const key = pairKey(source.id, target.id);
    if (edge.kind === 'references' || !modelEdges.has(key))
      modelEdges.set(key, edge.id);
    if (
      edge.kind === 'references' &&
      !edge.terminalRemedyKind &&
      (edge.flowKind ?? 'primary') === 'primary' &&
      isFulfillmentConfirmation(source) &&
      isFulfillmentRequest(target) &&
      source.contextRef === target.contextRef
    ) {
      directPairs.add(pairEdgeId(target.id, source.id));
      edges.set(edge.id, asyncWait);
      continue;
    }

    const from = contexts.get(ownerContextOf(source) ?? '');
    const to = contexts.get(ownerContextOf(target) ?? '');
    if (!from || !to || from === to) continue;
    if (
      edge.kind === 'plays_role' &&
      isFulfillmentConfirmation(source) &&
      capabilities.has(contextPair(from.contextId, to.contextId, target.id))
    ) {
      edges.set(edge.id, asyncCapability);
    } else if (edge.kind === 'references') {
      if (
        isContractEntity(source) &&
        target.kind === 'proposal' &&
        signing.has(contextPair(to.contextId, from.contextId))
      ) {
        edges.set(edge.id, syncSign);
      } else if (
        subjects.has(contextPair(from.contextId, to.contextId, target.id))
      ) {
        edges.set(edge.id, domainSubject);
      } else if (
        to.contextKind === 'domain' &&
        target.kind !== 'thing' &&
        target.category !== 'context' &&
        domainReads.has(contextPair(from.contextId, to.contextId))
      ) {
        edges.set(edge.id, domainRead);
      }
    }
  }

  for (const { request, confirmations } of graph.fulfillmentPairs()) {
    if (confirmations.length === 0) continue;
    waitPoints.add(request.id);
    for (const confirmation of confirmations) {
      const id = pairEdgeId(request.id, confirmation.id);
      if (!directPairs.has(id)) {
        edges.set(id, asyncWait);
        modelEdges.set(pairKey(request.id, confirmation.id), id);
      }
    }
  }

  for (const {
    id,
    sourceContextRef,
    targetContextRef,
  } of domainRuleDependencies(graph)) {
    const from = contexts.get(sourceContextRef)?.contextId;
    const to = contexts.get(targetContextRef)?.contextId;
    if (
      from !== undefined &&
      to !== undefined &&
      domainReads.has(contextPair(from, to))
    )
      edges.set(id, domainRead);
  }

  const nodes = new Map<string, DevNodeOverlay>();
  let isolatedSocketCount = 0;
  let calculatorCount = 0;
  for (const entity of graph.entities()) {
    if (entity.category === 'context') continue;
    const isSocket = entity.category === 'role' && entity.kind === 'evidence';
    // Domain calculators are ordinary named roles/resources in the model.
    const isCalculator =
      (entity.kind === 'domain' || entity.kind === 'thing') &&
      (/计算器|计价器|测算器/.test(entity.label) ||
        /calculator/i.test(entity.name));
    if (isSocket) isolatedSocketCount++;
    if (isCalculator) calculatorCount++;
    const projectedRoutes = routesByEntity.get(entity.id) ?? [];
    const routes = projectedRoutes.flatMap<ArchitectureRoute>(
      ({ method, path, exposure, pruned }) =>
        !pruned && method && path && exposure
          ? [{ method, path, exposure }]
          : [],
    );
    nodes.set(entity.id, {
      stabilityTier:
        contexts.get(entity.contextRef ?? '')?.stabilityTier ??
        (isSocket ? 'volatile_edge' : undefined),
      isSocket,
      isCalculator,
      asyncWaitPoint: waitPoints.has(entity.id),
      routes,
      projectionHealth: brokenEntities.has(entity.id)
        ? 'broken'
        : unreachableEntities.has(entity.id)
          ? 'unreachable'
          : projectedRoutes.some(({ pruned }) => pruned)
            ? 'partial_pruned'
            : routes.length
              ? 'reachable'
              : undefined,
      isEntrypoint: projectedRoutes.some(({ isEntrypoint }) => isEntrypoint),
    });
  }
  let exposedCouplingCount = 0;
  for (const edge of graph.relationships()) {
    const flow = edges.get(edge.id);
    if (
      !edge.terminalRemedyKind &&
      relationshipCapabilities(graph, edge).canRoleify
    ) {
      exposedCouplingCount++;
      edges.set(edge.id, {
        ...flow,
        couplingStatus: 'exposed_coupling',
        badge: '未隔离直连',
        actionableRoleify: {
          targetConfirmationRef: edge.sourceRef,
          providerConfirmationRef: edge.targetRef,
        },
      });
    } else if (nodes.get(edge.targetRef)?.isSocket) {
      edges.set(edge.id, {
        ...flow,
        couplingStatus: 'isolated_socket',
        badge: '已隔离插槽',
      });
    }
  }
  const priority: Record<HypermediaStatus, number> = {
    active: 0,
    breach: 1,
    broken_overlay: 2,
  };
  for (const edge of [...(network?.edges ?? []), ...broken]) {
    const {
      sourceEntityRef: sourceRef,
      targetEntityRef: targetRef,
      layer,
      rel,
      brokenByOverlay,
    } = edge;
    if (
      !sourceRef ||
      !targetRef ||
      sourceRef === targetRef ||
      !nodes.has(sourceRef) ||
      !nodes.has(targetRef)
    )
      continue;
    const branchRef = edge.affordance?.breachBranch?.relationshipRef;
    const modeled =
      branchRef && graph.getRelationship(branchRef)
        ? branchRef
        : modelEdges.get(pairKey(sourceRef, targetRef));
    if (
      !modeled &&
      layer !== 'transition' &&
      layer !== 'breach' &&
      !brokenByOverlay
    )
      continue;
    const id =
      modeled ?? `api-network:${JSON.stringify([sourceRef, targetRef])}`;
    if (!modeled) protocolEdges.set(id, { id, sourceRef, targetRef });
    const previous = edges.get(id);
    const status = brokenByOverlay
      ? 'broken_overlay'
      : layer === 'breach'
        ? 'breach'
        : 'active';
    edges.set(id, {
      couplingStatus: 'neutral',
      ...previous,
      hypermediaStatus:
        previous?.hypermediaStatus &&
        priority[previous.hypermediaStatus] > priority[status]
          ? previous.hypermediaStatus
          : status,
      rels: [...new Set([...(previous?.rels ?? []), rel])],
    });
  }
  return {
    contexts,
    nodes,
    edges,
    protocolEdges: [...protocolEdges.values()],
    brokenEntityRefs: [...brokenEntities].filter((ref) => nodes.has(ref)),
    unreachableEntityRefs: [...unreachableEntities].filter((ref) =>
      nodes.has(ref),
    ),
    summary: {
      contextCount: contexts.size,
      calculatorCount,
      exposedCouplingCount,
      isolatedSocketCount,
      reachableRouteCount: routeNodes.filter(({ reachable }) => reachable)
        .length,
      totalRouteCount: routeNodes.filter(({ pruned }) => !pruned).length,
      brokenChainCount: broken.length,
      unreachableRouteCount: unreachableRoutes.length,
    },
  };
}
