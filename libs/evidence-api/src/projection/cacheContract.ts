import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { DeliveryRoute } from './routes.js';

export interface ReadCacheContract {
  cacheControl: 'private, no-cache';
  vary: readonly string[];
  supportsEtag: boolean;
}

/** All representations, including dynamic navigation, require private revalidation. */
export function withReadCacheContracts(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
): DeliveryRoute[] {
  const domainContexts = new Set<string>();
  const terminalFacts = new Set<string>();
  for (const { id, category, kind } of document.entities) {
    if (category === 'context' && kind === 'domain') domainContexts.add(id);
    if (
      category === 'evidence' &&
      (kind === 'fulfillment_confirmation' || kind === 'other_evidence')
    )
      terminalFacts.add(id);
  }
  return routes.map((route) => {
    if (route.method !== 'GET') return route;
    // Adding a link to an immutable receipt must not remove its conditional GET contract.
    // Its validator covers the whole selected representation (including navigation).
    const supportsEtag =
      domainContexts.has(route.contextRef) ||
      (route.responseShape === 'item' && terminalFacts.has(route.entityRef));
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
