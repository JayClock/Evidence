import { evidenceStageOf } from './lifecycle.js';
import {
  ownerContextOf,
  groupDefinedBy,
  type AttributeAST,
  type ContextEntityAST,
  type DomainModelDocument,
  type EntityAST,
  type EvidenceEntityAST,
  type EvidenceStage,
  type ParticipantEntityAST,
  type RelationshipAST,
  type RoleEntityAST,
  type RuleAST,
  type TerminalRemedyKind,
  findAttribute,
  isContextEntity,
  isContractEntity,
  isEvidenceEntity,
  decisionRequestRef,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isParticipantEntity,
  isRoleEntity,
} from '@evidence/schema';
import {
  type DomainHierarchy,
  indexDomainHierarchies,
} from '../queries/domainHierarchy.js';
import {
  channelEntryHost,
  channelSubjectInputs,
  type ChannelSubjectInput,
  isChannelEvidence,
  isNegotiationReference,
} from '../queries/channelNegotiation.js';
import { signingContextsOf } from '../validation/validateRelationship.js';

/** One request paired with the results and rules that decide its fulfillment. */
export interface FulfillmentPair {
  readonly request: EvidenceEntityAST;
  /** Root Contract of the request's Contract Context, when modeled. */
  readonly contract: EvidenceEntityAST | null;
  /** The other party to the bilateral contract, opposite the request's right holder. */
  readonly obligorRoleRef?: string;
  /** Same-context confirmations referencing the request directly or through another confirmation. */
  readonly confirmations: readonly EvidenceEntityAST[];
  /** Same-context `role.evidence` sockets directly closing the request. */
  readonly confirmationRoles: readonly RoleEntityAST[];
  /** `other_evidence` moments referencing the request or its confirmations. */
  readonly proofs: readonly EvidenceEntityAST[];
  readonly completionRules: readonly RuleAST[];
  readonly breachRules: readonly RuleAST[];
}

export interface NegotiationRound {
  readonly evidence: EvidenceEntityAST;
  readonly predecessors: readonly EvidenceEntityAST[];
  readonly responses: readonly EvidenceEntityAST[];
  readonly signingContracts: readonly EvidenceEntityAST[];
}

export interface PreContractPair {
  readonly rfp: EvidenceEntityAST;
  readonly proposals: readonly EvidenceEntityAST[];
}

export type BreachOutcomeBranch =
  | {
      readonly kind: 'compensation_pair';
      readonly edge: RelationshipAST;
      readonly compensation: FulfillmentPair;
    }
  | {
      readonly kind: 'terminal_escalation';
      readonly edge: RelationshipAST;
      readonly handoff: EvidenceEntityAST;
      readonly remedyKind: TerminalRemedyKind;
    };

export interface BreachChainNode {
  readonly requestId: string;
  readonly branches: readonly BreachOutcomeBranch[];
}

export interface ClassifiedConfirmation {
  readonly entity: EvidenceEntityAST;
  readonly incomingRequests: readonly EvidenceEntityAST[];
  readonly topologyKind:
    | 'exclusive_singleton'
    | 'exclusive_collection'
    | 'shared';
}

export type RelationshipSemantic =
  | 'fulfillment'
  | 'channelResponse'
  | 'signing'
  | 'subjectMatter'
  | 'compensation'
  | 'escalation'
  | 'terminalRemedy'
  | 'evidenceSocket';

/**
 * Read-only indexes over one immutable {@link DomainModelDocument}.
 *
 * The graph is rebuilt whenever the session document changes; every lookup is
 * O(1) for indexed objects. Fulfillment projections are derived on first use.
 */
