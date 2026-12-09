import type { DomainGraph } from '@evidence/model-core';
import type {
  ApiNetworkProjection,
  LiveChainEdge,
  LiveChainOverlaySnapshot,
  LiveChainState,
  LiveChainStatus,
  LiveChainStepState,
} from './types.js';

export function liveChainStatus(
  step: LiveChainStepState,
  cases: LiveChainState['caseReceipts'],
): LiveChainStatus {
  if (step.receipt && !step.receipt.passed) return 'failed';
  if (
    step.caseIds.some(
      (id) => cases[id]?.passed && (cases[id]?.status ?? 0) >= 400,
    )
  )
    return 'guard';
  if (step.receipt?.status === 202) return 'async';
  if (step.receipt) return 'passed';
  return step.url ? 'ready' : 'locked';
}

/** Only a resolved, runnable navigation from session state activates the edge. */
export function projectLiveChainOverlay(
  graph: Pick<DomainGraph, 'getEntity'>,
  network: ApiNetworkProjection | undefined,
  chainState: LiveChainState,
): LiveChainOverlaySnapshot {
  const steps = chainState.steps.filter(({ entityId }) =>
    graph.getEntity(entityId),
  );
  const byRef = new Map(steps.map((step) => [step.ref, step]));
  const nodes = new Map<string, { ref: string; status: LiveChainStatus }[]>();
  const edges: LiveChainEdge[] = [];
  for (const step of steps) {
    const group = nodes.get(step.entityId) ?? [];
    group.push({
      ref: step.ref,
      status: liveChainStatus(step, chainState.caseReceipts),
    });
    nodes.set(step.entityId, group);
    const nav = step.navigation;
    if (nav.kind === 'entry') continue;
    const upstream = byRef.get(nav.fromStepRef);
    if (!upstream || upstream.entityId === step.entityId) continue;
    const label =
      nav.kind === 'follow-hal'
        ? nav.rel
        : nav.kind === 'follow-template'
          ? `_templates.${nav.key}`
          : 'Location';
    const breach =
      network?.edges.some(
        (edge) =>
          edge.layer === 'breach' &&
          !edge.brokenByOverlay &&
          edge.sourceEntityRef === upstream.entityId &&
          edge.targetId === step.routeId,
      ) ?? false;
    edges.push({
      source: upstream.entityId,
      target: step.entityId,
      stepRef: step.ref,
      label,
      available: !!step.url,
      breach,
    });
  }
  return { nodes, edges };
}
