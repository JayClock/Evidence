import {
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkEdge,
  type DeliveryRoute,
} from '@evidence/api/delivery';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  NetworkCoverage,
} from './types.js';

const succeeded = ({ status }: AcceptanceStep) => status >= 200 && status < 300;

/** Measure authored Story coverage of the selected projection's actionable graph. */
export function networkCoverageOf(
  network: ApiNetwork,
  flows: readonly AcceptanceFlow[],
  domainReads: readonly DeliveryRoute[] = [],
  domainWrites: readonly DeliveryRoute[] = [],
): NetworkCoverage {
  const { incoming, outgoing } = indexApiNetwork(network);
  const visitedRoutes = new Set<string>();
  const covered = new Set<string>();
  const canonicalRoutes = (routeId: string) => [
    routeId,
    ...(outgoing.get(routeId) ?? [])
      .filter(({ rel }) => rel === 'self')
      .map(({ targetId }) => targetId),
  ];
  for (const flow of flows) {
    if (flow.origin !== 'authored') continue;
    const byRef = new Map(flow.steps.map((step) => [step.ref, step]));
    for (const step of flow.steps) {
      if (!succeeded(step)) continue;
      visitedRoutes.add(step.route.id);
      // A required link is checked on this exact response.
      for (const edge of outgoing.get(step.route.id) ?? []) {
        if (!edge.affordance) continue;
        if (step.requiredLinkRels.includes(edge.rel)) covered.add(edge.id);
      }
      const actions = (incoming.get(step.route.id) ?? []).filter(
        (edge) => edge.affordance && !covered.has(edge.id),
      );
      if (!actions.length) continue;
      const navigation = step.navigation;
      if (navigation.kind === 'follow-hal') {
        const producer = byRef.get(navigation.fromStepRef);
        for (const edge of actions) {
          const matches = edge.rel === navigation.rel;
          if (matches && producer?.route.id === edge.sourceId)
            covered.add(edge.id);
        }
      }
      // A breach Story can bind the conditional write by path. The successful
      // dependency establishes the source instance even when no link is asserted.
      const pending = [...step.dependencies];
      const visited = new Set<string>();
      const sources = new Set<string>();
      for (const ref of pending) {
        if (visited.has(ref)) continue;
        visited.add(ref);
        const dependency = byRef.get(ref);
        if (!dependency) continue;
        pending.push(...dependency.dependencies);
        if (succeeded(dependency))
          for (const id of canonicalRoutes(dependency.route.id))
            sources.add(id);
      }
      for (const edge of actions)
        if (edge.layer === 'breach' && sources.has(edge.sourceId))
          covered.add(edge.id);
    }
  }
  const summarize = (layer: ApiNetworkEdge['layer']) => {
    const edges = network.edges.filter((edge) => edge.layer === layer);
    const uncovered = edges
      .filter(({ id }) => !covered.has(id))
      .map(({ id, sourceId, targetId, rel }) => ({
        id,
        sourceId,
        targetId,
        rel,
      }));
    const total = edges.length;
    const count = total - uncovered.length;
    return {
      total,
      covered: count,
      ratio: total ? count / total : 1,
      uncovered,
    };
  };
  function endpoints(domainReads: readonly DeliveryRoute[]) {
    const total = domainReads.length;
    const uncovered = domainReads
      .filter(({ id }) => !visitedRoutes.has(id))
      .map(({ id, contextRef, entityRef, responseShape }) => ({
        id,
        sourceId: contextRef,
        targetId: entityRef,
        rel: responseShape,
      }));
    const count = total - uncovered.length;
    return {
      total,
      covered: count,
      ratio: total ? count / total : 1,
      uncovered,
    };
  }
  return {
    ...(domainReads.length && { domainRead: endpoints(domainReads) }),
    ...(domainWrites.length && { domainWrite: endpoints(domainWrites) }),
    transition: summarize('transition'),
    breach: summarize('breach'),
  };
}
