import type {
  DeliveryBreachBranch,
  DeliveryRoute,
} from '../projection/routes.js';

export type HypermediaFormat = 'hal' | 'hal-forms';

export const HYPERMEDIA_MEDIA_TYPES = {
  hal: 'application/hal+json',
  'hal-forms': 'application/prs.hal-forms+json',
} as const satisfies Record<HypermediaFormat, string>;

export const EVIDENCE_CURIE = {
  name: 'ev',
  href: 'https://evidence.local/rels/{rel}',
  templated: true,
} as const;

export const halSelf = (href: string) => ({
  curies: [{ ...EVIDENCE_CURIE }],
  self: { href, ...(href.includes('{') && { templated: true }) },
});

/** Generated HAL-FORMS contracts register their template component even with no selected routes. */
export function hypermediaFormatOf(contract: object): HypermediaFormat {
  const components = 'components' in contract && contract.components;
  const schemas =
    components &&
    typeof components === 'object' &&
    'schemas' in components &&
    components.schemas;
  return schemas &&
    typeof schemas === 'object' &&
    Object.hasOwn(schemas, 'HALFormsTemplates')
    ? 'hal-forms'
    : 'hal';
}

export interface HypermediaLink {
  sourceRouteId: string;
  targetRouteId: string;
  rel: 'self' | `ev:${string}`;
  href: string;
  templated: boolean;
  cardinality: 'single' | 'many';
  name?: string;
}

export interface HalFormsProperty {
  name: string;
  prompt: string;
  required: boolean;
  type?: 'number' | 'date';
}

export interface HypermediaAffordance {
  sourceRouteId: string;
  targetRouteId: string;
  rel: `ev:${string}`;
  templateKey: string;
  title: string;
  target: string;
  contentType: 'application/json';
  properties: readonly HalFormsProperty[];
  /** A documented possibility; evaluated against a resource instance by its owner. */
  breachBranch?: DeliveryBreachBranch;
}

export const halLinkPointer = (rel: string): string =>
  `_links[${JSON.stringify(rel)}].href`;

export const halFormsTemplatePointer = ({
  templateKey,
}: Pick<HypermediaAffordance, 'templateKey'>): string =>
  `_templates[${JSON.stringify(templateKey)}]`;

export const hypermediaActionPointer = (
  affordance: Pick<HypermediaAffordance, 'rel' | 'templateKey'>,
  format: HypermediaFormat,
): string =>
  format === 'hal-forms'
    ? halFormsTemplatePointer(affordance)
    : halLinkPointer(affordance.rel);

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
}

export interface HalFormsTemplate {
  title: string;
  method: 'POST';
  target: string;
  contentType: HypermediaAffordance['contentType'];
  properties: readonly HalFormsProperty[];
}

interface RenderOptions {
  selfHref?: string;
  format?: HypermediaFormat;
  includeConditionalTemplates?: boolean;
}

/** Static URI templates describe possible targets; callers bind and authorize them at runtime. */
export const halLinksFor = (
  links: readonly HypermediaLink[],
  affordances: readonly HypermediaAffordance[],
  routeId: string,
  { format = 'hal', includeConditionalTemplates = false }: RenderOptions = {},
): Record<string, HalLinkObject | HalLinkObject[]> => {
  const rendered = new Map<string, HalLinkObject | HalLinkObject[]>([
    ['curies', [{ ...EVIDENCE_CURIE }]],
  ]);
  const outgoing = links.filter((link) => link.sourceRouteId === routeId);
  for (const edge of outgoing) {
    const { rel, href, cardinality, templated, name } = edge;
    // Static examples cannot choose the proposal of a contract with several entrances.
    if (
      templated &&
      isEvidenceOwnerLink(edge) &&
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
  if (format === 'hal') {
    for (const action of affordances) {
      if (
        action.sourceRouteId !== routeId ||
        (action.breachBranch && !includeConditionalTemplates)
      )
        continue;
      rendered.set(action.rel, {
        href: action.target,
        ...(action.target.includes('{') && { templated: true }),
      });
    }
  }
  return Object.fromEntries(rendered);
};

export const halTemplatesFor = (
  affordances: readonly HypermediaAffordance[],
  routeId: string,
  includeConditionalTemplates = false,
): Record<string, HalFormsTemplate> =>
  Object.fromEntries(
    affordances
      .filter(
        (action) =>
          action.sourceRouteId === routeId &&
          (includeConditionalTemplates || !action.breachBranch),
      )
      .map(({ templateKey, title, target, contentType, properties }) => [
        templateKey,
        { title, method: 'POST', target, contentType, properties },
      ]),
  );

export const renderHypermedia = (
  { links, affordances }: HypermediaGraph,
  routeId: string,
  options: RenderOptions = {},
) => {
  const _links = halLinksFor(links, affordances, routeId, options);
  if (!_links.self && options.selfHref)
    _links.self = halSelf(options.selfHref).self;
  const _templates =
    options.format === 'hal-forms'
      ? halTemplatesFor(
          affordances,
          routeId,
          options.includeConditionalTemplates,
        )
      : {};
  return { _links, ...(Object.keys(_templates).length > 0 && { _templates }) };
};
