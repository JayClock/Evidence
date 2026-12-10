import {
  isEvidenceEntity,
  isContextEntity,
  isParticipantEntity,
  isRoleEntity,
  domainHierarchy,
  isAttributeSourceReference,
  isContractContext,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  createDomainGraph,
  deriveContextMapGraph,
  type DomainGraph,
} from '@evidence/model-core';

import type { EvidenceApiSnapshot as DeliveryBundle } from '../types.js';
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

interface BusinessAsyncSeam {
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

interface BusinessVariationPoint {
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

/** Public summary shared by the desktop preview and MCP. */
export interface DeliveryTopologySummary {
  modelId: string;
  modelName: string;
  modelVersion: string;
  contexts: readonly (Omit<ContextBoundary, 'rootRefs' | 'evidenceRefs'> & {
    routeCount: number;
  })[];
  links: readonly DeliveryLink[];
  limitations: readonly string[];
}

export const projectDeliveryTopologySummary = ({
  modelId,
  modelName,
  modelVersion,
  contexts,
  links,
  limitations,
}: DeliveryBundle): DeliveryTopologySummary => ({
  modelId,
  modelName,
  modelVersion,
  contexts: contexts.map(
    ({ rootRefs: _roots, evidenceRefs: _evidence, ...context }) => ({
      ...context,
      routePrefixes: [...context.routePrefixes],
      routes: [...context.routes],
      supplies: [...context.supplies],
      consumes: [...context.consumes],
      routeCount: context.routes.length,
    }),
  ),
  links: links.map((link) => ({ ...link })),
  limitations: [...limitations],
});

const uniqueSorted = (ids: Iterable<string>) => [...new Set(ids)].sort();

function businessChanges(
  graph: DomainGraph,
  routes: readonly DeliveryRoute[],
  links: readonly DeliveryLink[],
  providersBySocket: ReadonlyMap<string, readonly string[]>,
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
    const answers = [
      ...pair.confirmations.map(({ id }) => id),
      ...roles.flatMap((role) => providersBySocket.get(role) ?? []),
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
  const seenRounds = new Set<string>();
  for (const request of commands) {
    if (request.purpose !== 'open' && request.purpose !== 'propose') continue;
    if (seenRounds.has(request.entityRef)) continue;
    seenRounds.add(request.entityRef);
    const answers = graph
      .negotiationResponses(request.entityRef)
      .flatMap(
        ({ id }) =>
          byEntity
            .get(id)
            ?.filter(
              ({ channelBasisRef }) => channelBasisRef === request.entityRef,
            ) ?? [],
      );
    const signing = (
      answers.length
        ? answers.map(({ entityRef }) => entityRef)
        : request.channelBasisRef === undefined
          ? [request.entityRef]
          : []
    ).flatMap((entityRef) =>
      graph.incoming(entityRef).flatMap((edge) => {
        const route = byId.get(
          `route.sign-from-${entityRef}.${edge.sourceRef}`,
        );
        return route ? [route] : [];
      }),
    );
    if (answers.length || signing.length)
      seam('pre_contract', request, [...answers, ...signing]);
  }

  const variationPoints = new Map<string, BusinessVariationPoint>();
  for (const link of links) {
    if (link.kind === 'capability') {
      const id = `vp.capability.${link.to}.${link.viaRef}`;
      const previous = variationPoints.get(id);
      const providerEntities = new Set(providersBySocket.get(link.viaRef));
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
                entry.confirmRouteIds.some((ref) => {
                  const route = byId.get(ref);
                  return (
                    route?.purpose === 'confirm' &&
                    route.contextRef === link.from &&
                    providerEntities.has(route.entityRef)
                  );
                }),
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
                entry.confirmRouteIds.some((ref) => {
                  const route = byId.get(ref);
                  return (
                    route?.purpose === 'sign' &&
                    route.contextRef === link.from &&
                    route.entityRef === link.viaRef
                  );
                }),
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

/** Only selected evidence from another Contract Context supplies a delivery socket. */
const socketSupplies = (
  graph: DomainGraph,
  clusters: ReturnType<typeof deriveContextMapGraph>['clusters'],
  selectedEntities: ReadonlySet<string>,
) => {
  const supplies = new Map<
    string,
    { socketRef: string; consumerContextRef: string }[]
  >();
  for (const { id: consumerContextRef, sockets } of clusters) {
    for (const { id: socketRef, providerRefs } of sockets) {
      const supplierRefs = new Set<string>();
      for (const ref of providerRefs) {
        if (!selectedEntities.has(ref)) continue;
        const provider = graph.getEntity(ref);
        if (!isEvidenceEntity(provider) || !provider.contextRef) continue;
        const supplier = graph.getEntity(provider.contextRef);
        if (isContractContext(supplier) && supplier.id !== consumerContextRef)
          supplierRefs.add(supplier.id);
      }
      for (const supplierRef of supplierRefs) {
        const bucket = supplies.get(supplierRef) ?? [];
        bucket.push({ socketRef, consumerContextRef });
        supplies.set(supplierRef, bucket);
      }
    }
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

const notesFor = (kind: ContextBoundaryKind, supplied: number): string => {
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
  routes?: readonly DeliveryRoute[],
  graph = createDomainGraph(document),
): DeliveryTopology => {
  routes ??= buildDeliveryRoutes(document, undefined, graph);
  const { clusters } = deriveContextMapGraph(graph);
  const providersBySocket = new Map(
    clusters.flatMap(({ sockets }) =>
      sockets.map(({ id, providerRefs }) => [id, providerRefs] as const),
    ),
  );
  const selectedEntities = new Set(routes.map((route) => route.entityRef));
  const supplies = socketSupplies(graph, clusters, selectedEntities);
  const contexts: ContextBoundary[] = [];
  const links: DeliveryLink[] = [];

  const entities = graph
    .entities()
    .filter(isContextEntity)
    .sort((left, right) => left.key.localeCompare(right.key));

  const domainOwners = new Map(
    routes.flatMap((route) => {
      const entity = graph.getEntity(route.entityRef);
      const owner = graph.getEntity(route.contextRef);
      return isParticipantEntity(entity) &&
        isContextEntity(owner) &&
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
          isRoleEntity(entity) &&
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
        .filter(isEvidenceEntity)
        .map((entity) => entity.id)
        .sort(),
      supplies: [...new Set(supplied.map((entry) => entry.socketRef))].sort(),
      consumes,
      notes: notesFor(kind, supplied.length),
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
      if (!isEvidenceEntity(entity) || !selectedEntities.has(entity.id))
        continue;
      for (const edge of graph.outgoing(entity.id))
        if (edge.kind === 'references')
          linkDomainResource('subject', edge.targetRef);
    }

    if (context.kind !== 'pre_contract') continue;
    for (const quote of members) {
      if (
        !isEvidenceEntity(quote) ||
        (quote.kind !== 'proposal' && quote.kind !== 'rfp')
      )
        continue;
      for (const edge of graph.incoming(quote.id)) {
        const contract = graph.getEntity(edge.sourceRef);
        if (
          edge.kind !== 'references' ||
          !isEvidenceEntity(contract) ||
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
          to: contract.contextRef,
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
    ...businessChanges(graph, routes, sortedLinks, providersBySocket),
  };
};
