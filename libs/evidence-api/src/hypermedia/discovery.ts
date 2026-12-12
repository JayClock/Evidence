import { createSegmentAllocator, rawSegmentOf } from '@evidence/fulfillment';
import { allowedCallerRoleRefs } from '../projection/addressing.js';
import type { DeliveryRoute } from '../projection/routes.js';
import {
  halSelf,
  type HalLinkObject,
  type HypermediaPolicy,
} from './format.js';

export function rootEntries(routes: readonly DeliveryRoute[]) {
  const entries = routes.filter(
    (route) =>
      !route.path.includes('{') &&
      (route.responseShape === 'collection' ||
        (route.method === 'POST' &&
          !route.breachBranch &&
          !route.causalPredecessors?.length)),
  );
  const names = createSegmentAllocator(
    entries.map((route) => ({
      id: route.id,
      base:
        route.collectionRel?.slice(3) ??
        `${route.purpose}-${rawSegmentOf(route.entityKey)}`,
      seed: route.namingId,
    })),
  );
  return entries.map((route) => ({
    route,
    rel: `ev:${names.segmentOf(route.id)}` as const,
  }));
}

export function rootLinks(
  routes: readonly DeliveryRoute[],
  policy: HypermediaPolicy,
  role?: string,
  example = false,
) {
  const links: Record<string, HalLinkObject | HalLinkObject[]> = {
    ...halSelf('/', policy),
    'service-desc': { href: '/openapi.json', type: 'application/json' },
    ...(policy.serviceDocUrl && {
      'service-doc': { href: policy.serviceDocUrl },
    }),
    ...(policy.statusUrl && { status: { href: policy.statusUrl } }),
  };
  for (const { route, rel } of rootEntries(routes)) {
    const allowed = allowedCallerRoleRefs(route);
    if (!example && allowed.length && (!role || !allowed.includes(role)))
      continue;
    links[rel] = {
      href: route.path,
      title: route.summary,
    };
  }
  return links;
}

export function collectionLinks(
  route: DeliveryRoute,
  href: string,
  {
    total = 0,
    offset = 0,
    limit = route.pagination?.defaultPageSize,
    nextCursor,
  }: {
    total?: number;
    offset?: number;
    limit?: number;
    nextCursor?: string | null;
  },
) {
  const links: Record<string, HalLinkObject | HalLinkObject[]> = halSelf(
    href,
    route.hypermedia,
  );
  const style = route.pagination?.style;
  if (!style || style === 'none' || !limit) return links;
  const [path, query] = href.split('?');
  const at = (value?: string | number) => {
    const params = new URLSearchParams(query);
    params.delete(style);
    params.delete('limit');
    if (value !== undefined) params.set(style, String(value));
    params.set('limit', String(limit));
    const target = `${path}?${params}`;
    return { href: target, ...(target.includes('{') && { templated: true }) };
  };
  links.search = { href: `${path}{?${style},limit}`, templated: true };
  if (style === 'offset') {
    links.first = at(0);
    links.last = at(Math.max(0, Math.ceil(total / limit) - 1) * limit);
    if (offset > 0) links.prev = at(Math.max(0, offset - limit));
    if (offset + limit < total) links.next = at(offset + limit);
  } else {
    links.first = at();
    if (nextCursor) links.next = at(nextCursor);
  }
  return links;
}

export function lifecycleHeaders({
  deprecation,
  sunset,
}: HypermediaPolicy): Record<string, string> {
  return {
    ...(deprecation && {
      Deprecation: `@${Math.floor(Date.parse(deprecation) / 1000)}`,
    }),
    ...(sunset && { Sunset: new Date(sunset).toUTCString() }),
  };
}
