import { isCanonicalDetailRoute } from './routeHelpers.js';
import { type DomainGraph } from '@evidence/model-core';
import type { ApiSelectionDocument } from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';
import type { Diagnostic } from '../diagnostics.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import type { DeliveryRoute } from './routes.js';
import { bindStoryFlowsToRoutes } from './storyBinding.js';

export interface CandidateRouteEntry {
  route: DeliveryRoute;
  locked: boolean;
  selected: boolean;
}

function includeContextualReads(
  routes: readonly DeliveryRoute[],
  selected: Set<string>,
  exposeTopLevelCollections: boolean,
) {
  const entrances = new Set(
    routes
      .filter(({ id, method }) => method === 'POST' && selected.has(id))
      .map(({ path }) => path),
  );
  for (const route of routes)
    if (
      route.method === 'GET' &&
      (route.path.includes('{') ||
        (exposeTopLevelCollections && route.responseShape === 'collection')) &&
      entrances.has(route.path)
    )
      selected.add(route.id);
}

export function computeLockedRouteIds(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  graph?: DomainGraph,
  exposeTopLevelCollections = true,
): ReadonlySet<string> {
  const locked = new Set<string>();
  const routeIds = new Set(routes.map(({ id }) => id));
  const detailByEntity = new Map(
    routes
      .filter(isCanonicalDetailRoute)
      .map(({ entityRef, id }) => [entityRef, id]),
  );
  for (const story of model.domainStories ?? [])
    for (const step of story.steps) {
      const id = `route.${step.operation}.${step.entityRef}`;
      if (routeIds.has(id)) locked.add(id);
      const detail = detailByEntity.get(step.entityRef);
      if (detail) locked.add(detail);
    }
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
  includeContextualReads(routes, locked, exposeTopLevelCollections);
  return locked;
}

export function resolveEffectiveRoutes(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  selection?: ApiSelectionDocument,
  graph?: DomainGraph,
  exposeTopLevelCollections = true,
) {
  const lockedIds = computeLockedRouteIds(
    model,
    routes,
    graph,
    exposeTopLevelCollections,
  );
  const optionalIds = new Set(selection?.selectedOptionalRouteIds);
  const knownIds = new Set(routes.map((route) => route.id));
  const selectedIds = new Set([...lockedIds, ...optionalIds]);
  for (const route of routes)
    if (route.domainWrite && selectedIds.has(route.id))
      selectedIds.add(`route.read.${route.entityRef}`);
  includeContextualReads(routes, selectedIds, exposeTopLevelCollections);
  const candidateRoutes = routes.map((route): CandidateRouteEntry => {
    const locked = lockedIds.has(route.id);
    const selected = selectedIds.has(route.id);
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
