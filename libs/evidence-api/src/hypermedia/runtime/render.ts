import type { FactInstance, FulfillmentRuntime } from '@evidence/fulfillment';
import type { DeliveryRoute } from '../../projection/routes.js';
import {
  isEvidenceOwnerLink,
  renderHypermedia,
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
export interface RuntimeHypermediaRoutes {
  route: DeliveryRoute;
  routes: readonly DeliveryRoute[];
}

export function bindRuntimeHypermedia(
  graph: HypermediaGraph,
  runtime: FulfillmentRuntime,
  instanceId: string,
  actingRoleRef: string | undefined,
  asOf: string,
  { route, routes }: RuntimeHypermediaRoutes,
) {
  const fact = runtime.get(instanceId)!;
  const lineage = (f: FactInstance) => [
    f,
    ...runtime
      .ancestors(f.instanceId)
      .filter((p) => p.entityRef !== f.entityRef),
  ];
  const facts = lineage(fact);
  const nearest = (candidates: readonly FactInstance[]) =>
    candidates.filter(
      (candidate) =>
        !candidates.some(
          (other) =>
            other !== candidate &&
            runtime
              .ancestors(other.instanceId)
              .some(({ instanceId }) => instanceId === candidate.instanceId),
        ),
    );
  const ready = new Set(
    runtime
      .affordancesOf(instanceId, actingRoleRef, asOf)
      .filter((a) => a.status === 'ready')
      .map((a) => a.routeId),
  );
  const targets = new Map(routes.map((r) => [r.id, r]));
  const creationOf = (f: FactInstance) =>
    'creationRouteId' in f && f.creationRouteId
      ? targets.get(f.creationRouteId)
      : undefined;
  const outgoing = graph.links.filter(
    (link) => link.sourceRouteId === route.id,
  );
  const links = outgoing.flatMap((link) => {
    const target = targets.get(link.targetRouteId);
    if (!target) return [];
    if (link.rel === 'ev:subject' || link.rel === 'ev:party') {
      return facts
        .filter(
          (parent) => parent !== fact && parent.entityRef === target.entityRef,
        )
        .flatMap((parent) => {
          const href = boundPath(link.href, target, lineage(parent));
          return href ? [{ ...link, href, templated: false }] : [];
        });
    }
    if (isEvidenceOwnerLink(link)) {
      const refs = new Set(
        outgoing
          .filter(({ rel }) => rel === link.rel)
          .map(({ targetRouteId }) => targets.get(targetRouteId)?.entityRef),
      );
      const candidates = facts.filter(({ entityRef }) => refs.has(entityRef));
      // Earlier revisions and renewals can also be in the lineage. Link to the closest owner.
      const [owner, ambiguous] = nearest(candidates);
      if (!owner || ambiguous || owner.entityRef !== target.entityRef)
        return [];
      const href = boundPath(link.href, target, [owner]);
      return href ? [{ ...link, href, templated: false }] : [];
    }
    if (link.rel === 'ev:breached-request' || link.rel === 'ev:upstream') {
      const branch =
        link.rel === 'ev:breached-request'
          ? creationOf(fact)?.breachBranch
          : undefined;
      if (branch && branch.breachedRequestRef !== target.entityRef) return [];
      const refs =
        link.rel === 'ev:upstream' || branch
          ? new Set([target.entityRef])
          : new Set(
              outgoing
                .filter(({ rel }) => rel === link.rel)
                .map(
                  ({ targetRouteId }) => targets.get(targetRouteId)?.entityRef,
                ),
            );
      const owners = nearest(
        facts.filter((parent) => parent !== fact && refs.has(parent.entityRef)),
      );
      return owners
        .filter((parent) => parent.entityRef === target.entityRef)
        .flatMap((parent) => {
          const href = boundPath(link.href, target, lineage(parent));
          return href ? [{ ...link, href, templated: false }] : [];
        });
    }
    if (
      ['ev:result', 'ev:remedy', 'ev:downstream', 'ev:contracts'].includes(
        link.rel,
      ) ||
      (target.responseShape === 'item' &&
        (link.rel.startsWith('ev:child-') ||
          ['ev:proposals', 'ev:rfps', 'ev:confirmations'].includes(link.rel)))
    ) {
      const descendants = runtime.instances().filter((child) => {
        if (child.entityRef !== target.entityRef) return false;
        const creation = creationOf(child);
        if (
          target.breachBranch &&
          creation &&
          creation.breachBranch?.relationshipRef !==
            target.breachBranch.relationshipRef
        )
          return false;
        if (
          creation &&
          ((link.rel === 'ev:remedy' &&
            creation.breachBranch?.breachedRequestRef !== fact.entityRef) ||
            (link.rel === 'ev:contracts' &&
              creation.id !==
                `route.sign-from-${fact.entityRef}.${child.entityRef}`))
        )
          return false;
        return nearest(
          runtime
            .ancestors(child.instanceId)
            .filter((parent) => parent.entityRef === fact.entityRef),
        ).some((parent) => parent.instanceId === instanceId);
      });
      const paths = new Set(
        descendants.flatMap((child) => {
          const href = boundPath(link.href, target, lineage(child));
          return href ? [href] : [];
        }),
      );
      return [...paths].map((href) => ({ ...link, href, templated: false }));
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
  return {
    links,
    affordances,
    selfHref: boundPath(route.itemPath, route, facts),
  };
}

export function renderRuntimeHypermedia(
  graph: HypermediaGraph,
  runtime: FulfillmentRuntime,
  instanceId: string,
  actingRoleRef: string | undefined,
  asOf: string,
  options: RuntimeHypermediaRoutes,
) {
  const bound = bindRuntimeHypermedia(
    graph,
    runtime,
    instanceId,
    actingRoleRef,
    asOf,
    options,
  );
  return renderHypermedia(bound, options.route.id, {
    policy: options.route.hypermedia,
    selfHref: bound.selfHref,
    includeConditionalActions: true,
  });
}
