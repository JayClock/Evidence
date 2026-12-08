import type {
  FactInstance,
  FulfillmentRuntime,
} from '@evidence-poc/evidence-fulfillment';
import type { DeliveryRoute } from '../../projection/routes.js';
import {
  isEvidenceOwnerLink,
  renderHypermedia,
  type HypermediaFormat,
  type HypermediaGraph,
} from '../format.js';

export function boundPath(
  template: string,
  route: DeliveryRoute,
  facts: readonly FactInstance[],
) {
  let complete = true;
  const path = template.replace(/\{([^{}]+)\}/gu, (_, name: string) => {
    const matches = facts.filter(
      (f) => f.entityRef === route.parameterEntityRefs[name],
    );
    if (matches.length !== 1) {
      complete = false;
      return '';
    }
    return encodeURIComponent(matches[0]!.instanceId);
  });
  return complete ? path : undefined;
}
export function renderRuntimeHypermedia(
  graph: HypermediaGraph,
  runtime: FulfillmentRuntime,
  instanceId: string,
  actingRoleRef: string | undefined,
  asOf: string,
  options: {
    route: DeliveryRoute;
    routes: readonly DeliveryRoute[];
    format?: HypermediaFormat;
  },
) {
  const { route, routes, format } = options;
  const fact = runtime.get(instanceId)!;
  const lineage = (f: FactInstance) => [
    f,
    ...runtime
      .ancestors(f.instanceId)
      .filter((p) => p.entityRef !== f.entityRef),
  ];
  const facts = lineage(fact);
  const ready = new Set(
    runtime
      .affordancesOf(instanceId, actingRoleRef, asOf)
      .filter((a) => a.status === 'ready')
      .map((a) => a.routeId),
  );
  const targets = new Map(routes.map((r) => [r.id, r]));
  const outgoing = graph.links.filter(
    (link) => link.sourceRouteId === route.id,
  );
  const links = outgoing.flatMap((link) => {
    const target = targets.get(link.targetRouteId);
    if (!target) return [];
    if (isEvidenceOwnerLink(link)) {
      const refs = new Set(
        outgoing
          .filter(({ rel }) => rel === link.rel)
          .map(({ targetRouteId }) => targets.get(targetRouteId)?.entityRef),
      );
      const candidates = facts.filter(({ entityRef }) => refs.has(entityRef));
      // Earlier revisions and renewals can also be in the lineage. Link to the closest owner.
      const nearest = candidates.filter(
        (candidate) =>
          !candidates.some(
            (other) =>
              other !== candidate &&
              runtime
                .ancestors(other.instanceId)
                .some(({ instanceId }) => instanceId === candidate.instanceId),
          ),
      );
      const [owner] = nearest;
      if (nearest.length !== 1 || owner!.entityRef !== target.entityRef)
        return [];
      const href = boundPath(link.href, target, [owner!]);
      return href ? [{ ...link, href, templated: false }] : [];
    }
    if (link.rel === 'ev:result' || link.rel.startsWith('ev:child-')) {
      const descendants = runtime
        .instances()
        .filter(
          (child) =>
            child.entityRef === target.entityRef &&
            runtime
              .ancestors(child.instanceId)
              .some((p) => p.instanceId === instanceId),
        );
      return descendants.flatMap((child) => {
        const href = boundPath(target.itemPath, target, lineage(child));
        return href ? [{ ...link, href, templated: false }] : [];
      });
    }
    const href = boundPath(link.href, target, facts);
    return href ? [{ ...link, href, templated: false }] : [];
  });
  // Only one resource may occupy a scalar relation. Drafts with several results
  // still need to expose every concrete receipt.
  for (const link of links)
    if (
      link.cardinality === 'single' &&
      links.some((other) => other !== link && other.rel === link.rel)
    )
      link.cardinality = 'many';
  const affordances = graph.affordances
    .filter((a) => a.sourceRouteId === route.id && ready.has(a.targetRouteId))
    .flatMap((action) => {
      const target = targets.get(action.targetRouteId);
      const path = target && boundPath(action.target, target, facts);
      return path ? [{ ...action, target: path }] : [];
    });
  return renderHypermedia({ links, affordances }, route.id, {
    format,
    selfHref: boundPath(route.itemPath, route, facts),
    includeConditionalTemplates: true,
  });
}
