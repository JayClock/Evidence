import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { HypermediaGraph } from '../hypermedia/format.js';
import type { DeliveryRoute } from './routes.js';

export interface ReadCacheContract {
  cacheControl: 'private, no-cache';
  vary: readonly string[];
  supportsEtag: boolean;
}

/** Decide against the final hypermedia graph, never against a downstream view. */
export function withReadCacheContracts(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  graph: HypermediaGraph,
): DeliveryRoute[] {
  const domainContexts = new Set<string>();
  const dynamicItems = new Set<string>();
  for (const { id, category, kind } of document.entities) {
    if (category === 'context' && kind === 'domain') domainContexts.add(id);
    if (category === 'evidence' && kind === 'fulfillment_request')
      dynamicItems.add(id);
  }
  const dynamic = new Set([
    ...graph.affordances.map(({ sourceRouteId }) => sourceRouteId),
    ...graph.links.flatMap(({ sourceRouteId, rel }) =>
      rel === 'ev:result' || rel.startsWith('ev:child-') ? [sourceRouteId] : [],
    ),
  ]);
  // Collections may embed the canonical item's dynamic representation.
  for (const route of routes)
    if (
      route.method === 'GET' &&
      route.responseShape === 'item' &&
      dynamic.has(route.id)
    )
      dynamicItems.add(route.entityRef);
  return routes.map((route) => {
    if (route.method !== 'GET') return route;
    const supportsEtag =
      !dynamic.has(route.id) &&
      !dynamicItems.has(route.entityRef) &&
      (domainContexts.has(route.contextRef) || route.responseShape === 'item');
    const responses = route.responses.filter(({ status }) => status !== 304);
    return {
      ...route,
      cacheContract: {
        cacheControl: 'private, no-cache',
        vary: ['Accept', 'Authorization', 'x-evidence-role'],
        supportsEtag,
      },
      responses: supportsEtag
        ? [
            ...responses,
            { status: 304, description: '表示未修改；不返回响应体' },
          ]
        : responses,
    };
  });
}
