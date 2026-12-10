import {
  domainHierarchy,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type TerminalRemedyKind,
} from '@evidence/schema';
import { createDomainGraph, type DomainGraph } from '@evidence/model-core';
import {
  createSegmentAllocator,
  allocateResourceRoots,
  createEntitySegmentAllocator,
  operationIdFor,
  pluralSegmentOf,
  itemParameterOf,
  rawSegmentOf,
} from './segments.js';

export type DeliveryRouteMethod = 'GET' | 'POST';

/** The business operation a route carries. */
export type DeliveryRoutePurpose =
  | 'sign'
  | 'read'
  | 'request'
  | 'confirm'
  | 'open'
  | 'propose'
  | 'compensate'
  | 'escalate';

/** The edge is a decision branch, not an executable condition or transport. */
export type DeliveryBreachBranch = {
  relationshipRef: string;
  breachedRequestRef: string;
  condition?: string;
} & (
  | { kind: 'breach_compensation' }
  | { kind: 'escalation'; remedyKind: TerminalRemedyKind }
);

export interface RouteUniquenessScope {
  /** Parent instance types, in creation-path parameter order. An empty list is a global slot. */
  parentEntityRefs: readonly string[];
  entityRef: string;
  conflictStatus: 409;
  conflictCode: 'state.conflict';
}

export interface RouteAddress {
  id: string;
  /** Stable business naming input; never used to resolve a reference. */
  namingId: string;
  entityKey: string;
  operationId: string;
  method: DeliveryRouteMethod;
  path: string;
  purpose: DeliveryRoutePurpose;
  breachBranch?: DeliveryBreachBranch;
  /** Business context that owns this operation. */
  contextRef: string;
  /** Evidence or domain object the route acts on. */
  entityRef: string;
  contractRef: string | null;
  requestRef: string | null;
  /** Request types whose instance IDs a shared creation accepts. */
  requestRefs?: readonly string[];
  confirmationRef: string | null;
  summary: string;
  accepted: boolean;
  /** Creation cardinality for POST; address shape for GET. */
  shape: 'singleton' | 'collection';
  /** Atomic uniqueness of a singleton creation; absent for reads and append collections. */
  uniquenessScope?: RouteUniquenessScope;
  /** Model entity IDs of causal parents to persist with this write. */
  lineageRefs: readonly string[];
  /** Evidence parents whose business times must not follow this write. */
  causalPredecessors: readonly string[];
  /** A collection read returns HAL summaries rather than one entity. */
  responseShape: 'item' | 'collection';
  /** HAL embedding name for collection responses. */
  collectionRel?: string;
  /** Path variables retain their modeled identity for acceptance captures. */
  parameterEntityRefs: Readonly<Record<string, string>>;
  itemPath: string;
}

/** Read the child endpoint regardless of the relationship's arrow direction. */
export const childShape = (
  graph: DomainGraph,
  parent: string,
  child: string,
): 'singleton' | 'collection' => {
  const maxima = graph.relationships().flatMap((edge) => {
    if (edge.kind !== 'references') return [];
    if (edge.sourceRef === child && edge.targetRef === parent)
      return edge.sourceCardinality === undefined
        ? []
        : [edge.sourceCardinality.max];
    if (edge.targetRef === child && edge.sourceRef === parent)
      return edge.targetCardinality === undefined
        ? []
        : [edge.targetCardinality.max];
    return [];
  });
  // Unknown or contradictory quantities must never imply uniqueness.
  return maxima.length > 0 && maxima.every((max) => max === 1)
    ? 'singleton'
    : 'collection';
};

/**
 * Which enquiry each proposal answers, when the model says so.
 *
 * The reference is the only authority here: a proposal nested under the wrong
 * window would misdescribe when its price was true.
 */
const answeredRfpOf = (graph: DomainGraph): Map<string, string> => {
  const answered = new Map<string, string>();

  for (const relationship of graph.relationships()) {
    if (relationship.kind !== 'references') {
      continue;
    }

    const target = graph.getEntity(relationship.targetRef);

    if (target?.category === 'evidence' && target.kind === 'rfp') {
      answered.set(relationship.sourceRef, target.id);
    }
  }

  return answered;
};

