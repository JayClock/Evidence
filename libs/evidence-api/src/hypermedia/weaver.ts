import {
  domainHierarchy,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type { ApiJourneyStep } from '../types.js';
import { allowedCallerRoleRefs } from '../projection/addressing.js';
import {
  createDomainGraph,
  createSegmentAllocator,
  createEntitySegmentAllocator,
  pluralSegmentOf,
  rawSegmentOf,
} from '@evidence-poc/evidence-model-core';
import {
  buildDeliveryRoutes,
  type DeliveryRoute,
} from '../projection/routes.js';
import {
  type HalFormsProperty,
  type HypermediaLink,
  type HypermediaAffordance,
  type HypermediaGraph,
} from './format.js';

export * from './format.js';

const propertyTypes: Partial<Record<string, HalFormsProperty['type']>> = {
  int: 'number',
  uint: 'number',
  double: 'number',
  decimal: 'number',
  date: 'date',
};

/** References describe possible navigation, never runtime readiness or permissions. */
export const weaveHypermedia = (
  document: DomainModelDocument,
  effectiveRoutes: readonly DeliveryRoute[],
  candidates: readonly DeliveryRoute[] = buildDeliveryRoutes(document),
): HypermediaGraph => {
  // Allocate relation names on the entire address space, including route overlays.
  const byId = new Map(candidates.map((route) => [route.id, route]));
  for (const route of effectiveRoutes) byId.set(route.id, route);
  const routes = [...byId.values()];
  const included = new Set(effectiveRoutes.map((route) => route.id));
  const navigable = (edge: HypermediaLink | HypermediaAffordance) =>
    included.has(edge.sourceRouteId) && included.has(edge.targetRouteId);
  const graph = createDomainGraph(document);
  const keyOf = (ref: string) => graph.getEntity(ref)!.key;
  const links = new Map<string, HypermediaLink>();
  const actions = new Map<string, Map<string, DeliveryRoute>>();
  const byEntity = new Map<string, DeliveryRoute[]>();
  for (const route of routes) {
    const group = byEntity.get(route.entityRef) ?? [];
    group.push(route);
    byEntity.set(route.entityRef, group);
  }
  const forEntity = (ref: string) => byEntity.get(ref) ?? [];
  const itemsOf = (ref: string) =>
    forEntity(ref).filter(({ responseShape }) => responseShape === 'item');
  const detailOf = (ref: string) =>
    forEntity(ref).find(
      (route) =>
        route.method === 'GET' &&
        route.path === route.itemPath &&
        route.responseShape === 'item',
    );
  const addLink = (
    source: DeliveryRoute,
    target: DeliveryRoute,
    rel: HypermediaLink['rel'],
    cardinality: HypermediaLink['cardinality'],
    name?: string,
  ) => {
    links.set(`${source.id}\0${rel}\0${target.id}`, {
      sourceRouteId: source.id,
      targetRouteId: target.id,
      rel,
      href: target.path,
      templated: target.path.includes('{'),
      cardinality,
      ...(name === undefined ? {} : { name }),
    });
  };
  const addAction = (source: DeliveryRoute, target: DeliveryRoute) => {
    const targets = actions.get(source.id) ?? new Map<string, DeliveryRoute>();
    targets.set(target.id, target);
    actions.set(source.id, targets);
  };
  for (const route of routes) {
    const target =
      route.responseShape === 'collection' ? route : detailOf(route.entityRef);
    if (target) addLink(route, target, 'self', 'single');
    if (
      route === target &&
      route.responseShape === 'item' &&
      route.contractRef &&
      route.contractRef !== route.entityRef
    ) {
      const contract = detailOf(route.contractRef);
      if (contract) addLink(route, contract, 'ev:contract', 'single');
    }
    if (route.breachBranch) {
      const source = detailOf(route.breachBranch.breachedRequestRef);
      if (source) addAction(source, route);
    }
  }
  const domainRoots = new Set<string>();
  for (const context of document.entities) {
    if (context.category !== 'context' || context.kind !== 'domain') continue;
    const { roots, parents } = domainHierarchy(document, context);
    for (const { id } of roots) domainRoots.add(id);
    const children = new Map<string, Map<string, DeliveryRoute>>();
    for (const [child, candidates] of parents) {
      if (candidates.size !== 1) continue;
      const [parent] = candidates;
      const route =
        forEntity(child).find(
          ({ responseShape }) => responseShape === 'collection',
        ) ?? detailOf(child);
      if (!route) continue;
      const siblings = children.get(parent) ?? new Map<string, DeliveryRoute>();
      siblings.set(child, route);
      children.set(parent, siblings);
    }
    for (const [parent, siblings] of children) {
      const source = detailOf(parent);
      if (!source) continue;
      const segments = createEntitySegmentAllocator(
        [...siblings.keys()],
        keyOf,
        (key, ref) =>
          siblings.get(ref)?.responseShape === 'collection'
            ? pluralSegmentOf(key)
            : rawSegmentOf(key),
      );
      for (const [ref, route] of siblings)
        addLink(source, route, `ev:child-${segments.segmentOf(ref)}`, 'single');
    }
  }
  const linkParticipant = (dependent: string, participantRef: string) => {
    const target = detailOf(participantRef);
    if (!target) return;
    const rel =
      graph.getEntity(participantRef)?.kind === 'party'
        ? 'ev:party'
        : 'ev:subject';
    for (const source of itemsOf(dependent))
      addLink(source, target, rel, 'many', target.entityKey);
  };
  for (const entity of document.entities) {
    if (
      entity.category !== 'evidence' ||
      (entity.kind !== 'rfp' && entity.kind !== 'proposal') ||
      entity.anchorRef === undefined
    )
      continue;
    const anchor = detailOf(entity.anchorRef);
    const entryPurpose = entity.kind === 'rfp' ? 'open' : 'propose';
    const entry = forEntity(entity.id).find(
      ({ purpose }) => purpose === entryPurpose,
    );
    if (anchor && entry) addAction(anchor, entry);
    linkParticipant(entity.id, entity.anchorRef);
  }
  const socketSegments = createEntitySegmentAllocator(
    document.entities.flatMap((entity) =>
      entity.category === 'role' && entity.kind === 'evidence'
        ? [entity.id]
        : [],
    ),
    keyOf,
  );
  const providersOf = (socket: string) =>
    graph.incoming(socket).flatMap((edge) => {
      const provider = graph.getEntity(edge.sourceRef);
      if (
        edge.kind !== 'plays_role' ||
        provider?.category !== 'evidence' ||
        provider.kind !== 'fulfillment_confirmation'
      )
        return [];
      const target = detailOf(provider.id);
      return target ? [target] : [];
    });
  for (const edge of document.relationships) {
    if (
      edge.kind !== 'references' ||
      (edge.flowKind ?? 'primary') !== 'primary'
    )
      continue;
    const dependent = graph.getEntity(edge.sourceRef);
    const prerequisite = graph.getEntity(edge.targetRef);
    if (
      dependent?.category === 'participant' &&
      prerequisite?.category === 'participant' &&
      dependent.contextRef === prerequisite.contextRef &&
      domainRoots.has(dependent.id) &&
      domainRoots.has(prerequisite.id)
    ) {
      const source = detailOf(dependent.id);
      const target = detailOf(prerequisite.id);
      if (source && target)
        addLink(source, target, 'ev:related', 'many', prerequisite.key);
      continue;
    }
    if (dependent?.category !== 'evidence') continue;
    if (prerequisite?.category === 'role' && prerequisite.kind === 'evidence') {
      if (dependent.kind !== 'fulfillment_request')
        for (const target of providersOf(prerequisite.id))
          for (const source of itemsOf(dependent.id))
            addLink(
              source,
              target,
              `ev:capability-${socketSegments.segmentOf(prerequisite.id)}`,
              'many',
              target.entityKey,
            );
      continue;
    }
    if (prerequisite?.category === 'participant') {
      linkParticipant(dependent.id, prerequisite.id);
      continue;
    }
    if (prerequisite?.category !== 'evidence') continue;
    const upstreamRel =
      dependent.kind === 'proposal' && prerequisite.kind === 'rfp'
        ? 'ev:rfp'
        : dependent.kind === 'contract' && prerequisite.kind === 'proposal'
          ? 'ev:proposal'
          : undefined;
    if (upstreamRel) {
      const detail = detailOf(dependent.id);
      const upstream = detailOf(prerequisite.id);
      if (detail && upstream) addLink(detail, upstream, upstreamRel, 'single');
    }
    const targets = forEntity(dependent.id).filter((route) => {
      if (route.method !== 'POST' || route.breachBranch) return false;
      if (dependent.kind === 'contract' && prerequisite.kind === 'proposal') {
        // Overlay paths are presentation; the signing entrance still belongs to this proposal.
        return (
          route.id === `route.sign-from-${prerequisite.id}.${dependent.id}`
        );
      }
      return !route.id.startsWith('route.sign-from-');
    });
    for (const source of itemsOf(prerequisite.id))
      for (const target of targets) addAction(source, target);
  }
  const singletonConfirmations = new Set(
    graph
      .fulfillmentConfirmations()
      .flatMap(({ entity, topologyKind }) =>
        topologyKind === 'exclusive_singleton' ? [entity.id] : [],
      ),
  );
  for (const {
    request,
    confirmations,
    confirmationRoles,
  } of graph.fulfillmentPairs()) {
    const source = detailOf(request.id);
    if (!source) continue;
    const cardinality =
      confirmationRoles.length === 0 &&
      confirmations.length === 1 &&
      singletonConfirmations.has(confirmations[0]!.id)
        ? 'single'
        : 'many';
    for (const confirmation of confirmations) {
      const target = detailOf(confirmation.id);
      if (target)
        addLink(source, target, 'ev:result', cardinality, target.entityKey);
    }
    for (const role of confirmationRoles)
      for (const target of providersOf(role.id))
        addLink(source, target, 'ev:result', 'many', target.entityKey);
  }
  // Trace the projected request owners, including those reached through other confirmations.
  for (const confirm of routes) {
    if (confirm.purpose !== 'confirm') continue;
    const results = itemsOf(confirm.entityRef);
    for (const ref of confirm.requestRefs ??
      (confirm.requestRef ? [confirm.requestRef] : [])) {
      const request = detailOf(ref);
      if (request)
        for (const source of results)
          addLink(source, request, 'ev:request', 'many', request.entityKey);
      const trace = forEntity(confirm.entityRef).find(
        (route) =>
          route.responseShape === 'collection' && route.requestRef === ref,
      );
      if (trace)
        for (const source of itemsOf(ref))
          addLink(source, trace, 'ev:confirmations', 'many', confirm.entityKey);
    }
  }
  const affordances: HypermediaAffordance[] = [];
  for (const [sourceRouteId, targets] of actions) {
    const keys = createSegmentAllocator(
      [...targets.values()].map((route) => ({
        id: route.id,
        base: `${route.purpose}-${rawSegmentOf(route.entityKey)}`,
        seed: route.namingId,
      })),
    );
    for (const target of targets.values()) {
      const templateKey = keys.segmentOf(target.id);
      affordances.push({
        sourceRouteId,
        targetRouteId: target.id,
        rel: `ev:${templateKey}`,
        templateKey,
        title: target.summary,
        target: target.path,
        contentType: 'application/json',
        properties: target.fields.map(
          ({ name, label, required, valueType }) => {
            const type = Object.hasOwn(propertyTypes, valueType)
              ? propertyTypes[valueType]
              : undefined;
            return {
              name,
              prompt: label,
              required,
              ...(type === undefined ? {} : { type }),
            };
          },
        ),
        ...(target.breachBranch === undefined
          ? {}
          : { breachBranch: target.breachBranch }),
      });
    }
  }
  const routeNames = new Map(routes.map(({ id, namingId }) => [id, namingId]));
  const compareEdges = (
    a: HypermediaLink | HypermediaAffordance,
    b: HypermediaLink | HypermediaAffordance,
  ) =>
    routeNames
      .get(a.sourceRouteId)!
      .localeCompare(routeNames.get(b.sourceRouteId)!) ||
    a.rel.localeCompare(b.rel) ||
    routeNames
      .get(a.targetRouteId)!
      .localeCompare(routeNames.get(b.targetRouteId)!);
  return {
    links: [...links.values()].filter(navigable).sort(compareEdges),
    affordances: affordances.filter(navigable).sort(compareEdges),
  };
};

/** A graph of possible steps; branches and cycles remain graphs, not an invented sequence. */
export const deriveJourneys = (
  routes: readonly DeliveryRoute[],
  affordances: readonly HypermediaAffordance[],
): ApiJourneyStep[] => {
  const steps = routes
    .filter((route) => route.method === 'POST')
    .flatMap((route) =>
      allowedCallerRoleRefs(route).map((roleRef) => ({
        id: `step.${route.id}.${roleRef}`,
        roleRef,
        routeId: route.id,
        method: route.method,
        path: route.path,
        purpose: route.purpose,
        nextPossibleSteps: [] as string[],
      })),
    );
  const routeById = new Map(routes.map((route) => [route.id, route]));
  for (const step of steps) {
    const next = new Set(
      affordances
        .filter(
          (action) =>
            action.sourceRouteId === step.routeId ||
            (action.breachBranch !== undefined &&
              routeById.get(step.routeId)?.entityRef ===
                action.breachBranch.breachedRequestRef),
        )
        .map((action) => action.targetRouteId),
    );
    step.nextPossibleSteps = steps
      .filter((candidate) => next.has(candidate.routeId))
      .map((candidate) => candidate.id)
      .sort();
  }
  return steps.sort((a, b) => a.id.localeCompare(b.id));
};
