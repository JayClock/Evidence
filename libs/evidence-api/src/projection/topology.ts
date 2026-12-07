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

import { buildDeliveryRoutes, type DeliveryRoute } from './routes.js';

/**
 * Candidate capability boundaries; co-location and transport are deployment decisions.
 *
 * The boundary is the Contract Context, not the noun. Splitting by table would
 * put one agreement's request and confirmation in two contexts and make every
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

export type ContextBoundaryKind =
  | 'channel'
  | 'fulfillment'
  | 'domain'
  | 'capability';

export interface ContextBoundary {
  id: string;
  name: string;
  kind: ContextBoundaryKind;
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

export interface BusinessAsyncSeam {
  id: string;
  kind: 'fulfillment' | 'pre_contract';
  contextRef: string;
  requestEntityRef: string;
  requestRouteId: string;
  confirmRouteIds: readonly string[];
  breachRouteIds: readonly string[];
  httpAsyncAcceptance: boolean;
  rationale: string;
}

export interface BusinessVariationPoint {
  id: string;
  kind: 'capability_socket' | 'pre_contract_channel';
  consumerContextRef: string;
  /** Evidence role for a capability, channel context for a signing entry. */
  socketRef: string;
  providerContextRefs: readonly string[];
  asyncSeamIds: readonly string[];
  rationale: string;
}

export interface DeliveryTopology {
  contexts: readonly ContextBoundary[];
  links: readonly DeliveryLink[];
  asyncSeams: readonly BusinessAsyncSeam[];
  variationPoints: readonly BusinessVariationPoint[];
}

const uniqueSorted = (ids: Iterable<string>) => [...new Set(ids)].sort();

