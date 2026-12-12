import type {
  DeliveryBreachBranch,
  DeliveryRoute,
} from '../projection/routes.js';

export const HAL_MEDIA_TYPE = 'application/hal+json';

export const EVIDENCE_CURIE = {
  name: 'ev',
  href: 'https://evidence.local/rels/{rel}',
  templated: true,
} as const;

export const halSelf = (href: string) => ({
  curies: [{ ...EVIDENCE_CURIE }],
  self: { href, ...(href.includes('{') && { templated: true }) },
});

export interface HypermediaLink {
  sourceRouteId: string;
  targetRouteId: string;
  rel:
    | 'self'
    | 'first'
    | 'prev'
    | 'next'
    | 'last'
    | 'search'
    | 'collection'
    | 'up'
    | 'start'
    | 'status'
    | 'service-desc'
    | 'service-doc'
    | 'service-meta'
    | `ev:${string}`;
  href: string;
  templated: boolean;
  cardinality: 'single' | 'many';
  name?: string;
}

export interface HypermediaAffordance {
  sourceRouteId: string;
  targetRouteId: string;
  rel: `ev:${string}`;
  actionKey: string;
  title: string;
  target: string;
  /** A documented possibility; evaluated against a resource instance by its owner. */
  breachBranch?: DeliveryBreachBranch;
}

export const halLinkPointer = (rel: string): string =>
  `_links[${JSON.stringify(rel)}].href`;

export const OPEN_REQUEST_STATE_SAMPLE = {
  name: 'requestState',
  label: '履约请求状态',
  required: false,
  value: 'open',
} as const;

export const routeOpensRequest = (
  route: Pick<DeliveryRoute, 'purpose'>,
  expectedStatus: number,
): boolean =>
  expectedStatus >= 200 &&
  expectedStatus < 300 &&
  (route.purpose === 'request' || route.purpose === 'compensate');

/** A successful write's initial state, for example representations only. */
export const withOpenRequestStateSample = (body: unknown): unknown =>
  body && typeof body === 'object' && !Array.isArray(body)
    ? {
        ...body,
        [OPEN_REQUEST_STATE_SAMPLE.name]: OPEN_REQUEST_STATE_SAMPLE.value,
      }
    : body;

export interface HypermediaGraph {
  links: readonly HypermediaLink[];
  affordances: readonly HypermediaAffordance[];
}

export function isEvidenceOwnerLink({ rel }: HypermediaLink): boolean {
  return rel === 'ev:contract' || rel === 'ev:rfp' || rel === 'ev:proposal';
}

export interface HalLinkObject {
  href: string;
  templated?: boolean;
  name?: string;
  title?: string;
  type?: string;
  deprecation?: string;
  profile?: string;
  hreflang?: string;
}

interface RenderOptions {
  selfHref?: string;
  includeConditionalActions?: boolean;
}

/** Static URI templates describe possible targets; callers bind and authorize them at runtime. */
export const halLinksFor = (
  links: readonly HypermediaLink[],
  affordances: readonly HypermediaAffordance[],
  routeId: string,
  { includeConditionalActions = false }: RenderOptions = {},
): Record<string, HalLinkObject | HalLinkObject[]> => {
  const rendered = new Map<string, HalLinkObject | HalLinkObject[]>([
    ['curies', [{ ...EVIDENCE_CURIE }]],
  ]);
  const outgoing = links.filter((link) => link.sourceRouteId === routeId);
  for (const edge of outgoing) {
    const { rel, href, cardinality, templated, name } = edge;
    // Static examples cannot select a causal owner when several entrances are possible.
    if (
      templated &&
      (isEvidenceOwnerLink(edge) || rel === 'ev:breached-request') &&
      outgoing.some((other) => other !== edge && other.rel === rel)
    )
      continue;
    const link = {
      href,
      ...(templated && { templated }),
      ...(name === undefined ? {} : { name }),
    };
    const group = rendered.get(rel);
    if (group === undefined)
      rendered.set(rel, cardinality === 'single' ? link : [link]);
    else if (cardinality === 'many' && Array.isArray(group)) group.push(link);
    else
      throw new Error(
        `Conflicting HAL link cardinality for ${rel} on ${routeId}`,
      );
  }
  for (const action of affordances) {
    if (
      action.sourceRouteId !== routeId ||
      (action.breachBranch && !includeConditionalActions)
    )
      continue;
    rendered.set(action.rel, {
      href: action.target,
      title: action.title,
      ...(action.target.includes('{') && { templated: true }),
    });
  }
  return Object.fromEntries(rendered);
};

export const renderHypermedia = (
  { links, affordances }: HypermediaGraph,
  routeId: string,
  options: RenderOptions = {},
) => {
  const _links = halLinksFor(links, affordances, routeId, options);
  if (!_links.self && options.selfHref)
    _links.self = halSelf(options.selfHref).self;
  return { _links };
};
