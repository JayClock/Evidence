import {
  renderHypermedia,
  type HypermediaAffordance,
  type HypermediaFormat,
  type HypermediaGraph,
  type HypermediaLink,
} from './hypermedia.js';

export type LinkDecision =
  | { available: true; parameters: Readonly<Record<string, string>> }
  | { available: false | 'unknown' };

interface RuntimeHypermediaInput extends HypermediaGraph {
  format?: HypermediaFormat;
  routeId: string;
  decideLink: (link: HypermediaLink) => LinkDecision;
  decideAffordance: (affordance: HypermediaAffordance) => LinkDecision;
}

function bind(template: string, decision: LinkDecision): string | undefined {
  if (decision.available !== true) return undefined;
  let bound = true;
  const href = template.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const value = Object.hasOwn(decision.parameters, name)
      ? decision.parameters[name]
      : undefined;
    if (!value || value === '.' || value === '..') {
      bound = false;
      return '';
    }
    return encodeURIComponent(value);
  });
  return bound ? href : undefined;
}

/** The resource owner decides availability against current state and caller; write handlers recheck it. */
export const resolveRuntimeHypermedia = ({
  format = 'hal',
  links,
  affordances,
  routeId,
  decideLink,
  decideAffordance,
}: RuntimeHypermediaInput) =>
  renderHypermedia(
    {
      links: links.flatMap((link) => {
        if (link.sourceRouteId !== routeId) return [];
        const href = bind(link.href, decideLink(link));
        return href === undefined ? [] : [{ ...link, href, templated: false }];
      }),
      affordances: affordances.flatMap((action) => {
        if (action.sourceRouteId !== routeId) return [];
        const target = bind(action.target, decideAffordance(action));
        return target === undefined ? [] : [{ ...action, target }];
      }),
    },
    routeId,
    { format, includeConditionalTemplates: true },
  );
