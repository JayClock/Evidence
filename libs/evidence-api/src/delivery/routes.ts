import { bindStoryFlowsToRoutes, type BoundStoryFlow } from './storyBinding.js';
import { fieldFor } from './fieldOrigin.js';
export { fieldFor } from './fieldOrigin.js';
import {
  domainHierarchy,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RuleAST,
  type StoryKind,
  type TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';
import {
  createDomainGraph,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';

import {
  callbackRoles,
  callerRoles,
  childShape,
  type UnaddressedRoute,
} from './addressing.js';
import {
  createSegmentAllocator,
  createEntitySegmentAllocator,
  operationIdFor,
  pluralSegmentOf,
  itemParameterOf,
  rawSegmentOf,
  serviceIdOf,
} from './segments.js';

/**
 * The HTTP surface a modeled fulfillment implies.
 *
 * What a caller may send is decided by the model, not by convenience: a derived
 * value has a rule, so the service computes it, and a business time is stamped
 * when the moment actually happens, so a caller cannot backdate one.
 */

/** Why an attribute is or is not part of the request body. */
export type DeliveryFieldReason =
  | 'caller'
  | 'derived'
  | 'service-time'
  | 'service-value';

/** One attribute as the contract describes it. */
export interface DeliveryField {
  name: string;
  label: string;
  valueType: string;
  required: boolean;
  reason: DeliveryFieldReason;
  meaning: string;
  /** Rule that produces the value, for a derived field. */
  ruleRef?: string;
  ruleExpression?: string;
}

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
  | 'escalate'
  | 'register';

/** The edge is a decision branch, not an executable condition or transport. */
export type DeliveryBreachBranch = {
  relationshipRef: string;
  breachedRequestRef: string;
  condition?: string;
} & (
  | { kind: 'breach_compensation' }
  | { kind: 'escalation'; remedyKind: TerminalRemedyKind }
);

export interface DeliveryRouteResponse {
  status: number;
  description: string;
  /** Object the body describes; absent for an empty body. */
  entityRef?: string;
}

export interface DeliveryExample {
  storyId: string;
  storyKind: StoryKind;
  stepId: string;
  expectedStatus: number;
  inputs?: Record<string, unknown>;
  expect?: Record<string, unknown>;
  label: string;
  description?: string;
  value: Record<string, unknown>;
}

export const SHARED_REQUEST_IDS = 'request_ids';

export interface DeliveryRoute {
  id: string;
  /** Stable business naming input; never used to resolve a reference. */
  namingId: string;
  entityKey: string;
  operationId: string;
  method: DeliveryRouteMethod;
  path: string;
  purpose: DeliveryRoutePurpose;
  breachBranch?: DeliveryBreachBranch;
  /** Service the route is served by. */
  serviceId: string;
  contextRef: string;
  /** Evidence or domain object the route acts on. */
  entityRef: string;
  contractRef: string | null;
  requestRef: string | null;
  /** Request types whose instance IDs a shared creation accepts. */
  requestRefs?: readonly string[];
  confirmationRef: string | null;
  summary: string;
  /** Attributes the caller sends; everything else is the service's job. */
  fields: readonly DeliveryField[];
  derived: readonly DeliveryField[];
  stamped: readonly DeliveryField[];
  responses: readonly DeliveryRouteResponse[];
  shape: 'singleton' | 'collection';
  /** A collection read returns HAL summaries rather than one entity. */
  responseShape: 'item' | 'collection';
  /** HAL embedding name for collection responses. */
  collectionRel?: string;
  /** Path variables retain their modeled identity for acceptance captures. */
  parameterEntityRefs: Readonly<Record<string, string>>;
  itemPath: string;
  allowedPartyRoleRefs: readonly string[];
  /** Third-party delegates explicitly authorized to record this confirmation. */
  allowedCallbackRoleRefs?: readonly string[];
  exposure: 'external' | 'internal';
  outputFields: readonly DeliveryField[];
  /** Concrete values declared for the route's modeled entity. */
  examples: readonly DeliveryExample[];
  rules: readonly Pick<
    RuleAST,
    'id' | 'kind' | 'expression' | 'bindings' | 'target' | 'resultType'
  >[];
}

/** Commands get their own calls. Reads illustrate successful resource facts across all entrances. */
function examplesOf(
  stories: DomainModelDocument['stories'],
  flows: readonly BoundStoryFlow[],
) {
  const byCommand = new Map<string, DeliveryExample[]>();
  const byEntity = new Map<string, DeliveryExample[]>();
  function append(
    index: Map<string, DeliveryExample[]>,
    id: string,
    example: DeliveryExample,
  ) {
    const group = index.get(id) ?? [];
    group.push(example);
    index.set(id, group);
  }
  // Resource facts keep the model's declaration order across distinct command entrances.
  const byStory = new Map(flows.map((flow) => [flow.storyId, flow]));
  for (const story of stories) {
    const flow = byStory.get(story.id)!;
    for (const step of [...flow.fixtures, ...flow.steps]) {
      if (step.inherited) continue;
      const { narration, inputs, expect } =
        'stepId' in step ? step.source : {};
      const example: DeliveryExample = {
        storyId: step.storyId,
        storyKind: flow.kind,
        stepId: 'stepId' in step ? step.stepId : step.fixtureId,
        expectedStatus: step.expectedStatus,
        label: step.ref,
        description: narration,
        value: step.source.values,
        ...(inputs && { inputs }),
        ...(step.expectedStatus >= 400 && expect && { expect }),
      };
      if (step.route) append(byCommand, step.route.id, example);
      if (step.expectedStatus < 400)
        append(byEntity, step.workObjectRef, {
          ...example,
          expectedStatus: 200,
        });
    }
  }
  return (route: DeliveryRoute) =>
    (route.method === 'GET'
      ? byEntity.get(route.entityRef)
      : byCommand.get(route.id)) ?? [];
}

/** Classifies every attribute of one object once, in declaration order. */
const fieldsOf = (
  entityRef: string,
  graph: DomainGraph,
): {
  fields: DeliveryField[];
  derived: DeliveryField[];
  stamped: DeliveryField[];
} => {
  const classified = graph
    .attributesOf(entityRef)
    .map((attribute) => fieldFor(attribute, graph, entityRef));

  return {
    fields: classified.filter((field) => field.reason === 'caller'),
    derived: classified.filter((field) => field.reason === 'derived'),
    stamped: classified.filter((field) => field.reason === 'service-time'),
  };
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
export const buildDeliveryRoutes = (
  document: DomainModelDocument,
  contextRefs?: ReadonlySet<string>,
): DeliveryRoute[] => {
  const graph = createDomainGraph(document);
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
  const anchoredEntryRefs = new Set<string>();
  for (const entry of preContractEntries) {
    if (entry.anchorRef === undefined) continue;
    const entries = anchoredEntries.get(entry.anchorRef) ?? [];
    entries.push(entry);
    anchoredEntries.set(entry.anchorRef, entries);
    anchoredEntryRefs.add(entry.id);
  }
  const usesDomainAnchor = (ref: string) =>
    anchoredEntryRefs.has(ref) ||
    anchoredEntryRefs.has(answeredBy.get(ref) ?? '');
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
          (entity.kind === 'rfp' && entity.anchorRef === undefined) ||
          entity.kind === 'fulfillment_confirmation' ||
          (entity.kind === 'proposal' &&
            !answeredBy.has(entity.id) &&
            entity.anchorRef === undefined) ||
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
  const routes: DeliveryRoute[] = [];
  type Address = {
    path: string;
    itemPath: string;
    shape: DeliveryRoute['shape'];
    parameterEntityRefs: Record<string, string>;
  };
  const address = (
    path: string,
    entityRef: string,
    shape: DeliveryRoute['shape'],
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
    const classified = fieldsOf(entityRef, graph);
    if (refs.requestRefs !== undefined) {
      classified.fields = [
        ...classified.fields.filter(({ name }) => name !== SHARED_REQUEST_IDS),
        {
          name: SHARED_REQUEST_IDS,
          label: '关联履约请求',
          valueType: 'list',
          required: true,
          reason: 'caller',
          meaning: '此共享凭证关联的履约请求实例 ID',
        },
      ];
    }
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
    const route: UnaddressedRoute = {
      id: 'route.' + identity + '.' + entityRef,
      namingId: 'route.' + name + '.' + entity.key,
      entityKey: entity.key,
      operationId: operationIdFor(name, entity.key),
      method: reading ? 'GET' : 'POST',
      path: reading && !collectionRead ? location.itemPath : location.path,
      purpose,
      ...(breachBranch === undefined ? {} : { breachBranch }),
      serviceId: serviceIdOf(keyOf(contextRef)),
      contextRef,
      entityRef,
      contractRef: refs.contractRef ?? null,
      requestRef: refs.requestRef ?? null,
      ...(refs.requestRefs === undefined
        ? {}
        : { requestRefs: refs.requestRefs }),
      confirmationRef: refs.confirmationRef ?? null,
      summary,
      ...classified,
      fields: reading ? [] : classified.fields,
      responses: [
        accepted
          ? {
              status: 202,
              description: '已受理处理；读取请求以跟踪结果',
              entityRef,
            }
          : { status: reading ? 200 : 201, description: summary, entityRef },
        ...(reading
          ? [{ status: 404, description: '资源不存在' }]
          : purpose === 'open'
            ? []
            : [
                { status: 409, description: '业务窗口已关闭或资源状态冲突' },
                { status: 422, description: '输入内容或业务角色不成立' },
              ]),
      ],
    };
    const allowedPartyRoleRefs = callerRoles(graph, route);
    const allowedCallbackRoleRefs = callbackRoles(graph, route);
    routes.push({
      ...route,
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
      allowedPartyRoleRefs,
      ...(allowedCallbackRoleRefs.length === 0
        ? {}
        : { allowedCallbackRoleRefs }),
      exposure:
        allowedPartyRoleRefs.length + allowedCallbackRoleRefs.length === 0
          ? 'internal'
          : 'external',
      rules: graph
        .rules()
        .filter(
          (rule) =>
            rule.target?.entityRef === entityRef ||
            Object.values(rule.bindings).some(
              (binding) => 'ref' in binding && binding.ref === entityRef,
            ),
        )
        .map(({ id, kind, expression, bindings, target, resultType }) => ({
          id,
          kind,
          expression,
          bindings,
          ...(target === undefined ? {} : { target }),
          resultType,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      outputFields: graph
        .attributesOf(entityRef)
        .map((attribute) => fieldFor(attribute, graph, entityRef)),
      examples: [],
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
      if (participant.lifecycle === 'creatable')
        add(id, context.id, parent, 'register', '建档' + participant.label);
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
        const root = entryAddress(rfp);
        if (root === undefined) continue;
        rfpAddresses.set(rfp.id, root);
        add(
          rfp.id,
          context.id,
          root,
          'open',
          '发起' + rfp.label + '，向对方征询方案',
        );
        reads(rfp.id, context.id, root);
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
        const child =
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
        if (child === undefined) continue;
        add(
          proposal.id,
          context.id,
          child,
          'propose',
          parent === undefined
            ? '提交' + proposal.label + '（模型未声明所属征询）'
            : '提交' +
                proposal.label +
                '，回应' +
                graph.getEntity(rfpRef!)!.label,
        );
        reads(proposal.id, context.id, child);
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
          const primary = contractAddresses.get(owner)!;
          const sign = address(
            child.itemPath + '/' + signSegments.segmentOf(contract.id),
            contract.id,
            'singleton',
            child,
          );
          // Signing executes in the contract service while retaining the proposal URI.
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
            primary,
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
  const examplesFor = examplesOf(
    document.stories,
    bindStoryFlowsToRoutes(document, routes),
  );
  return routes
    .filter(
      (route) => contextRefs === undefined || contextRefs.has(route.contextRef),
    )
    .sort(compareRoutes)
    .map((route) => ({ ...route, examples: examplesFor(route) }));
};

export const compareRoutes = (a: DeliveryRoute, b: DeliveryRoute): number =>
  a.serviceId.localeCompare(b.serviceId) ||
  a.namingId.localeCompare(b.namingId);
