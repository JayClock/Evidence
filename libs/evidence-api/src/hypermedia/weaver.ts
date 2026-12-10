import {
  findCanonicalDetailRoute,
  isProposalContractRead,
  routeRequestRefs,
} from '../projection/routeHelpers.js';
import {
  isFulfillmentRequest,
  isContextEntity,
  isEvidenceEntity,
  isRoleEntity,
  isParticipantEntity,
  domainHierarchy,
  type DomainModelDocument,
} from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import {
  buildRouteAddresses,
  createSegmentAllocator,
  createEntitySegmentAllocator,
  rawSegmentOf,
} from '@evidence/fulfillment';
import {
  buildDeliveryRoutes,
  type DeliveryRoute,
} from '../projection/routes.js';
import {
  type AffordanceProperty,
  type HypermediaLink,
  type HypermediaAffordance,
  type HypermediaGraph,
} from './format.js';

export * from './format.js';

const propertyTypes: Partial<Record<string, AffordanceProperty['type']>> = {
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
  candidates?: readonly DeliveryRoute[],
  graph = createDomainGraph(document),
): HypermediaGraph => {
  candidates ??= buildDeliveryRoutes(document, undefined, graph);
  // Allocate relation names across the entire address space.
  const byId = new Map(candidates.map((route) => [route.id, route]));
  for (const route of effectiveRoutes) byId.set(route.id, route);
  const routes = [...byId.values()];
  const included = new Set(effectiveRoutes.map((route) => route.id));
  const navigable = (edge: HypermediaLink | HypermediaAffordance) =>
    included.has(edge.sourceRouteId) && included.has(edge.targetRouteId);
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
    findCanonicalDetailRoute(forEntity(ref), ref);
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
    if (route.method === 'POST' && route.breachBranch) {
      const source = detailOf(route.breachBranch.breachedRequestRef);
      if (source) {
        addAction(source, route);
        for (const result of itemsOf(route.entityRef)) {
          addLink(result, source, 'ev:breached-request', 'single');
        }
        const result = detailOf(route.entityRef);
        if (result)
          addLink(source, result, 'ev:remedy', 'many', result.entityKey);
      }
    }
  }
  const contextualReadOf = (parent: string, child: string) =>
    byId.get(`route.list-from-${parent}.${child}`) ??
    byId.get(`route.read-from-${parent}.${child}`);
  const addresses = new Map(
    buildRouteAddresses(document, graph).map(({ id, path }) => [id, path]),
  );
  const segmentOf = (route: DeliveryRoute) =>
    (addresses.get(route.id) ?? route.path).split('/').at(-1)!;
  for (const route of routes) {
    if (route.method === 'GET' && route.breachBranch) {
      const source = detailOf(route.breachBranch.breachedRequestRef);
      const namespace =
        route.breachBranch.kind === 'escalation' ? 'handoffs' : 'compensations';
      if (source)
        addLink(
          source,
          route,
          `ev:child-${namespace}-${segmentOf(route)}`,
          'single',
        );
    }
    if (route.purpose !== 'request' || route.contractRef === null) continue;
    const source = detailOf(route.contractRef);
    const target =
      byId.get(`route.ledger.${route.entityRef}`) ??
      contextualReadOf(route.contractRef, route.entityRef);
    if (source && target)
      addLink(source, target, `ev:child-${segmentOf(route)}`, 'single');
  }
  const domainRoots = new Set<string>();
  for (const context of document.entities) {
    if (!isContextEntity(context) || context.kind !== 'domain') continue;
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
      for (const route of siblings.values()) {
        const path = addresses.get(route.id) ?? route.path;
        const parts = path.split('/');
        if (parts.at(-1)?.startsWith('{')) parts.pop();
        addLink(source, route, `ev:child-${parts.at(-1)!}`, 'single');
      }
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
      !isEvidenceEntity(entity) ||
      (entity.kind !== 'rfp' && entity.kind !== 'proposal') ||
      entity.anchorRef === undefined
    )
      continue;
    const anchor = detailOf(entity.anchorRef);
    const entryPurpose = entity.kind === 'rfp' ? 'open' : 'propose';
    const entry = forEntity(entity.id).find(
      ({ purpose }) => purpose === entryPurpose,
    );
    const child = contextualReadOf(entity.anchorRef, entity.id);
    if (anchor && entry && child) {
      addAction(anchor, entry);
      addLink(anchor, child, `ev:child-${segmentOf(entry)}`, 'single');
    }
    linkParticipant(entity.id, entity.anchorRef);
  }
  const socketSegments = createEntitySegmentAllocator(
    document.entities.flatMap((entity) =>
      isRoleEntity(entity) && entity.kind === 'evidence' ? [entity.id] : [],
    ),
    keyOf,
  );
  const providersOf = (socket: string) =>
    graph.confirmationProvidersOf(socket).flatMap(({ id }) => {
      const route = detailOf(id);
      return route ? [route] : [];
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
      isParticipantEntity(dependent) &&
      isParticipantEntity(prerequisite) &&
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
    if (!isEvidenceEntity(dependent)) continue;
    if (isRoleEntity(prerequisite) && prerequisite.kind === 'evidence') {
      if (!isFulfillmentRequest(dependent))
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
    if (isParticipantEntity(prerequisite)) {
      linkParticipant(dependent.id, prerequisite.id);
      continue;
    }
    if (!isEvidenceEntity(prerequisite)) continue;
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
      if (upstream) {
        const child = contextualReadOf(prerequisite.id, dependent.id);
        if (upstreamRel === 'ev:rfp') {
          const proposals = child ?? byId.get(`route.list.${dependent.id}`);
          if (proposals)
            addLink(
              upstream,
              proposals,
              'ev:proposals',
              'single',
              proposals.entityKey,
            );
        } else if (child) {
          addLink(upstream, child, 'ev:contracts', 'many', child.entityKey);
        }
      }
    } else if (
      !isFulfillmentRequest(dependent) &&
      !isFulfillmentRequest(prerequisite)
    ) {
      const child = detailOf(dependent.id);
      const parent = detailOf(prerequisite.id);
      if (child && parent) {
        addLink(parent, child, 'ev:downstream', 'many', child.entityKey);
        addLink(child, parent, 'ev:upstream', 'many', parent.entityKey);
      }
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
    for (const ref of routeRequestRefs(confirm)) {
      const request = detailOf(ref);
      if (request)
        for (const source of results)
          addLink(source, request, 'ev:request', 'many', request.entityKey);
      const trace =
        contextualReadOf(ref, confirm.entityRef) ??
        forEntity(confirm.entityRef).find(
          (route) =>
            route.responseShape === 'collection' && route.requestRef === ref,
        );
      if (trace)
        for (const source of itemsOf(ref))
          addLink(source, trace, 'ev:confirmations', 'many', confirm.entityKey);
    }
  }
  // Every representation of an item exposes the same navigation, except for
  // the intentionally reduced contract index in a pre-contract channel.
  for (const route of routes) {
    if (route.responseShape !== 'item' || isProposalContractRead(route))
      continue;
    const detail = detailOf(route.entityRef);
    if (!detail || detail === route) continue;
    for (const link of [...links.values()]) {
      if (link.sourceRouteId !== detail.id || link.rel === 'self') continue;
      addLink(
        route,
        byId.get(link.targetRouteId)!,
        link.rel,
        link.cardinality,
        link.name,
      );
    }
    for (const target of actions.get(detail.id)?.values() ?? [])
      addAction(route, target);
  }
  // An RFP can accept more than one model of proposal.
  const proposalsBySource = new Map<string, HypermediaLink[]>();
  for (const link of links.values()) {
    if (link.rel !== 'ev:proposals') continue;
    const group = proposalsBySource.get(link.sourceRouteId) ?? [];
    group.push(link);
    proposalsBySource.set(link.sourceRouteId, group);
  }
  for (const group of proposalsBySource.values())
    if (group.length > 1) for (const link of group) link.cardinality = 'many';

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
      const actionKey = keys.segmentOf(target.id);
      affordances.push({
        sourceRouteId,
        targetRouteId: target.id,
        rel: `ev:${actionKey}`,
        actionKey,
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
