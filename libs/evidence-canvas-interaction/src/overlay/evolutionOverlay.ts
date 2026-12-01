import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import { isDomainComponent } from '@evidence-poc/evidence-schema';
import type {
  ArchitectureService,
  ElasticityServiceKind,
  EvolutionEdgeOverlay,
  EvolutionOverlaySnapshot,
  EvolutionStabilityTier,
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

export function buildEvolutionOverlay(
  graph: DomainGraph,
  services: readonly ArchitectureService[],
): EvolutionOverlaySnapshot {
  const contexts = new Map(
    services.map(({ kind, contextRef }) => {
      const tier = tierOfService[kind];
      return [contextRef, { tier, label: EVOLUTION_TIER_LABELS[tier] }];
    }),
  );

  const nodes = new Map<
    string,
    { tier: EvolutionStabilityTier; isSocket: boolean; isCalculator: boolean }
  >();
  const sockets = new Set<string>();
  let calculatorCount = 0;
  for (const entity of graph.entities()) {
    if (entity.category === 'context') continue;
    const isSocket = entity.category === 'role' && entity.kind === 'evidence';
    const isCalculator = isDomainComponent(entity);
    if (isSocket) sockets.add(entity.id);
    if (isCalculator) calculatorCount++;
    const tier = isCalculator
      ? 'domain_policy'
      : (contexts.get(entity.contextRef ?? '')?.tier ??
        (isSocket ? 'volatile_edge' : undefined));
    if (tier) nodes.set(entity.id, { tier, isSocket, isCalculator });
  }

  const edges = new Map<string, EvolutionEdgeOverlay>();
  let exposedCouplingCount = 0;
  for (const edge of graph.relationships()) {
    if (sockets.has(edge.targetRef)) {
      edges.set(edge.id, { status: 'isolated_socket', badge: '变化点已隔离' });
    } else if (
      !edge.terminalRemedyKind &&
      relationshipCapabilities(graph, edge).canRoleify
    ) {
      edges.set(edge.id, {
        status: 'exposed_coupling',
        badge: '未隔离直连',
        actionableRoleify: {
          targetConfirmationRef: edge.sourceRef,
          providerConfirmationRef: edge.targetRef,
        },
      });
      exposedCouplingCount++;
    }
  }

  return {
    contexts,
    nodes,
    edges,
    summary: {
      isolatedSocketCount: sockets.size,
      exposedCouplingCount,
      calculatorCount,
    },
  };
}