function businessChanges(
  graph: DomainGraph,
  routes: readonly DeliveryRoute[],
  links: readonly DeliveryLink[],
) {
  const commands = routes
    .filter(({ method }) => method === 'POST')
    .sort((left, right) => left.id.localeCompare(right.id));
  const byId = new Map(commands.map((route) => [route.id, route]));
  const byEntity = new Map<string, DeliveryRoute[]>();
  for (const route of commands) {
    const group = byEntity.get(route.entityRef) ?? [];
    group.push(route);
    byEntity.set(route.entityRef, group);
  }
  const asyncSeams: BusinessAsyncSeam[] = [];
  const seamsBySocket = new Map<string, Set<string>>();
  function seam(
    kind: BusinessAsyncSeam['kind'],
    request: DeliveryRoute,
    answers: readonly DeliveryRoute[],
    breaches: readonly DeliveryRoute[] = [],
  ) {
    const id = `seam.${kind}.${request.entityRef}`;
    asyncSeams.push({
      id,
      kind,
      contextRef: request.contextRef,
      requestEntityRef: request.entityRef,
      requestRouteId: request.id,
      confirmRouteIds: uniqueSorted(answers.map(({ id }) => id)),
      breachRouteIds: uniqueSorted(breaches.map(({ id }) => id)),
      httpAsyncAcceptance: request.responses.some(
        ({ status }) => status === 202,
      ),
      rationale:
        kind === 'fulfillment'
          ? '履约主张与确认之间可独立持久化业务中间态；超时或失败由明确的违约分支处理。'
          : '征询与提案独立演进；签约单向进入合同上下文，不要求回写渠道状态。',
    });
    return id;
  }
  for (const pair of graph.fulfillmentPairs()) {
    const request = byEntity
      .get(pair.request.id)
      ?.find(
        ({ purpose }) => purpose === 'request' || purpose === 'compensate',
      );
    if (
      !request ||
      pair.confirmations.length + pair.confirmationRoles.length === 0
    )
      continue;
    const roles = pair.confirmationRoles.map(({ id }) => id);
    const providers = roles.flatMap((role) =>
      graph.incoming(role).filter(({ kind }) => kind === 'plays_role'),
    );
    const answers = [
      ...pair.confirmations.map(({ id }) => id),
      ...providers.map(({ sourceRef }) => sourceRef),
    ].flatMap(
      (id) =>
        byEntity.get(id)?.filter(({ purpose }) => purpose === 'confirm') ?? [],
    );
    const id = seam(
      'fulfillment',
      request,
      answers,
      commands.filter(
        ({ breachBranch }) =>
          breachBranch?.breachedRequestRef === pair.request.id,
      ),
    );
    for (const ref of roles) {
      const seams = seamsBySocket.get(ref) ?? new Set<string>();
      seams.add(id);
      seamsBySocket.set(ref, seams);
    }
  }
  for (const request of commands.filter(({ purpose }) => purpose === 'open')) {
    if (graph.getEntity(request.entityRef)?.kind !== 'rfp') continue;
    const proposalRefs = graph.incoming(request.entityRef).flatMap((edge) => {
      const proposal = graph.getEntity(edge.sourceRef);
      return edge.kind === 'references' &&
        proposal?.kind === 'proposal' &&
        proposal.contextRef === request.contextRef
        ? [proposal.id]
        : [];
    });
    if (!proposalRefs.length) continue;
    const proposals = proposalRefs.flatMap(
      (ref) =>
        byEntity.get(ref)?.filter(({ purpose }) => purpose === 'propose') ?? [],
    );
    const signing = proposalRefs.flatMap((entityRef) =>
      graph.incoming(entityRef).flatMap((edge) => {
        const route =
          edge.kind === 'references'
            ? byId.get(`route.sign-from-${entityRef}.${edge.sourceRef}`)
            : undefined;
        return route ? [route] : [];
      }),
    );
    seam('pre_contract', request, [...proposals, ...signing]);
  }

  const variationPoints = new Map<string, BusinessVariationPoint>();
  for (const link of links) {
    if (link.kind === 'capability') {
      const id = `vp.capability.${link.to}.${link.viaRef}`;
      const previous = variationPoints.get(id);
      const providerEntities = new Set(
        graph
          .incoming(link.viaRef)
          .filter(
            ({ kind, sourceRef }) =>
              kind === 'plays_role' &&
              byEntity
                .get(sourceRef)
                ?.some(
                  ({ contextRef, purpose }) =>
                    contextRef === link.from && purpose === 'confirm',
                ),
          )
          .map(({ sourceRef }) => sourceRef),
      );
      variationPoints.set(id, {
        id,
        kind: 'capability_socket',
        consumerContextRef: link.to,
        socketRef: link.viaRef,
        providerContextRefs: uniqueSorted([
          ...(previous?.providerContextRefs ?? []),
          link.from,
        ]),
        asyncSeamIds: uniqueSorted([
          ...(previous?.asyncSeamIds ?? []),
          ...(seamsBySocket.get(link.viaRef) ?? []),
          ...asyncSeams
            .filter(
              (entry) =>
                entry.contextRef === link.from &&
                entry.confirmRouteIds.some((ref) =>
                  providerEntities.has(byId.get(ref)?.entityRef ?? ''),
                ),
            )
            .map(({ id }) => id),
        ]),
        rationale:
          '确认凭证通过证据角色插槽接入合同；能力提供方可独立替换或演进。',
      });
    } else if (link.kind === 'signs') {
      const id = `vp.channel.${link.from}.${link.to}`;
      variationPoints.set(id, {
        id,
        kind: 'pre_contract_channel',
        consumerContextRef: link.to,
        socketRef: link.from,
        providerContextRefs: [link.from],
        asyncSeamIds: uniqueSorted(
          asyncSeams
            .filter(
              (entry) =>
                entry.kind === 'pre_contract' &&
                entry.contextRef === link.from &&
                entry.confirmRouteIds.some(
                  (ref) => byId.get(ref)?.contextRef === link.to,
                ),
            )
            .map(({ id }) => id),
        ),
        rationale: '合同前渠道经签约单向接入履约，可独立扩容或替换。',
      });
    }
  }
  const byStableId = (a: { id: string }, b: { id: string }) =>
    a.id.localeCompare(b.id);
  return {
    asyncSeams: asyncSeams.sort(byStableId),
    variationPoints: [...variationPoints.values()].sort(byStableId),
  };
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
  kind: ContextBoundaryKind,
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

/** Logical ownership and cross-context dependencies of the selected routes. */
export const buildDeliveryTopology = (
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[] = buildDeliveryRoutes(document),
): DeliveryTopology => {
  const graph = createDomainGraph(document);
  const selectedEntities = new Set(routes.map((route) => route.entityRef));
  const supplies = socketSupplies(graph, selectedEntities);
  const contexts: ContextBoundary[] = [];
  const links: DeliveryLink[] = [];

  const entities = graph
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

  const activeContexts = new Set(routes.map((route) => route.contextRef));
  for (const context of entities) {
    if (!activeContexts.has(context.id)) continue;
    const supplied = supplies.get(context.id) ?? [];
    const kind: ContextBoundaryKind =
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

    contexts.push({
      id: context.id,
      name: context.label,
      kind,
      routePrefixes: [
        ...new Set(
          routes
            .filter((route) => route.contextRef === context.id)
            .map((route) => '/' + route.path.split('/')[1]),
        ),
      ].sort(),
      routes: routes
        .filter((route) => route.contextRef === context.id)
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
          from: context.id,
          to: entry.consumerContextRef,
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
        from: context.id,
        to: domain,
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
          from: context.id,
          to: signing.contextRef,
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
      .filter((link) => activeContexts.has(link.to))
      .map((link) => [link.id, link]),
  );

  const sortedLinks = [...uniqueLinks.values()].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
  return {
    contexts,
    links: sortedLinks,
    ...businessChanges(graph, routes, sortedLinks),
  };
};
