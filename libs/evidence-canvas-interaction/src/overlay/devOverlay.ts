import {
  contextIdOf,
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { pairEdgeId } from '../adapter/domainToLayoutTree.js';
import { domainRuleDependencies } from './domainRuleDependencies.js';
import type {
  ArchitectureRoute,
  ArchitectureRouteBinding,
  ArchitectureTopology,
  DevEdgeOverlay,
  DevNodeOverlay,
  DevOverlaySnapshot,
  EvolutionStabilityTier,
  ElasticityServiceKind,
} from './types.js';

const tierOfService: Record<ElasticityServiceKind, EvolutionStabilityTier> = {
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

const servicePair = (from: string, to: string, viaRef?: string) =>
  JSON.stringify([from, to, viaRef]);

export function buildDevOverlay(
  graph: DomainGraph,
  topology: ArchitectureTopology | null,
  routes: readonly ArchitectureRouteBinding[],
): DevOverlaySnapshot {
  const contexts = new Map(
    topology?.services.map((service) => [
      service.contextRef,
      {
        serviceId: service.id,
        serviceKind: service.kind,
        stabilityTier: tierOfService[service.kind],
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
    if (kind === 'signs' && mode === 'sync') signing.add(servicePair(from, to));
    if (kind === 'capability' && mode === 'async')
      capabilities.add(servicePair(from, to, viaRef));
    if (kind === 'reads' && mode === 'reference')
      domainReads.add(servicePair(from, to));
    if (kind === 'subject' && mode === 'reference')
      subjects.add(servicePair(from, to, viaRef));
  }

  const routesByEntity = new Map<string, ArchitectureRoute[]>();
  for (const { entityRef, method, path, exposure } of routes) {
    const group = routesByEntity.get(entityRef) ?? [];
    group.push({ method, path, exposure });
    routesByEntity.set(entityRef, group);
  }
  const waitPoints = new Set<string>();
  const edges = new Map<string, DevEdgeOverlay>();
  const directPairs = new Set<string>();
  for (const edge of graph.relationships()) {
    const source = graph.getEntity(edge.sourceRef);
    const target = graph.getEntity(edge.targetRef);
    if (!source || !target) continue;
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

    const from = contexts.get(contextIdOf(source) ?? '');
    const to = contexts.get(contextIdOf(target) ?? '');
    if (!from || !to || from === to) continue;
    if (
      edge.kind === 'plays_role' &&
      isFulfillmentConfirmation(source) &&
      capabilities.has(servicePair(from.serviceId, to.serviceId, target.id))
    ) {
      edges.set(edge.id, asyncCapability);
    } else if (edge.kind === 'references') {
      if (
        isContractEntity(source) &&
        target.kind === 'proposal' &&
        signing.has(servicePair(to.serviceId, from.serviceId))
      ) {
        edges.set(edge.id, syncSign);
      } else if (
        subjects.has(servicePair(from.serviceId, to.serviceId, target.id))
      ) {
        edges.set(edge.id, domainSubject);
      } else if (
        to.serviceKind === 'domain' &&
        target.kind !== 'thing' &&
        target.category !== 'context' &&
        domainReads.has(servicePair(from.serviceId, to.serviceId))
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
      if (!directPairs.has(id)) edges.set(id, asyncWait);
    }
  }

  for (const {
    id,
    sourceContextRef,
    targetContextRef,
  } of domainRuleDependencies(graph)) {
    const from = contexts.get(sourceContextRef)?.serviceId;
    const to = contexts.get(targetContextRef)?.serviceId;
    if (
      from !== undefined &&
      to !== undefined &&
      domainReads.has(servicePair(from, to))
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
    nodes.set(entity.id, {
      stabilityTier:
        contexts.get(entity.contextRef ?? '')?.stabilityTier ??
        (isSocket ? 'volatile_edge' : undefined),
      isSocket,
      isCalculator,
      asyncWaitPoint: waitPoints.has(entity.id),
      routes: routesByEntity.get(entity.id) ?? [],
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
  return {
    contexts,
    nodes,
    edges,
    summary: {
      serviceCount: contexts.size,
      calculatorCount,
      exposedCouplingCount,
      isolatedSocketCount,
    },
  };
}
