import { type DomainGraph } from '@evidence-poc/evidence-model-core';
import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { Diagnostic } from '../diagnostics.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import type { DeliveryRoute } from './routes.js';
import { bindStoryFlowsToRoutes } from './storyBinding.js';

export interface CandidateRouteEntry {
  route: DeliveryRoute;
  locked: boolean;
  selected: boolean;
}

export function computeLockedRouteIds(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  graph?: DomainGraph,
): ReadonlySet<string> {
  const locked = new Set<string>();
  const detailByEntity = new Map(
    routes
      .filter(
        ({ method, path, itemPath, responseShape }) =>
          method === 'GET' && path === itemPath && responseShape === 'item',
      )
      .map(({ entityRef, id }) => [entityRef, id]),
  );
  const polls = new Set<string>();
  for (const flow of bindStoryFlowsToRoutes(model, routes)) {
    for (const { workObjectRef } of flow.fixtures) {
      const detailId = detailByEntity.get(workObjectRef);
      if (detailId) locked.add(detailId);
    }
    for (const { route } of flow.steps) {
      if (!route) continue;
      locked.add(route.id);
      const detailId = detailByEntity.get(route.entityRef);
      if (!detailId) continue;
      locked.add(detailId);
      if (route.responses.some(({ status }) => status === 202))
        polls.add(detailId);
    }
  }
  if (polls.size) {
    for (const link of weaveHypermedia(model, routes, routes, graph).links)
      if (link.rel === 'ev:result' && polls.has(link.sourceRouteId))
        locked.add(link.targetRouteId);
  }
  return locked;
}

export function resolveEffectiveRoutes(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  selection?: ApiSelectionDocument,
  graph?: DomainGraph,
) {
  const lockedIds = computeLockedRouteIds(model, routes, graph);
  const optionalIds = new Set(selection?.selectedOptionalRouteIds);
  const knownIds = new Set(routes.map((route) => route.id));
  const candidateRoutes = routes.map((route): CandidateRouteEntry => {
    const locked = lockedIds.has(route.id);
    const selected = locked || optionalIds.has(route.id);
    return { route, locked, selected };
  });
  const diagnostics: Diagnostic[] = [...optionalIds]
    .filter((id) => !knownIds.has(id))
    .sort()
    .map((id) => ({
      code: 'API_SELECTION_STALE_ROUTE',
      severity: 'warning',
      targetRef: id,
      message: `候选接口已移除，请清理 selection.json 中的 ${id}`,
    }));
  return {
    candidateRoutes,
    effectiveRoutes: candidateRoutes
      .filter((entry) => entry.selected)
      .map((entry) => entry.route),
    diagnostics,
  };
}
