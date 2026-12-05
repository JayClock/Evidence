import {
  domainHierarchy,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import {
  createSegmentAllocator,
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
  shape: 'singleton' | 'collection';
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
  const collectionAnchoredEntryRefs = new Set<string>();
  const singletonAnchoredEntryRefs = new Set<string>();
  for (const entry of preContractEntries) {
    if (entry.anchorRef === undefined) continue;
    const entries = anchoredEntries.get(entry.anchorRef) ?? [];
    entries.push(entry);
    anchoredEntries.set(entry.anchorRef, entries);
    const shape = childShape(graph, entry.anchorRef, entry.id);
    (shape === 'collection'
      ? collectionAnchoredEntryRefs
      : singletonAnchoredEntryRefs
    ).add(entry.id);
  }
  const usesDomainAnchor = (ref: string) =>
    singletonAnchoredEntryRefs.has(ref) ||
    singletonAnchoredEntryRefs.has(answeredBy.get(ref) ?? '');
  const anchoredContractRefs = new Set(
    graph.relationships().flatMap((edge) => {
      const contract = graph.getEntity(edge.sourceRef);
      return edge.kind === 'references' &&
        contract?.category === 'evidence' &&
        contract.kind === 'contract' &&
        usesDomainAnchor(edge.targetRef)
        ? [contract.id]
        : [];
    }),
  );
  const evidenceRoots = graph
    .entities()
    .filter(
      (entity) =>
        entity.category === 'evidence' &&
        (entity.kind === 'contract' ||
          (entity.kind === 'rfp' &&
            (entity.anchorRef === undefined ||
              collectionAnchoredEntryRefs.has(entity.id))) ||
          entity.kind === 'fulfillment_confirmation' ||
          (entity.kind === 'proposal' &&
            !answeredBy.has(entity.id) &&
            (entity.anchorRef === undefined ||
              collectionAnchoredEntryRefs.has(entity.id))) ||
          (entity.kind === 'other_evidence' &&
            !domainContextRefs.has(entity.contextRef ?? '') &&
            (handoffRefs.has(entity.id) ||
              entity.attributes?.some((field) => field.valueType === 'id')))),
    );
  const roots = [
    ...evidenceRoots,
    ...hierarchies.flatMap(({ roots }) => roots),
  ];
  const keyOf = (ref: string) => graph.getEntity(ref)!.key;
  const entitySegments = (
    refs: readonly string[],
    segmentFor?: (key: string, ref: string) => string,
    reserved?: readonly string[],
  ) => createEntitySegmentAllocator(refs, keyOf, segmentFor, reserved);
  const rootSegments = entitySegments(
    roots.map(({ id }) => id),
    pluralSegmentOf,
  );
  const routes: RouteAddress[] = [];
  type Address = {
    path: string;
    itemPath: string;
    shape: RouteAddress['shape'];
    parameterEntityRefs: Record<string, string>;
  };
  const address = (
    path: string,
    entityRef: string,
    shape: RouteAddress['shape'],
    parent?: Address,
    itemParameter = itemParameterOf(
      keyOf(entityRef),
      graph.getEntity(entityRef)?.kind === 'contract' &&
        graph.getEntity(entityRef)?.category === 'evidence'
        ? 'contract'
        : 'resource',
    ),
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
    suffix?: string | { identity: string; name: string },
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
    const collectionRead = reading && suffix !== undefined;
    const item = primary ?? location;
    const identity =
      typeof suffix === 'object' ? suffix.identity : (suffix ?? purpose);
    const name = typeof suffix === 'object' ? suffix.name : (suffix ?? purpose);
    routes.push({
      id: 'route.' + identity + '.' + entityRef,
      namingId: 'route.' + name + '.' + entity.key,
      entityKey: entity.key,
      operationId: operationIdFor(name, entity.key),
      method: reading ? 'GET' : 'POST',
      path: reading && !collectionRead ? location.itemPath : location.path,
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
      shape: item.shape,
      itemPath: item.itemPath,
      responseShape: collectionRead ? 'collection' : 'item',
      ...(collectionRead
        ? { collectionRel: `ev:${pluralSegmentOf(entity.key)}` }
        : {}),
      parameterEntityRefs: {
        ...item.parameterEntityRefs,
        ...location.parameterEntityRefs,
      },
    });
  };
  const reads = (
    entityRef: string,
    contextRef: string,
    location: Address,
    refs: Parameters<typeof add>[5] = {},
    listId = 'list',
  ) => {
    add(entityRef, contextRef, location, 'read', '读取资源详情', refs);
    if (location.shape === 'collection')
      add(
        entityRef,
        contextRef,
        location,
        'read',
        '读取资源集合',
        refs,
        listId,
      );
  };
  const topLevel = (entityRef: string, parameter?: string) =>
    address(
      '/' + rootSegments.segmentOf(entityRef),
      entityRef,
      'collection',
      undefined,
      parameter,
    );
  const contractAddresses = new Map<string, Address>();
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
  const primaryEntryAddress = (entryRef: string, entrance: Address) => {
    if (!collectionAnchoredEntryRefs.has(entryRef)) return entrance;
    // Keep the entry's own parameter disjoint from the anchor parameters on POST.
    const parameter = Object.keys(entrance.parameterEntityRefs).find(
      (name) => entrance.parameterEntityRefs[name] === entryRef,
    );
    return topLevel(entryRef, parameter);
  };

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

  for (const context of contexts) {
    if (context.kind !== 'contract') continue;
    const contract = graph.rootContractOf(context.id);
    if (contract === undefined) continue;
    const parameter = anchoredContractRefs.has(contract.id)
      ? itemParameterOf(contract.key, 'resource')
      : undefined;
    contractAddresses.set(context.id, topLevel(contract.id, parameter));
  }
  const requestAddresses = new Map<
    string,
    {
      child: Address;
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
      const root = contractAddresses.get(context.id)!;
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
        .filter(({ request }) => shapes.get(request.id) === 'singleton')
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
            ? rootSegments.segmentOf(id)
            : childSegment(key, shapes.get(id)!),
        ['confirmations', 'handoffs'],
      );
      for (const pair of pairs) {
        const shape = shapes.get(pair.request.id)!;
        const child = address(
          root.itemPath + '/' + segments.segmentOf(pair.request.id),
          pair.request.id,
          shape,
          root,
        );
        requestAddresses.set(pair.request.id, {
          child,
          root,
          contractRef: contract.id,
          appendSegments: segments,
        });
        const refs = { ...contractRefs, requestRef: pair.request.id };
        if (!branchEntities.has(pair.request.id))
          add(
            pair.request.id,
            context.id,
            child,
            'request',
            '发起' + pair.request.label + '，开启一个有截止时间的履约窗口',
            refs,
          );
        reads(pair.request.id, context.id, child, refs, 'ledger');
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
      const rfpAddresses = new Map<string, Address>();
      for (const rfp of rfps) {
        const entrance = entryAddress(rfp);
        if (entrance === undefined) continue;
        const primary = primaryEntryAddress(rfp.id, entrance);
        rfpAddresses.set(rfp.id, primary);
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
        const parent =
          rfpRef === undefined ? undefined : rfpAddresses.get(rfpRef);
        if (rfpRef !== undefined && parent === undefined) continue;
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
        const primary = primaryEntryAddress(proposal.id, entrance);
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
        reads(proposal.id, context.id, primary);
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
          contracts.map(({ id }) => [
            id,
            usesDomainAnchor(proposal.id)
              ? childShape(graph, proposal.id, id)
              : ('collection' as const),
          ]),
        );
        const signSegments = entitySegments(
          contracts.map(({ id }) => id),
          (key, id) =>
            shapes.get(id) === 'singleton'
              ? rawSegmentOf(key)
              : rootSegments.segmentOf(id),
        );
        for (const contract of contracts) {
          const owner = contract.contextRef!;
          const contractAddress = contractAddresses.get(owner)!;
          const sign = address(
            primary.itemPath + '/' + signSegments.segmentOf(contract.id),
            contract.id,
            'singleton',
            primary,
          );
          // Signing executes in the contract context while retaining the proposal URI.
          add(
            contract.id,
            owner,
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
  const handoffAddresses = new Map<string, Address>();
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
    let primary: Address;
    if (compensation) {
      const location = requestAddresses.get(dependent.id);
      if (location === undefined) continue;
      primary = location.child;
    } else {
      let canonical = handoffAddresses.get(dependent.id);
      if (canonical === undefined) {
        canonical = address(
          parent.root.itemPath +
            '/handoffs/' +
            rootSegments.segmentOf(dependent.id),
          dependent.id,
          'collection',
          parent.root,
        );
        handoffAddresses.set(dependent.id, canonical);
        reads(dependent.id, owner, canonical, refs);
      }
      primary = canonical;
    }
    const entrance = address(
      parent.child.itemPath +
        (compensation ? '/compensations/' : '/handoffs/') +
        segment,
      dependent.id,
      primary.shape,
      parent.child,
    );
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
      {
        relationshipRef: edge.id,
        breachedRequestRef: edge.targetRef,
        ...(edge.notes === undefined ? {} : { condition: edge.notes }),
        ...(branch.kind === 'terminal_escalation'
          ? { kind: 'escalation', remedyKind: branch.remedyKind }
          : { kind: 'breach_compensation' }),
      },
    );
  }
  for (const { entity, incomingRequests, topologyKind } of confirmations) {
    const { id, key, contextRef, label } = entity;
    if (contextRef === undefined) continue;
    const refs = { confirmationRef: id };
    const segment = rootSegments.segmentOf(id);
    const parameter = operationIdFor('', rawSegmentOf(key)) + 'Id';
    const root = contractAddresses.get(contextRef);
    if (root === undefined) continue;
    const contract = graph.rootContractOf(contextRef)!;
    const primary = address(
      root.itemPath + '/confirmations/' + segment,
      id,
      'collection',
      root,
      parameter,
    );
    const ownedRefs = { ...refs, contractRef: contract.id };
    const request = incomingRequests[0];
    if (topologyKind === 'shared') {
      const requestRefs = [...incomingRequests]
        .sort((a, b) => a.key.localeCompare(b.key))
        .map(({ id }) => id);
      add(id, contextRef, primary, 'read', '读取资源详情', ownedRefs);
      add(id, contextRef, primary, 'confirm', '登记' + label, {
        ...ownedRefs,
        requestRefs,
      });
      for (const request of incomingRequests) {
        const parent = requestAddresses.get(request.id);
        if (parent === undefined || request.contextRef === undefined) continue;
        const reverse = address(
          parent.child.itemPath + '/' + segment,
          id,
          'collection',
          parent.child,
          parameter,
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
      append && parent.child.shape === 'singleton' ? parent.root : parent.child;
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
      parameter,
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
    if (append)
      add(
        id,
        contextRef,
        entrance,
        'read',
        '读取资源集合',
        exclusiveRefs,
        'list',
        primary,
      );
  }
  for (const entity of roots.filter(
    (entity) =>
      entity.category === 'evidence' &&
      entity.kind === 'other_evidence' &&
      !handoffRefs.has(entity.id),
  )) {
    if (entity.category === 'evidence' && entity.contextRef !== undefined)
      reads(
        entity.id,
        entity.contextRef,
        address(
          '/' + rootSegments.segmentOf(entity.id),
          entity.id,
          'collection',
        ),
      );
  }
  return routes.filter(
    (route) =>
      route.method === 'GET' || !domainContextRefs.has(route.contextRef),
  );
};