/** Business addresses are independent of the Context that deploys them. */
export const buildRouteAddresses = (
  document: DomainModelDocument,
  graph = createDomainGraph(document),
): RouteAddress[] => {
  const answeredBy = answeredRfpOf(graph);
  const branches = graph.fulfillmentPairs().flatMap(({ request }) =>
    graph.breachOutcomesOf(request.id).filter((branch) => {
      const dependent =
        branch.kind === 'compensation_pair'
          ? branch.compensation.request
          : branch.handoff;
      return (
        request.contextRef === dependent.contextRef &&
        request.contextRef !== undefined &&
        graph.rootContractOf(request.contextRef) !== undefined
      );
    }),
  );
  const branchEntities = new Set(branches.map(({ edge }) => edge.sourceRef));
  const handoffRefs = new Set(
    branches.flatMap((branch) =>
      branch.kind === 'terminal_escalation' ? [branch.handoff.id] : [],
    ),
  );
  const confirmations = graph.fulfillmentConfirmations();
  const confirmationById = new Map(
    confirmations.map((entry) => [entry.entity.id, entry]),
  );
  const ownedConfirmations = (
    requestId: string,
    kind: 'exclusive_collection' | 'exclusive_singleton',
  ) =>
    (graph.fulfillmentPair(requestId)?.confirmations ?? []).filter(({ id }) => {
      const result = confirmationById.get(id);
      return (
        result?.topologyKind === kind &&
        result.incomingRequests[0]?.id === requestId
      );
    });
  const contexts = graph
    .entities()
    .filter((entity) => entity.category === 'context')
    .sort((a, b) => a.key.localeCompare(b.key));
  const hierarchies = contexts
    .filter(({ kind }) => kind === 'domain')
    .map((context) => ({ context, ...domainHierarchy(document, context) }));
  const domainContextRefs = new Set(
    hierarchies.map(({ context }) => context.id),
  );
  const preContractEntries = contexts
    .filter(({ kind }) => kind === 'pre_contract')
    .flatMap((context) =>
      graph
        .entitiesInContext(context.id)
        .filter(
          (entity): entity is EvidenceEntityAST =>
            entity.category === 'evidence' &&
            (entity.kind === 'rfp' ||
              (entity.kind === 'proposal' && !answeredBy.has(entity.id))) &&
            (context.rootRefs === undefined ||
              context.rootRefs.includes(entity.id)),
        ),
    );
  const anchoredEntries = new Map<string, EvidenceEntityAST[]>();
  for (const entry of preContractEntries) {
    if (entry.anchorRef === undefined) continue;
    const entries = anchoredEntries.get(entry.anchorRef) ?? [];
    entries.push(entry);
    anchoredEntries.set(entry.anchorRef, entries);
  }
  const evidenceRoots = graph
    .entities()
    .filter(
      (entity): entity is EvidenceEntityAST =>
        entity.category === 'evidence' &&
        !domainContextRefs.has(entity.contextRef ?? '') &&
        (entity.kind !== 'other_evidence' ||
          handoffRefs.has(entity.id) ||
          entity.attributes?.some((field) => field.valueType === 'id') ===
            true),
    );
  const evidenceById = new Map(
    evidenceRoots.map((entity) => [entity.id, entity]),
  );
  const keyOf = (ref: string) => graph.getEntity(ref)!.key;
  const entitySegments = (
    refs: readonly string[],
    segmentFor?: (key: string, ref: string) => string,
    reserved?: readonly string[],
  ) => createEntitySegmentAllocator(refs, keyOf, segmentFor, reserved);
  const { segments: rootSegments, nounOf } = allocateResourceRoots([
    ...evidenceRoots.map(({ id, key, kind }) => ({
      id,
      key,
      evidenceKind: kind,
    })),
    ...hierarchies.flatMap(({ roots }) => roots),
  ]);
  const confirmationSegments = entitySegments(
    confirmations.map(({ entity }) => entity.id),
    pluralSegmentOf,
  );
  const routes: RouteAddress[] = [];
  type Address = {
    entityRef: string;
    path: string;
    itemPath: string;
    shape: RouteAddress['shape'];
    parameterEntityRefs: Record<string, string>;
    /** Includes singleton parents whose IDs do not occur in the URI. */
    ancestors: readonly string[];
  };
  const address = (
    path: string,
    entityRef: string,
    shape: RouteAddress['shape'],
    parent?: Address,
    itemParameter = itemParameterOf(keyOf(entityRef), 'domain'),
  ): Address => {
    let parameter = itemParameter;
    if (parent?.parameterEntityRefs[parameter] !== undefined) {
      const fallback = operationIdFor('item', keyOf(entityRef)) + 'Id';
      parameter = fallback;
      for (
        let suffix = 2;
        Object.hasOwn(parent.parameterEntityRefs, parameter);
        suffix++
      )
        parameter = fallback + suffix;
    }
    return {
      path,
      itemPath: shape === 'singleton' ? path : path + '/{' + parameter + '}',
      shape,
      parameterEntityRefs: {
        ...parent?.parameterEntityRefs,
        ...(shape === 'collection' ? { [parameter]: entityRef } : {}),
      },
      ancestors: parent ? [...parent.ancestors, parent.entityRef] : [],
      entityRef,
    };
  };
  const add = (
    entityRef: string,
    contextRef: string,
    location: Address,
    purpose: DeliveryRoutePurpose,
    summary: string,
    refs: {
      contractRef?: string;
      requestRef?: string;
      requestRefs?: readonly string[];
      confirmationRef?: string;
    } = {},
    suffix?: string | { identity: string; name: string; item?: true },
    primary?: Address,
    breachBranch?: DeliveryBreachBranch,
  ): void => {
    const entity = graph.getEntity(entityRef);
    if (entity?.category !== 'evidence' && entity?.category !== 'participant')
      return;
    const reading = purpose === 'read';
    const accepted =
      (purpose === 'request' || purpose === 'compensate') &&
      entity?.category === 'evidence' &&
      entity.asyncAcceptance === true;
    const collectionRead =
      reading &&
      suffix !== undefined &&
      !(typeof suffix === 'object' && suffix.item);
    const item = primary ?? location;
    const parameterEntityRefs = { ...item.parameterEntityRefs };
    const path = (
      reading && !collectionRead ? item.itemPath : location.path
    ).replace(/\{([^{}]+)\}/g, (part, name: string) => {
      const ref = location.parameterEntityRefs[name]!;
      let parameter = name;
      for (
        let suffix = 2;
        parameterEntityRefs[parameter] !== undefined &&
        parameterEntityRefs[parameter] !== ref;
        suffix++
      ) {
        parameter = name + suffix;
      }
      parameterEntityRefs[parameter] = ref;
      return parameter === name ? part : `{${parameter}}`;
    });
    const identity =
      typeof suffix === 'object' ? suffix.identity : (suffix ?? purpose);
    const name = typeof suffix === 'object' ? suffix.name : (suffix ?? purpose);
    const lineageRefs = reading
      ? []
      : [
          ...new Set([
            ...location.ancestors,
            refs.contractRef,
            refs.requestRef,
            ...(refs.requestRefs ?? []),
            breachBranch?.breachedRequestRef,
            ...(entity.category === 'evidence' ? [entity.anchorRef] : []),
            ...graph.outgoing(entityRef).flatMap((edge) => {
              if (
                edge.kind !== 'references' ||
                (edge.flowKind ?? 'primary') !== 'primary'
              )
                return [];
              const target = graph.getEntity(edge.targetRef);
              // Proposal entrances are alternatives, not prerequisites of direct signing
              // or of signing from a different proposal. The address carries the selected one.
              if (purpose === 'sign' && target?.kind === 'proposal') return [];
              return target?.category === 'evidence' ||
                target?.category === 'participant'
                ? [target.id]
                : [];
            }),
          ]),
        ]
          .filter(
            (ref): ref is string => ref !== undefined && ref !== entityRef,
          )
          .sort();
    const uniquenessScope: RouteUniquenessScope | undefined =
      !reading && location.shape === 'singleton'
        ? {
            parentEntityRefs: Array.from(
              path.matchAll(/\{([^{}]+)\}/g),
              ([, name]) => parameterEntityRefs[name!]!,
            ),
            entityRef,
            conflictStatus: 409,
            conflictCode: 'state.conflict',
          }
        : undefined;
    routes.push({
      id: 'route.' + identity + '.' + entityRef,
      namingId: 'route.' + name + '.' + entity.key,
      entityKey: entity.key,
      operationId: operationIdFor(name, entity.key),
      method: reading ? 'GET' : 'POST',
      path,
      purpose,
      ...(breachBranch === undefined ? {} : { breachBranch }),
      contextRef,
      entityRef,
      contractRef: refs.contractRef ?? null,
      requestRef: refs.requestRef ?? null,
      ...(refs.requestRefs === undefined
        ? {}
        : { requestRefs: refs.requestRefs }),
      confirmationRef: refs.confirmationRef ?? null,
      summary,
      accepted,
      shape: location.shape,
      ...(uniquenessScope && { uniquenessScope }),
      lineageRefs,
      causalPredecessors: lineageRefs.filter(
        (ref) => graph.getEntity(ref)?.category === 'evidence',
      ),
      itemPath: item.itemPath,
      responseShape: collectionRead ? 'collection' : 'item',
      ...(collectionRead
        ? { collectionRel: `ev:${pluralSegmentOf(entity.key)}` }
        : {}),
      parameterEntityRefs,
    });
  };
  const reads = (
    entityRef: string,
    contextRef: string,
    primary: Address,
    refs: Parameters<typeof add>[5] = {},
    list: Address = primary,
    listId = 'list',
  ) => {
    add(entityRef, contextRef, primary, 'read', '读取资源详情', refs);
    if (list.shape === 'collection')
      add(
        entityRef,
        contextRef,
        list,
        'read',
        '读取资源集合',
        refs,
        listId,
        primary,
      );
  };
  const contextualRead = (
    contextRef: string,
    entrance: Address,
    canonical: Address,
    refs: Parameters<typeof add>[5] = {},
    breachBranch?: DeliveryBreachBranch,
  ) => {
    const parentRef = entrance.ancestors.at(-1)!;
    const item = entrance.shape === 'singleton';
    // Branches between the same entity types can have distinct addresses.
    const disambiguator = breachBranch
      ? `-${breachBranch.relationshipRef}`
      : '';
    const prefix = item ? 'read-from-' : 'list-from-';
    add(
      entrance.entityRef,
      contextRef,
      entrance,
      'read',
      item ? '读取资源详情' : '读取资源集合',
      refs,
      {
        identity: prefix + parentRef + disambiguator,
        name: prefix + keyOf(parentRef) + disambiguator,
        ...(item && { item: true }),
      },
      item ? undefined : canonical,
      breachBranch,
    );
  };
  const topLevel = (entityRef: string) => {
    const evidence = evidenceById.get(entityRef);
    const noun = nounOf(entityRef);
    return address(
      '/' + rootSegments.segmentOf(entityRef),
      entityRef,
      'collection',
      undefined,
      evidence === undefined
        ? undefined
        : itemParameterOf(
            noun,
            evidence.kind === 'contract'
              ? 'contract'
              : evidence.kind === 'rfp' && noun === rawSegmentOf(evidence.key)
                ? 'domain'
                : 'evidence',
          ),
    );
  };
  const anchoredEntryAddresses = new Map<string, Address>();
  const domainEntityAddresses = new Map<string, Address>();
  const childSegment = (entityKey: string, shape: Address['shape']) =>
    shape === 'singleton'
      ? rawSegmentOf(entityKey)
      : pluralSegmentOf(entityKey);
  const entryAddress = (entry: EvidenceEntityAST) =>
    entry.anchorRef === undefined
      ? topLevel(entry.id)
      : anchoredEntryAddresses.get(entry.id);
  const downstreamOf = (entityRef: string, entrance: Address) =>
    entrance.shape === 'singleton' && !branchEntities.has(entityRef)
      ? entrance
      : topLevel(entityRef);

  // Allocate complete domain trees and their pre-contract entrances before walking channels.
  for (const { context, roots, parents } of hierarchies) {
    const childRefs = new Map<string, string[]>();
    for (const [child, candidates] of parents) {
      if (candidates.size !== 1) continue;
      const [parent] = candidates;
      const siblings = childRefs.get(parent) ?? [];
      siblings.push(child);
      childRefs.set(parent, siblings);
    }
    const pending = roots.map(({ id }) => {
      domainEntityAddresses.set(id, topLevel(id));
      return id;
    });
    for (const id of pending) {
      const parent = domainEntityAddresses.get(id)!;
      const participant = graph.getEntity(id);
      if (participant?.category !== 'participant') continue;
      reads(id, context.id, parent);
      const anchored = (anchoredEntries.get(id) ?? []).map(({ id }) => id);
      const children = childRefs.get(id) ?? [];
      const shapes = new Map(
        [...children, ...anchored].map((child) => [
          child,
          childShape(graph, id, child),
        ]),
      );
      const segments = entitySegments([...shapes.keys()], (key, child) =>
        childSegment(key, shapes.get(child)!),
      );
      const childAddress = (child: string) =>
        address(
          parent.itemPath + '/' + segments.segmentOf(child),
          child,
          shapes.get(child)!,
          parent,
        );
      for (const child of children) {
        domainEntityAddresses.set(child, childAddress(child));
        pending.push(child);
      }
      for (const entry of anchored)
        anchoredEntryAddresses.set(entry, childAddress(entry));
    }
  }

  const requestAddresses = new Map<
    string,
    {
      entrance: Address;
      root: Address;
      contractRef: string;
      appendSegments: ReturnType<typeof createSegmentAllocator>;
    }
  >();
  // Allocate all addresses before scope filtering; a scoped export must keep the same URIs.
  for (const context of contexts) {
    if (context.kind === 'contract') {
      const contract = graph.rootContractOf(context.id);
      if (contract === undefined) continue;
      const root = topLevel(contract.id);
      const contractRefs = { contractRef: contract.id };
      add(
        contract.id,
        context.id,
        root,
        'sign',
        '签署' + contract.label + '，双方权责自此成立',
        contractRefs,
      );
      reads(contract.id, context.id, root, contractRefs);
      const pairs = graph
        .fulfillmentPairs()
        .filter((pair) => pair.request.contextRef === context.id);
      const shapes = new Map(
        pairs.map(({ request }) => [
          request.id,
          childShape(graph, contract.id, request.id),
        ]),
      );
      const appended = pairs
        .filter(
          ({ request }) =>
            shapes.get(request.id) === 'singleton' &&
            !branchEntities.has(request.id),
        )
        .flatMap(({ request }) =>
          ownedConfirmations(request.id, 'exclusive_collection'),
        );
      const segments = entitySegments(
        [
          ...pairs.map(({ request }) => request.id),
          ...appended.map(({ id }) => id),
        ],
        (key, id) =>
          confirmationById.has(id)
            ? confirmationSegments.segmentOf(id)
            : childSegment(key, shapes.get(id)!),
        ['confirmations', 'handoffs'],
      );
      for (const pair of pairs) {
        const shape = shapes.get(pair.request.id)!;
        const entrance = address(
          root.itemPath + '/' + segments.segmentOf(pair.request.id),
          pair.request.id,
          shape,
          root,
        );
        requestAddresses.set(pair.request.id, {
          entrance,
          root,
          contractRef: contract.id,
          appendSegments: segments,
        });
        const refs = { ...contractRefs, requestRef: pair.request.id };
        const primary = topLevel(pair.request.id);
        if (!branchEntities.has(pair.request.id))
          add(
            pair.request.id,
            context.id,
            entrance,
            'request',
            '发起' + pair.request.label + '，开启一个有截止时间的履约窗口',
            refs,
            undefined,
            primary,
          );
        reads(pair.request.id, context.id, primary, refs, entrance, 'ledger');
        if (shape === 'singleton' && !branchEntities.has(pair.request.id))
          contextualRead(context.id, entrance, primary, refs);
      }
      continue;
    }
    if (context.kind === 'pre_contract') {
      const members = graph
        .entitiesInContext(context.id)
        .filter((entity) => entity.category === 'evidence');
      const rfps = preContractEntries.filter(
        (entry) => entry.kind === 'rfp' && entry.contextRef === context.id,
      );
      const rfpEntrances = new Map<string, Address>();
      for (const rfp of rfps) {
        const entrance = entryAddress(rfp);
        if (entrance === undefined) continue;
        const primary = topLevel(rfp.id);
        rfpEntrances.set(rfp.id, entrance);
        add(
          rfp.id,
          context.id,
          entrance,
          'open',
          '发起' + rfp.label + '，向对方征询方案',
          {},
          undefined,
          primary,
        );
        reads(rfp.id, context.id, primary);
        if (rfp.anchorRef !== undefined)
          contextualRead(context.id, entrance, primary);
      }
      const proposals = members.filter((entity) => entity.kind === 'proposal');
      const proposalSegments = new Map(
        rfps.map((rfp) => [
          rfp.id,
          entitySegments(
            proposals
              .filter(({ id }) => answeredBy.get(id) === rfp.id)
              .map(({ id }) => id),
            (key, id) => childSegment(key, childShape(graph, rfp.id, id)),
          ),
        ]),
      );
      for (const proposal of proposals) {
        const rfpRef = answeredBy.get(proposal.id);
        const rfpEntrance =
          rfpRef === undefined ? undefined : rfpEntrances.get(rfpRef);
        if (rfpRef !== undefined && rfpEntrance === undefined) continue;
        const parent = rfpEntrance && downstreamOf(rfpRef!, rfpEntrance);
        const entrance =
          parent === undefined
            ? entryAddress(proposal)
            : address(
                parent.itemPath +
                  '/' +
                  proposalSegments.get(rfpRef!)!.segmentOf(proposal.id),
                proposal.id,
                childShape(graph, rfpRef!, proposal.id),
                parent,
              );
        if (entrance === undefined) continue;
        const primary = topLevel(proposal.id);
        const downstream = downstreamOf(proposal.id, entrance);
        add(
          proposal.id,
          context.id,
          entrance,
          'propose',
          parent === undefined
            ? '提交' + proposal.label + '（模型未声明所属征询）'
            : '提交' +
                proposal.label +
                '，回应' +
                graph.getEntity(rfpRef!)!.label,
          {},
          undefined,
          primary,
        );
        reads(
          proposal.id,
          context.id,
          primary,
          {},
          parent ? entrance : primary,
        );
        if (
          parent
            ? entrance.shape === 'singleton'
            : proposal.anchorRef !== undefined
        )
          contextualRead(context.id, entrance, primary);
        const contracts = [
          ...new Set(
            graph
              .incoming(proposal.id)
              .filter(({ kind }) => kind === 'references')
              .map(({ sourceRef }) => sourceRef),
          ),
        ].flatMap((ref) => {
          const contract = graph.getEntity(ref);
          return contract?.category === 'evidence' &&
            contract.kind === 'contract' &&
            contract.contextRef !== undefined &&
            graph.rootContractOf(contract.contextRef)?.id === ref
            ? [contract]
            : [];
        });
        const shapes = new Map(
          contracts.map(({ id }) => [id, childShape(graph, proposal.id, id)]),
        );
        const signSegments = entitySegments(
          contracts.map(({ id }) => id),
          (key, id) =>
            entrance.shape === 'singleton' &&
            (rfpEntrance === undefined || rfpEntrance.shape === 'singleton') &&
            shapes.get(id) === 'singleton'
              ? rawSegmentOf(key)
              : rootSegments.segmentOf(id),
        );
        for (const contract of contracts) {
          const contractAddress = topLevel(contract.id);
          const sign = address(
            downstream.itemPath + '/' + signSegments.segmentOf(contract.id),
            contract.id,
            shapes.get(contract.id)!,
            downstream,
          );
          // The channel owns the command; its result is a canonical contract resource.
          add(
            contract.id,
            context.id,
            sign,
            'sign',
            '接受' + proposal.label + '并签署' + contract.label,
            { contractRef: contract.id },
            {
              identity: 'sign-from-' + proposal.id,
              name: 'sign-from-' + proposal.key,
            },
            contractAddress,
          );
          contextualRead(context.id, sign, contractAddress, {
            contractRef: contract.id,
          });
        }
      }
      continue;
    }
  }
  // A branch creates an instance under the breached request. Reads and result
  // writes use the canonical resource, so depth and additional causes do not
  // duplicate whole subtrees or move an existing resource.
  const siblingsByParent = new Map<string, typeof branches>();
  const namespace = (branch: (typeof branches)[number]) =>
    `${branch.kind}\0${branch.edge.targetRef}`;
  for (const branch of branches) {
    const key = namespace(branch);
    const siblings = siblingsByParent.get(key) ?? [];
    siblings.push(branch);
    siblingsByParent.set(key, siblings);
  }
  const branchSegments = new Map<string, string>();
  for (const siblings of siblingsByParent.values()) {
    const segments = createSegmentAllocator(
      siblings.map(({ edge }) => ({
        id: edge.id,
        base: rawSegmentOf(keyOf(edge.sourceRef)),
        seed: edge.id,
      })),
    );
    for (const { edge } of siblings)
      branchSegments.set(edge.id, segments.segmentOf(edge.id));
  }
  for (const branch of [...branches].sort((a, b) =>
    a.edge.id.localeCompare(b.edge.id),
  )) {
    const { edge } = branch;
    const parent = requestAddresses.get(edge.targetRef);
    const compensation = branch.kind === 'compensation_pair';
    const dependent = compensation
      ? branch.compensation.request
      : branch.handoff;
    const owner = dependent.contextRef;
    const segment = branchSegments.get(edge.id);
    if (parent === undefined || owner === undefined || segment === undefined)
      continue;
    const refs = {
      contractRef: parent.contractRef,
      ...(compensation ? { requestRef: dependent.id } : {}),
    };
    const primary = topLevel(dependent.id);
    const shape = compensation
      ? requestAddresses.get(dependent.id)?.entrance.shape
      : childShape(graph, edge.targetRef, dependent.id);
    if (shape === undefined) continue;
    const upstream = downstreamOf(edge.targetRef, parent.entrance);
    const entrance = address(
      upstream.itemPath +
        (compensation ? '/compensations/' : '/handoffs/') +
        segment,
      dependent.id,
      shape,
      upstream,
    );
    const breachBranch: DeliveryBreachBranch = {
      relationshipRef: edge.id,
      breachedRequestRef: edge.targetRef,
      ...(edge.notes === undefined ? {} : { condition: edge.notes }),
      ...(branch.kind === 'terminal_escalation'
        ? { kind: 'escalation', remedyKind: branch.remedyKind }
        : { kind: 'breach_compensation' }),
    };
    add(
      dependent.id,
      owner,
      entrance,
      compensation ? 'compensate' : 'escalate',
      compensation
        ? '发起' + dependent.label
        : '登记移交记录：' + dependent.label,
      refs,
      `branch-${edge.id}`,
      primary,
      breachBranch,
    );
    contextualRead(owner, entrance, primary, refs, breachBranch);
  }
  for (const { entity, incomingRequests, topologyKind } of confirmations) {
    const { id, contextRef, label } = entity;
    if (contextRef === undefined) continue;
    const contract = graph.rootContractOf(contextRef);
    if (contract === undefined) continue;
    const refs = { confirmationRef: id };
    const segment = confirmationSegments.segmentOf(id);
    const root = topLevel(contract.id);
    const primary = topLevel(id);
    const ownedRefs = { ...refs, contractRef: contract.id };
    const request = incomingRequests[0];
    if (topologyKind === 'shared') {
      const requestRefs = [...incomingRequests]
        .sort((a, b) => a.key.localeCompare(b.key))
        .map(({ id }) => id);
      add(id, contextRef, primary, 'read', '读取资源详情', ownedRefs);
      const entrance = address(
        root.itemPath + '/confirmations/' + segment,
        id,
        'collection',
        root,
      );
      add(
        id,
        contextRef,
        entrance,
        'confirm',
        '登记' + label,
        {
          ...ownedRefs,
          requestRefs,
        },
        undefined,
        primary,
      );
      for (const request of incomingRequests) {
        const parent = requestAddresses.get(request.id);
        if (parent === undefined || request.contextRef === undefined) continue;
        const owner = branchEntities.has(request.id)
          ? topLevel(request.id)
          : parent.entrance;
        const reverse = address(
          owner.itemPath + '/' + segment,
          id,
          'collection',
          owner,
        );
        add(
          id,
          request.contextRef,
          reverse,
          'read',
          '追溯关联确认凭证',
          {
            ...refs,
            contractRef: parent.contractRef,
            requestRef: request.id,
          },
          {
            identity: 'list-from-' + request.id,
            name: 'list-from-' + request.key,
          },
          primary,
        );
      }
      continue;
    }
    const parent =
      request === undefined ? undefined : requestAddresses.get(request.id);
    const exclusiveRefs =
      parent === undefined
        ? ownedRefs
        : { ...ownedRefs, requestRef: request!.id };
    add(id, contextRef, primary, 'read', '读取资源详情', exclusiveRefs);
    if (parent === undefined) continue;
    const append = topologyKind === 'exclusive_collection';
    const owner =
      append &&
      parent.entrance.shape === 'singleton' &&
      !branchEntities.has(request!.id)
        ? parent.root
        : downstreamOf(request!.id, parent.entrance);
    let action = append ? segment : 'confirmation';
    if (append && owner === parent.root)
      action = parent.appendSegments.segmentOf(id);
    if (!append) {
      const siblings = ownedConfirmations(request!.id, 'exclusive_singleton');
      if (siblings.length > 1)
        action +=
          '/' + entitySegments(siblings.map(({ id }) => id)).segmentOf(id);
    }
    const entrance = address(
      owner.itemPath + '/' + action,
      id,
      append ? 'collection' : 'singleton',
      owner,
    );
    add(
      id,
      contextRef,
      entrance,
      'confirm',
      '登记' + label,
      exclusiveRefs,
      undefined,
      primary,
    );
    if (append) {
      const ledgerOwner =
        owner === parent.root || branchEntities.has(request!.id)
          ? owner
          : parent.entrance;
      add(
        id,
        contextRef,
        address(
          ledgerOwner.itemPath + '/' + action,
          id,
          'collection',
          ledgerOwner,
        ),
        'read',
        '读取资源集合',
        exclusiveRefs,
        'list',
        primary,
      );
      if (ledgerOwner !== owner)
        contextualRead(contextRef, entrance, primary, exclusiveRefs);
    } else {
      contextualRead(contextRef, entrance, primary, exclusiveRefs);
    }
  }
  const projectedDetails = new Set(
    routes
      .filter((route) => route.id === `route.read.${route.entityRef}`)
      .map(({ entityRef }) => entityRef),
  );
  for (const entity of evidenceRoots) {
    if (entity.contextRef === undefined || projectedDetails.has(entity.id))
      continue;
    const primary = topLevel(entity.id);
    const contractRef = graph.rootContractOf(entity.contextRef)?.id;
    if (entity.kind === 'other_evidence')
      reads(entity.id, entity.contextRef, primary, {
        contractRef: handoffRefs.has(entity.id) ? contractRef : undefined,
      });
    else
      add(entity.id, entity.contextRef, primary, 'read', '读取资源详情', {
        contractRef,
      });
  }
  return routes.filter(
    (route) =>
      route.method === 'GET' || !domainContextRefs.has(route.contextRef),
  );
};
