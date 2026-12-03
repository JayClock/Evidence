import {
  domainHierarchy,
  isAttributeSourceReference,
  type ContextEntityAST,
  type DomainModelDocument,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import {
  createDomainGraph,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';

import { serviceIdOf } from './segments.js';
import { buildDeliveryRoutes, type DeliveryRoute } from './routes.js';

/**
 * Candidate capability boundaries; co-location and transport are deployment decisions.
 *
 * The boundary is the Contract Context, not the noun. Splitting by table would
 * put one agreement's request and confirmation in two services and make every
 * close a distributed transaction; splitting by Context keeps each promise and
 * its answer together. What crosses a boundary is a document, never a row: a
 * signature, an external confirmation, a domain answer.
 *
 * Four kinds cover the whole model:
 *
 * - `channel` — the pre-contract Context: enquiry and quote. High churn, high
 *   concurrency, no legal force until the contract is signed.
 * - `fulfillment` — the Contract Context: strict, auditable, and the only place
 *   a fulfillment pair is closed.
 * - `domain` — the owner of persistent domain resources.
 * - `capability` — a Contract Context that answers a socket another contract
 *   depends on, so a payment channel or a carrier can be replaced without
 *   touching the agreement that needs it.
 */

export type DeliveryServiceKind =
  | 'channel'
  | 'fulfillment'
  | 'domain'
  | 'capability';

export interface DeliveryService {
  id: string;
  name: string;
  kind: DeliveryServiceKind;
  contextRef: string;
  /** Business roots served here; deployment boundaries never enter public URIs. */
  routePrefixes: readonly string[];
  /** Exact method/path operations, including cross-context proposal signing. */
  routes: readonly string[];
  /** Root objects the Context declares. */
  rootRefs: readonly string[];
  /** Evidence kinds the Context holds, for a reader skimming the topology. */
  evidenceRefs: readonly string[];
  /** Capability sockets this Context answers for other Contexts. */
  supplies: readonly string[];
  /** Sockets the Context depends on but does not own. */
  consumes: readonly string[];
  notes: string;
}

/** HTTP signing, independently produced results, or a model reference. */
export type DeliveryLinkMode = 'sync' | 'async' | 'reference';

export interface DeliveryLink {
  id: string;
  from: string;
  to: string;
  kind: 'signs' | 'capability' | 'reads' | 'subject';
  mode: DeliveryLinkMode;
  label: string;
  /** Object that carries the message: a contract, a confirmation, or a domain participant. */
  viaRef: string;
}

export interface DeliveryTopology {
  services: readonly DeliveryService[];
  links: readonly DeliveryLink[];
}

const contextOf = (
  graph: DomainGraph,
  entity: EntityAST,
): ContextEntityAST | undefined => {
  const contextRef = 'contextRef' in entity ? entity.contextRef : undefined;

  return contextRef === undefined
    ? undefined
    : (graph.getEntity(contextRef) as ContextEntityAST | undefined);
};

/**
 * A Contract Context that supplies another Context's capability socket.
 *
 * The model already says this: a `role` of kind `evidence` is the socket, and a
 * confirmation from another Contract Context plays it. Nothing has to be declared twice.
 */
const socketSupplies = (
  graph: DomainGraph,
  selectedEntities: ReadonlySet<string>,
): Map<string, { socketRef: string; consumerContextRef: string }[]> => {
  const supplies = new Map<
    string,
    { socketRef: string; consumerContextRef: string }[]
  >();

  for (const relationship of graph.relationships()) {
    if (relationship.kind !== 'plays_role') {
      continue;
    }

    const socket = graph.getEntity(relationship.targetRef);
    const player = graph.getEntity(relationship.sourceRef);

    if (socket?.category !== 'role' || socket.kind !== 'evidence') {
      continue;
    }

    if (
      player?.category !== 'evidence' ||
      player.kind !== 'fulfillment_confirmation' ||
      !selectedEntities.has(player.id)
    ) {
      continue;
    }

    const supplier = contextOf(graph, player);

    if (supplier?.kind !== 'contract' || supplier.id === socket.contextRef) {
      continue;
    }

    const bucket = supplies.get(supplier.id) ?? [];
    bucket.push({
      socketRef: socket.id,
      consumerContextRef: socket.contextRef,
    });
    supplies.set(supplier.id, bucket);
  }

  return supplies;
};

/** Domain resources read by rules or referenced attribute sources. */
const domainReads = (graph: DomainGraph, contextId: string): Set<string> => {
  const refs = new Set<string>();
  for (const rule of graph.rulesInContext(contextId))
    for (const binding of Object.values(rule.bindings))
      if ('ref' in binding) refs.add(binding.ref);
  for (const entity of graph.entitiesInContext(contextId))
    for (const { source } of entity.attributes ?? [])
      if (isAttributeSourceReference(source)) refs.add(source.entityRef);
  return refs;
};

const notesFor = (
  kind: DeliveryServiceKind,
  context: ContextEntityAST,
  supplied: number,
): string => {
  switch (kind) {
    case 'channel':
      return '合同前上下文：并发高、无需强一致；签约后单向触发核心履约，不回写渠道状态。';
    case 'domain':
      return '领域上下文：管理持久化主体及标的物，可被多个业务上下文共享。';
    case 'capability':
      return '能力支撑上下文：以确认凭证扮演其他合同的履约能力插槽，供应商可整体替换。';
    default:
      return supplied > 0
        ? '合同上下文：既关闭自己的履约项，也为其他合同提供能力确认。'
        : '合同上下文：拥有独立的履约账本，异常走补偿履约而非回滚。';
  }
};

/**
 * Projects the services and their links.
 *
 * A Context becomes exactly one service. A Contract Context that answers another
 * Context's socket becomes a `capability` service, because that is the reason it
 * exists: the core agreement must be able to swap it.
 */
export const buildDeliveryTopology = (
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[] = buildDeliveryRoutes(document),
): DeliveryTopology => {
  const graph = createDomainGraph(document);
  const selectedEntities = new Set(routes.map((route) => route.entityRef));
  const supplies = socketSupplies(graph, selectedEntities);
  const services: DeliveryService[] = [];
  const links: DeliveryLink[] = [];

  const contexts = graph
    .entities()
    .filter((entity) => entity.category === 'context')
    .sort((left, right) => left.key.localeCompare(right.key));

  const domainOwners = new Map(
    routes.flatMap((route) => {
      const entity = graph.getEntity(route.entityRef);
      const owner = graph.getEntity(route.contextRef);
      return entity?.category === 'participant' &&
        owner?.category === 'context' &&
        owner.kind === 'domain'
        ? [[entity.id, owner.id] as const]
        : [];
    }),
  );

  const activeServices = new Set(routes.map((route) => route.serviceId));
  for (const context of contexts) {
    if (!activeServices.has(serviceIdOf(context.key))) continue;
    const supplied = supplies.get(context.id) ?? [];
    const kind: DeliveryServiceKind =
      supplied.length > 0
        ? 'capability'
        : context.kind === 'pre_contract'
          ? 'channel'
          : context.kind === 'domain'
            ? 'domain'
            : 'fulfillment';
    const members = graph.entitiesInContext(context.id);
    const consumes = members
      .filter(
        (entity) =>
          entity.category === 'role' &&
          entity.kind === 'evidence' &&
          supplied.every((entry) => entry.socketRef !== entity.id),
      )
      .map((entity) => entity.id)
      .sort();

    services.push({
      id: serviceIdOf(context.key),
      name: context.label,
      kind,
      contextRef: context.id,
      routePrefixes: [
        ...new Set(
          routes
            .filter((route) => route.serviceId === serviceIdOf(context.key))
            .map((route) => '/' + route.path.split('/')[1]),
        ),
      ].sort(),
      routes: routes
        .filter((route) => route.serviceId === serviceIdOf(context.key))
        .map((route) => route.id)
        .sort(),
      rootRefs: (context.kind === 'domain'
        ? domainHierarchy(document, context).roots.map(({ id }) => id)
        : [...(context.rootRefs ?? [])]
      ).sort(),
      evidenceRefs: members
        .filter((entity) => entity.category === 'evidence')
        .map((entity) => entity.id)
        .sort(),
      supplies: [...new Set(supplied.map((entry) => entry.socketRef))].sort(),
      consumes,
      notes: notesFor(kind, context, supplied.length),
    });

    if (supplied.length > 0) {
      for (const entry of supplied) {
        const socket = graph.getEntity(entry.socketRef);

        links.push({
          id: `link.capability.${context.id}.${entry.socketRef}`,
          from: serviceIdOf(context.key),
          to: serviceIdOf(graph.getEntity(entry.consumerContextRef)!.key),
          kind: 'capability',
          // Independent production of a result is not a webhook declaration.
          mode: 'async',
          label: `扮演${socket?.label ?? entry.socketRef}`,
          viaRef: entry.socketRef,
        });
      }
    }

    const linkDomainResource = (kind: 'reads' | 'subject', ref: string) => {
      const domain = domainOwners.get(ref);
      if (domain === undefined || domain === context.id) return;
      links.push({
        id: `link.${kind}.${context.id}.${ref}`,
        from: serviceIdOf(context.key),
        to: serviceIdOf(graph.getEntity(domain)!.key),
        kind,
        mode: 'reference',
        label:
          (kind === 'reads' ? '读取' : '关联') + graph.getEntity(ref)!.label,
        viaRef: ref,
      });
    };
    for (const ref of domainReads(graph, context.id))
      linkDomainResource('reads', ref);
    for (const entity of members) {
      if (entity.category !== 'evidence' || !selectedEntities.has(entity.id))
        continue;
      if (
        (entity.kind === 'rfp' || entity.kind === 'proposal') &&
        entity.anchorRef !== undefined
      )
        linkDomainResource('subject', entity.anchorRef);
      for (const edge of graph.outgoing(entity.id))
        if (edge.kind === 'references')
          linkDomainResource('subject', edge.targetRef);
    }

    if (context.kind !== 'pre_contract') continue;
    for (const quote of members) {
      if (quote.category !== 'evidence' || quote.kind !== 'proposal') continue;
      for (const edge of graph.incoming(quote.id)) {
        const contract = graph.getEntity(edge.sourceRef);
        if (
          edge.kind !== 'references' ||
          contract?.category !== 'evidence' ||
          contract.kind !== 'contract' ||
          contract.contextRef === undefined
        )
          continue;
        const signing = routes.find(
          ({ id }) => id === `route.sign-from-${quote.id}.${contract.id}`,
        );
        if (signing === undefined) continue;
        links.push({
          id: `link.signs.${context.id}.${contract.contextRef}`,
          from: serviceIdOf(context.key),
          to: signing.serviceId,
          kind: 'signs',
          mode: 'sync',
          label: `签约${contract.label}`,
          viaRef: contract.id,
        });
      }
    }
  }

  const uniqueLinks = new Map(
    links
      .filter((link) => activeServices.has(link.to))
      .map((link) => [link.id, link]),
  );

  return {
    services,
    links: [...uniqueLinks.values()].sort((left, right) =>
      left.id.localeCompare(right.id),
    ),
  };
};