export interface DomainGraph {
  readonly document: DomainModelDocument;
  getEntity(entityId: string): EntityAST | undefined;
  getRule(ruleId: string): RuleAST | undefined;
  hasDuplicateRule(ruleId: string): boolean;
  getRelationship(relationshipId: string): RelationshipAST | undefined;
  entities(): readonly EntityAST[];
  rules(): readonly RuleAST[];
  relationships(): readonly RelationshipAST[];
  attributesOf(entityId: string): readonly AttributeAST[];
  attribute(entityId: string, attributeName: string): AttributeAST | undefined;
  /** Relationships pointing at or from the object. */
  outgoing(objectId: string): readonly RelationshipAST[];
  incoming(objectId: string): readonly RelationshipAST[];
  /** Distinct object ids reachable through one formal relationship. */
  relatedIds(objectId: string): readonly string[];
  /** Objects owned by one Context through `contextRef`. */
  entitiesInContext(contextId: string): readonly EntityAST[];
  domainHierarchyOf(context: ContextEntityAST): DomainHierarchy;
  /** Resolve supporting evidence against its own context and direct channel references. */
  evidenceStageOf(entity: EvidenceEntityAST): EvidenceStage | undefined;
  /** Root Contract of a Contract Context. */
  rootContractOf(contextId: string): EvidenceEntityAST | undefined;
  rulesInContext(contextId: string): readonly RuleAST[];
  rulesReferencing(entityId: string): readonly RuleAST[];
  rulesAffecting(entityId: string): readonly RuleAST[];
  classifyRelationshipSemantic(
    edge: RelationshipAST,
  ): RelationshipSemantic | undefined;
  derivationRule(entityId: string, attributeName: string): RuleAST | undefined;
  fulfillmentPairs(): readonly FulfillmentPair[];
  fulfillmentPair(requestId: string): FulfillmentPair | undefined;
  fulfillmentConfirmations(): readonly ClassifiedConfirmation[];
  /** Earlier rounds first, then responses; non-topological leftovers in cyclic drafts. */
  negotiationRounds(contextId: string): readonly NegotiationRound[];
  negotiationPredecessors(evidenceId: string): readonly EvidenceEntityAST[];
  negotiationResponses(evidenceId: string): readonly EvidenceEntityAST[];
  channelSubjectInputs(evidenceId: string): readonly ChannelSubjectInput[];
  channelEntryHost(evidenceId: string): string | undefined;
  preContractPairs(): readonly PreContractPair[];
  subjectMattersOf(evidenceId: string): readonly ParticipantEntityAST[];
  partiesOfRole(roleId: string): readonly ParticipantEntityAST[];
  /** Confirmation evidence playing this socket, in stable ID order. */
  confirmationProvidersOf(socketRoleId: string): readonly EvidenceEntityAST[];
  playedEvidenceRolesOf(evidenceId: string): readonly RoleEntityAST[];
  socketRolesInContext(contextId: string): readonly RoleEntityAST[];
  /** Direct, explicitly modeled outcomes; an untyped escalation is not terminal. */
  breachOutcomesOf(requestId: string): readonly BreachOutcomeBranch[];
  /** Breadth-first, with each reachable request emitted once even in invalid drafts. */
  breachChainsOf(requestId: string): readonly BreachChainNode[];
}

const isPrimaryReference = (edge: RelationshipAST): boolean =>
  edge.kind === 'references' &&
  (edge.flowKind === undefined || edge.flowKind === 'primary');

/** Scope checks can also start from explicit branch receipts and rule-bound results. */
export function fulfillmentEndpoints(
  graph: Pick<DomainGraph, 'getEntity' | 'incoming' | 'outgoing'>,
  request: EvidenceEntityAST,
  additionalRefs: readonly string[] = [],
) {
  const confirmations = new Set<EvidenceEntityAST>();
  const roles = new Set<RoleEntityAST>();
  const collectIncoming = (id: string) => {
    for (const edge of graph.incoming(id)) {
      if (!isPrimaryReference(edge)) continue;
      const source = graph.getEntity(edge.sourceRef);
      if (
        isFulfillmentConfirmation(source) &&
        source.contextRef === request.contextRef
      )
        confirmations.add(source);
    }
  };
  const collectRole = (target: EntityAST | undefined) => {
    if (
      isRoleEntity(target) &&
      target.kind === 'evidence' &&
      target.contextRef === request.contextRef
    )
      roles.add(target);
  };
  collectIncoming(request.id);
  for (const edge of graph.outgoing(request.id)) {
    if (isPrimaryReference(edge)) collectRole(graph.getEntity(edge.targetRef));
  }
  for (const ref of additionalRefs) {
    const target = graph.getEntity(ref);
    if (
      isFulfillmentConfirmation(target) &&
      target.contextRef === request.contextRef
    )
      confirmations.add(target);
    else collectRole(target);
  }
  // Set iteration visits newly discovered confirmations once, including in cyclic drafts.
  for (const confirmation of confirmations) collectIncoming(confirmation.id);
  return { confirmations: [...confirmations], confirmationRoles: [...roles] };
}

