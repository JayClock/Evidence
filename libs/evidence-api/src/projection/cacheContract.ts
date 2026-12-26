import {
  authHeadersOf,
  fixedProblem,
  type DeliveryProjectionPolicy,
} from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import type { DeliveryRoute } from './routes.js';

export interface ReadCacheContract {
  cacheControl: string;
  vary: readonly string[];
  supportsEtag: boolean;
}

export function withReadCacheContracts(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  { auth, cache }: DeliveryProjectionPolicy,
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
    if (route.domainWrite)
      return {
        ...route,
        cacheContract: {
          cacheControl: 'no-store',
          vary: [],
          supportsEtag: true,
        },
        responses: [
          ...route.responses,
          ...(route.domainWrite.requiresIfMatch
            ? [
                {
                  status: fixedProblem('request.preconditionFailed').status,
                  description: '缺少或已过期的聚合版本',
                },
              ]
            : []),
        ],
      };
    if (route.method !== 'GET') return route;
    const domain = domainContexts.has(route.contextRef);
    const supportsEtag =
      routes.some(
        (candidate) =>
          candidate.domainWrite && candidate.entityRef === route.entityRef,
      ) ||
      cache.etag === 'all-get' ||
      (cache.etag === 'terminal-and-domain' &&
        (domain ||
          (route.responseShape === 'item' &&
            terminalFacts.has(route.entityRef))));
    const headers = [
      ...cache.vary,
      ...(route.requiresAuth &&
      (auth.scheme === 'bearer' || auth.scheme === 'apiKey')
        ? authHeadersOf(auth)
        : []),
    ];
    const vary = [
      ...new Map(headers.map((name) => [name.toLowerCase(), name])).values(),
    ];
    return {
      ...route,
      cacheContract: {
        cacheControl: domain ? cache.domainPolicy : cache.evidencePolicy,
        vary,
        supportsEtag,
      },
      responses: supportsEtag
        ? [
            ...route.responses,
            { status: 304, description: '表示未修改；不返回响应体' },
            {
              status: fixedProblem('request.preconditionFailed').status,
              description: 'If-Match 前置条件不满足',
            },
          ]
        : route.responses,
    };
  });
}