export function createDomainGraph(document: DomainModelDocument): DomainGraph {
  const entityById = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const ruleById = new Map<string, RuleAST>();
  let duplicateRuleIds: Set<string> | undefined;
  const referencing = new Map<string, RuleAST[]>();
  const affecting = new Map<string, Set<RuleAST>>();
  const addAffected = (id: string, rule: RuleAST) => {
    const rules = affecting.get(id) ?? new Set<RuleAST>();
    rules.add(rule);
    affecting.set(id, rules);
  };
  for (const rule of document.rules) {
    if (ruleById.has(rule.id)) (duplicateRuleIds ??= new Set()).add(rule.id);
    ruleById.set(rule.id, rule);
    const bindRefs = new Set(
      Object.values(rule.bindings).flatMap((binding) =>
        'ref' in binding ? [binding.ref] : [],
      ),
    );
    for (const ref of bindRefs) {
      const rules = referencing.get(ref) ?? [];
      rules.push(rule);
      referencing.set(ref, rules);
      addAffected(ref, rule);
    }
    if (rule.target) addAffected(rule.target.entityRef, rule);
  }
  for (const entity of document.entities) {
    for (const attribute of entity.attributes ?? []) {
      const rule =
        attribute.derivedByRuleRef && ruleById.get(attribute.derivedByRuleRef);
      if (rule) addAffected(entity.id, rule);
    }
  }
  const rulesByEntity = new Map(
    [...affecting].map(([id, rules]) => [id, [...rules]] as const),
  );
  const rulesByContext = groupDefinedBy(
    document.rules,
    (rule) => rule.contextRef,
  );
  const classifyRelationshipSemantic = (
    edge: RelationshipAST,
  ): RelationshipSemantic | undefined => {
    const source = entityById.get(edge.sourceRef);
    const target = entityById.get(edge.targetRef);
    if (edge.kind === 'signs') return 'signing';
    if (edge.kind === 'plays_role') {
      return isEvidenceEntity(source) &&
        isRoleEntity(target) &&
        target.kind === 'evidence'
        ? 'evidenceSocket'
        : undefined;
    }
    if (edge.flowKind === 'breach_compensation') return 'compensation';
    if (edge.flowKind === 'escalation') {
      return edge.terminalRemedyKind === undefined
        ? 'escalation'
        : 'terminalRemedy';
    }
    if (!isEvidenceEntity(source)) return undefined;
    if (isParticipantEntity(target) && target.kind === 'thing')
      return 'subjectMatter';
    if (isRoleEntity(target) && target.kind === 'evidence')
      return 'evidenceSocket';
    if (!isEvidenceEntity(target)) return undefined;
    if (
      source.kind === 'fulfillment_confirmation' &&
      target.kind === 'fulfillment_request'
    )
      return 'fulfillment';
    if (isNegotiationReference(edge, (id) => entityById.get(id)))
      return 'channelResponse';
    return undefined;
  };
  const relationshipById = new Map(
    document.relationships.map((relationship) => [
      relationship.id,
      relationship,
    ]),
  );
  const outgoing = Map.groupBy(
    document.relationships,
    (relationship) => relationship.sourceRef,
  );
  const incoming = Map.groupBy(
    document.relationships,
    (relationship) => relationship.targetRef,
  );
  const adjacency = {
    getEntity: (id: string) => entityById.get(id),
    outgoing: (id: string) => outgoing.get(id) ?? [],
    incoming: (id: string) => incoming.get(id) ?? [],
  };
  const roleEndpoints = (
    edges: readonly RelationshipAST[],
    ref: 'sourceRef' | 'targetRef',
  ) =>
    [
      ...new Set(
        edges
          .filter((edge) => edge.kind === 'plays_role')
          .map((edge) => edge[ref]),
      ),
    ]
      .sort()
      .map((id) => entityById.get(id));
  const inContext = groupDefinedBy(document.entities, (entity) =>
    isContextEntity(entity) ? undefined : ownerContextOf(entity),
  );
  let pairs: readonly FulfillmentPair[] | undefined;
  let pairsByRequest: Map<string, FulfillmentPair> | undefined;
  let confirmations: readonly ClassifiedConfirmation[] | undefined;
  let channelPairs: readonly PreContractPair[] | undefined;
  const predecessors = new Map<string, Set<EvidenceEntityAST>>();
  const responses = new Map<string, Set<EvidenceEntityAST>>();
  const resolve = (id: string) => entityById.get(id);
  function addRound(
    index: typeof predecessors,
    id: string,
    round: EvidenceEntityAST,
  ) {
    const entries = index.get(id) ?? new Set();
    entries.add(round);
    index.set(id, entries);
  }
  for (const edge of document.relationships) {
    if (!isNegotiationReference(edge, resolve)) continue;
    addRound(
      predecessors,
      edge.sourceRef,
      resolve(edge.targetRef) as EvidenceEntityAST,
    );
    addRound(
      responses,
      edge.targetRef,
      resolve(edge.sourceRef) as EvidenceEntityAST,
    );
  }
  const negotiationPredecessors = (id: string) => [
    ...(predecessors.get(id) ?? []),
  ];
  const negotiationResponses = (id: string) => [...(responses.get(id) ?? [])];
  const negotiationRounds = (contextId: string): NegotiationRound[] => {
    const members = (inContext.get(contextId) ?? []).filter(isChannelEvidence);
    const byKey = (a: EntityAST, b: EntityAST) => a.key.localeCompare(b.key);
    const roots = members.filter(({ id }) => !predecessors.has(id)).sort(byKey);
    const counts = new Map(
      members.map(({ id }) => [id, predecessors.get(id)?.size ?? 0]),
    );
    const rounds = new Set(roots);
    for (const { id } of rounds) {
      for (const response of negotiationResponses(id).sort(byKey)) {
        const remaining = (counts.get(response.id) ?? 1) - 1;
        counts.set(response.id, remaining);
        if (remaining === 0) rounds.add(response as (typeof members)[number]);
      }
    }
    for (const member of members) rounds.add(member);
    return [...rounds].map((evidence) => ({
      evidence,
      predecessors: negotiationPredecessors(evidence.id),
      responses: negotiationResponses(evidence.id),
      signingContracts:
        evidence.kind !== 'proposal' || responses.has(evidence.id)
          ? []
          : (outgoing.get(evidence.id) ?? [])
              .filter((edge) => signingContextsOf(edge, resolve) !== undefined)
              .map(({ targetRef }) => resolve(targetRef))
              .filter(isContractEntity),
    }));
  };

  const rootContractOf = (contextId: string): EvidenceEntityAST | undefined => {
    const context = entityById.get(contextId);

    if (context === undefined || !isContextEntity(context)) {
      return undefined;
    }

    const contracts = (context.rootRefs ?? [])
      .map((ref) => entityById.get(ref))
      .filter(isContractEntity);

    return contracts.length === 1 ? contracts[0] : undefined;
  };

  const referencesTo = (objectId: string): readonly EntityAST[] =>
    [
      ...new Set(
        (incoming.get(objectId) ?? [])
          .filter(isPrimaryReference)
          .map((relationship) => relationship.sourceRef),
      ),
    ]
      .map((ref) => entityById.get(ref))
      .filter((entity): entity is EntityAST => entity !== undefined);

  const classifyConfirmation = (
    entity: EvidenceEntityAST,
  ): ClassifiedConfirmation => {
    const requests = new Set<EvidenceEntityAST>();
    const directRequestEdges: RelationshipAST[] = [];
    const parentEdges: RelationshipAST[] = [];
    const visited = new Set([entity]);
    for (const current of visited) {
      for (const edge of adjacency.outgoing(current.id)) {
        if (!isPrimaryReference(edge)) continue;
        const target = entityById.get(edge.targetRef);
        if (
          isFulfillmentRequest(target) &&
          target.contextRef === entity.contextRef
        ) {
          requests.add(target);
          if (current === entity) directRequestEdges.push(edge);
        } else if (
          isFulfillmentConfirmation(target) &&
          target.contextRef === entity.contextRef
        ) {
          visited.add(target);
          if (current === entity) parentEdges.push(edge);
        }
      }
    }
    // A direct request owns the write route even when another confirmation is its basis.
    const direct = directRequestEdges.length > 0;
    const edges = direct ? directRequestEdges : parentEdges;
    const shared = direct
      ? new Set(edges.map((edge) => edge.targetRef)).size > 1 ||
        edges.some(
          (edge) =>
            edge.targetCardinality !== undefined &&
            edge.targetCardinality.max !== 1,
        )
      : requests.size > 0 &&
        (requests.size > 1 ||
          edges.some((edge) => edge.targetCardinality?.max !== 1));
    const singleton =
      requests.size > 0 &&
      edges.every((edge) => edge.sourceCardinality?.max === 1);
    return {
      entity,
      incomingRequests: [...requests],
      topologyKind: shared
        ? 'shared'
        : singleton
          ? 'exclusive_singleton'
          : 'exclusive_collection',
    };
  };

  const buildPair = (request: EvidenceEntityAST): FulfillmentPair => {
    const contract = request.contextRef
      ? rootContractOf(request.contextRef)
      : undefined;
    const parties = contract?.roleRefs;
    const holder = request.responsibleRoleRef;
    const { confirmations, confirmationRoles } = fulfillmentEndpoints(
      adjacency,
      request,
    );
    const proofSources = [request.id, ...confirmations.map(({ id }) => id)];
    const proofs = proofSources
      .flatMap((sourceId) => referencesTo(sourceId))
      .filter(
        (entity): entity is EvidenceEntityAST =>
          isEvidenceEntity(entity) && entity.kind === 'other_evidence',
      )
      .filter(
        (entity, index, list) =>
          list.findIndex((candidate) => candidate.id === entity.id) === index,
      );

    return {
      request,
      contract: contract ?? null,
      obligorRoleRef:
        holder && parties?.length === 2 && parties.includes(holder)
          ? parties.find((id) => id !== holder)
          : undefined,
      confirmations,
      confirmationRoles,
      proofs,
      completionRules: document.rules.filter(
        (rule) =>
          rule.kind === 'completion' && decisionRequestRef(rule) === request.id,
      ),
      breachRules: document.rules.filter(
        (rule) =>
          rule.kind === 'breach' && decisionRequestRef(rule) === request.id,
      ),
    };
  };

  const ensurePairs = (): readonly FulfillmentPair[] => {
    if (pairs === undefined) {
      pairs = document.entities.filter(isFulfillmentRequest).map(buildPair);
      pairsByRequest = new Map(
        pairs.map((pair) => [pair.request.id, pair] as const),
      );
    }

    return pairs;
  };

  const fulfillmentPair = (requestId: string): FulfillmentPair | undefined => {
    ensurePairs();
    return pairsByRequest?.get(requestId);
  };

  const breachOutcomesOf = (
    requestId: string,
  ): readonly BreachOutcomeBranch[] => {
    if (!isFulfillmentRequest(entityById.get(requestId))) return [];
    const branches: BreachOutcomeBranch[] = [];
    for (const edge of incoming.get(requestId) ?? []) {
      if (edge.kind !== 'references') continue;
      if (edge.flowKind === 'breach_compensation') {
        const compensation = fulfillmentPair(edge.sourceRef);
        if (compensation !== undefined)
          branches.push({ kind: 'compensation_pair', edge, compensation });
      } else if (
        edge.flowKind === 'escalation' &&
        edge.terminalRemedyKind !== undefined
      ) {
        const handoff = entityById.get(edge.sourceRef);
        if (isEvidenceEntity(handoff) && handoff.kind === 'other_evidence')
          branches.push({
            kind: 'terminal_escalation',
            edge,
            handoff,
            remedyKind: edge.terminalRemedyKind,
          });
      }
    }
    return branches;
  };

  let lookupHierarchy: ReturnType<typeof indexDomainHierarchies> | undefined;
  return {
    document,
    ...adjacency,
    getRule: (ruleId) => ruleById.get(ruleId),
    hasDuplicateRule: (ruleId) => duplicateRuleIds?.has(ruleId) ?? false,
    getRelationship: (relationshipId) => relationshipById.get(relationshipId),
    entities: () => document.entities,
    rules: () => document.rules,
    relationships: () => document.relationships,
    attributesOf: (entityId) => entityById.get(entityId)?.attributes ?? [],
    attribute: (entityId, attributeName) =>
      findAttribute(entityById.get(entityId), attributeName),
    relatedIds: (objectId) => {
      const related = new Set<string>();

      for (const relationship of [
        ...(outgoing.get(objectId) ?? []),
        ...(incoming.get(objectId) ?? []),
      ]) {
        related.add(
          relationship.sourceRef === objectId
            ? relationship.targetRef
            : relationship.sourceRef,
        );
      }

      return [...related];
    },
    entitiesInContext: (contextId) => inContext.get(contextId) ?? [],
    domainHierarchyOf: (context) =>
      (lookupHierarchy ??= indexDomainHierarchies(document))(context),
    evidenceStageOf: (entity) => {
      const context = entity.contextRef
        ? entityById.get(entity.contextRef)
        : undefined;
      if (!isContextEntity(context)) return evidenceStageOf(entity);
      if (
        context.kind !== 'pre_contract' ||
        entity.kind !== 'other_evidence' ||
        entity.stage !== undefined
      )
        return evidenceStageOf(entity, context);

      const referencedStages = adjacency.outgoing(entity.id).flatMap((edge) => {
        if (edge.kind !== 'references') return [];
        const target = entityById.get(edge.targetRef);
        return isEvidenceEntity(target) &&
          target.contextRef === context.id &&
          (target.kind === 'rfp' || target.kind === 'proposal')
          ? [target.kind]
          : [];
      });
      return evidenceStageOf(entity, context, {
        contextMembers: inContext.get(context.id),
        referencedStages,
      });
    },
    rootContractOf,
    rulesInContext: (contextId) => rulesByContext.get(contextId) ?? [],
    rulesReferencing: (entityId) => referencing.get(entityId) ?? [],
    rulesAffecting: (entityId) => rulesByEntity.get(entityId) ?? [],
    classifyRelationshipSemantic,
    derivationRule: (entityId, attributeName) => {
      const ruleRef = findAttribute(
        entityById.get(entityId),
        attributeName,
      )?.derivedByRuleRef;

      return ruleRef === undefined ? undefined : ruleById.get(ruleRef);
    },
    fulfillmentPairs: ensurePairs,
    fulfillmentConfirmations: () =>
      (confirmations ??= document.entities
        .filter(isFulfillmentConfirmation)
        .map(classifyConfirmation)),
    fulfillmentPair,
    negotiationRounds,
    negotiationPredecessors,
    negotiationResponses,
    channelSubjectInputs: (id) => {
      const entry = resolve(id);
      return isChannelEvidence(entry)
        ? channelSubjectInputs(entry, adjacency.outgoing(id), entityById)
        : [];
    },
    channelEntryHost: (id) => {
      const entry = resolve(id);
      return isChannelEvidence(entry)
        ? channelEntryHost(entry, adjacency.outgoing(id), entityById)
        : undefined;
    },
    preContractPairs: () =>
      (channelPairs ??= document.entities.flatMap((rfp) => {
        if (!isChannelEvidence(rfp) || rfp.kind !== 'rfp') return [];
        const proposals = negotiationResponses(rfp.id);
        return proposals.length > 0 ? [{ rfp, proposals }] : [];
      })),
    subjectMattersOf: (evidenceId) => {
      const evidence = entityById.get(evidenceId);
      if (!isEvidenceEntity(evidence)) return [];
      const subjects = new Set<ParticipantEntityAST>();
      for (const edge of outgoing.get(evidenceId) ?? []) {
        if (edge.kind !== 'references') continue;
        const target = entityById.get(edge.targetRef);
        if (
          isParticipantEntity(target) &&
          target.kind === 'thing' &&
          isPrimaryReference(edge)
        ) {
          subjects.add(target);
        }
      }
      return [...subjects];
    },
    partiesOfRole: (roleId) =>
      roleEndpoints(adjacency.incoming(roleId), 'sourceRef').filter(
        (entity): entity is ParticipantEntityAST =>
          isParticipantEntity(entity) && entity.kind === 'party',
      ),
    confirmationProvidersOf: (socketRoleId) =>
      roleEndpoints(adjacency.incoming(socketRoleId), 'sourceRef').filter(
        isFulfillmentConfirmation,
      ),
    playedEvidenceRolesOf: (evidenceId) =>
      roleEndpoints(adjacency.outgoing(evidenceId), 'targetRef').filter(
        (entity): entity is RoleEntityAST =>
          isRoleEntity(entity) && entity.kind === 'evidence',
      ),
    socketRolesInContext: (contextId) =>
      (inContext.get(contextId) ?? []).filter(
        (entity): entity is RoleEntityAST =>
          isRoleEntity(entity) && entity.kind === 'evidence',
      ),
    breachOutcomesOf,
    breachChainsOf: (requestId) => {
      if (!isFulfillmentRequest(entityById.get(requestId))) return [];
      const seen = new Set([requestId]);
      const nodes: BreachChainNode[] = [];
      for (const id of seen) {
        const branches = breachOutcomesOf(id);
        nodes.push({ requestId: id, branches });
        for (const branch of branches) {
          if (branch.kind === 'compensation_pair')
            seen.add(branch.compensation.request.id);
        }
      }
      return nodes;
    },
  };
}
