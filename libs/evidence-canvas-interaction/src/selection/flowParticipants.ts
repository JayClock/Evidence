import {
  collectStepSupportingContext,
  type DomainGraph,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
  type StepSupportingContext,
} from '@evidence/model-core';
import {
  isContextEntity,
  ownerContextOf,
  isContractContext,
  isPreContractContext,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '@evidence/schema';
import { canvasRelationships } from '../adapter/domainToLayoutTree.js';
import type { CollapsedContextProjection } from '../engine/collapseContextProjection.js';
import type { DomainGraphLayout } from '../layout/types.js';

export interface FlowStepParticipant {
  readonly sequence: number;
  readonly actorId: string;
  readonly actorNodeId?: string;
  readonly playedRoleNodeIds: readonly string[];
  readonly partyNodeIds: readonly string[];
  readonly recipientId?: string;
  readonly recipientNodeId?: string;
  readonly linkEdgeIds: readonly string[];
  readonly partyLinkEdgeIds: readonly string[];
  readonly roleifyEdgeIds: readonly string[];
  readonly supportingNodeIds: readonly string[];
  readonly supportingEdgeIds: readonly string[];
  readonly supportingRoleifyEdgeIds: readonly string[];
}

function precedingVisits(steps: readonly ResolvedStoryStep[]) {
  const byRef = new Map(steps.map((step) => [step.ref, step]));
  const parentsOf = (step: ResolvedStoryStep) =>
    step.basedOn.flatMap((ref) => byRef.get(ref) ?? []);
  const ordered =
    byRef.size === steps.length &&
    steps.every(
      (step, index) =>
        (index === 0 || steps[index - 1]!.sequence < step.sequence) &&
        parentsOf(step).every((parent) => parent.sequence < step.sequence),
    );
  const byObject = new Map<
    string,
    Map<ResolvedStoryStep, ResolvedStoryStep | undefined>
  >();
  function causalPredecessor(current: ResolvedStoryStep, object: string) {
    let cache = byObject.get(object);
    if (!cache) byObject.set(object, (cache = new Map()));
    const parents = parentsOf(current);
    const pending = parents.map((step) => ({ step, expanded: false }));
    const latest = (candidates: readonly ResolvedStoryStep[]) => {
      let best: ResolvedStoryStep | undefined;
      for (const step of candidates) {
        const match = cache.get(step);
        if (match && (!best || best.sequence < match.sequence)) best = match;
      }
      return best;
    };
    while (pending.length) {
      const { step, expanded } = pending.pop()!;
      if (cache.has(step)) continue;
      // Known parents have smaller sequences, so a matching step wins over its parents.
      if (step.workObjectRef === object) cache.set(step, step);
      else if (expanded) cache.set(step, latest(parentsOf(step)));
      else {
        pending.push({ step, expanded: true });
        for (const parent of parentsOf(step))
          pending.push({ step: parent, expanded: false });
      }
    }
    return latest(parents);
  }
  return (
    earlier: readonly ResolvedStoryStep[],
    current: ResolvedStoryStep,
  ) => {
    if (ordered) {
      const causal = causalPredecessor(current, earlier[0]!.workObjectRef);
      if (causal) return causal;
      let low = 0;
      let high = earlier.length;
      while (low < high) {
        const mid = low + Math.floor((high - low) / 2);
        if (earlier[mid]!.sequence < current.sequence) low = mid + 1;
        else high = mid;
      }
      return earlier[low - 1];
    }
    const ancestors = new Set<string>();
    const pending = parentsOf(current);
    while (pending.length) {
      const parent = pending.pop()!;
      if (ancestors.has(parent.ref)) continue;
      ancestors.add(parent.ref);
      for (const upstream of parentsOf(parent)) pending.push(upstream);
    }
    const precedes = (candidate: ResolvedStoryStep) =>
      candidate.sequence < current.sequence;
    return (
      earlier.findLast(
        (candidate) => precedes(candidate) && ancestors.has(candidate.ref),
      ) ?? earlier.findLast(precedes)
    );
  };
}

/** Resolve original endpoints before translating them to visible cards and aggregate edges. */
export function collectFlowParticipants(
  graph: DomainGraph,
  layout: DomainGraphLayout,
  steps: readonly ResolvedStoryStep[],
  fixtures: readonly ResolvedStoryFixture[],
  projection?: CollapsedContextProjection,
  primaryContextRef?: string,
) {
  const inView = (id: string) => {
    if (!primaryContextRef) return true;
    const entity = graph.getEntity(id);
    const owner = graph.getEntity(ownerContextOf(entity) ?? '');
    return (
      (!isContractContext(owner) && !isPreContractContext(owner)) ||
      owner.id === primaryContextRef
    );
  };
  const visibleEdges = new Map(
    [...layout.edgeById].filter(
      ([, edge]) => inView(edge.sourceRef) && inView(edge.targetRef),
    ),
  );
  for (const [id, origins] of projection?.edgeOrigins ?? []) {
    const edge = visibleEdges.get(id);
    if (edge)
      for (const ref of origins.relationshipIds) {
        const relation = graph.getRelationship(ref);
        if (
          relation &&
          inView(relation.sourceRef) &&
          inView(relation.targetRef)
        )
          visibleEdges.set(ref, edge);
      }
  }
  const incident = new Map<string, ReturnType<typeof canvasRelationships>>();
  for (const rel of canvasRelationships(graph)) {
    for (const id of [rel.sourceRef, rel.targetRef]) {
      const list = incident.get(id) ?? [];
      list.push(rel);
      incident.set(id, list);
    }
  }
  const placeholders = new Map<string, string[]>();
  for (const [node, contexts] of projection?.placeholders ?? []) {
    for (const { contextId } of contexts) {
      const list = placeholders.get(contextId) ?? [];
      if (layout.nodeById.has(node)) list.push(node);
      placeholders.set(contextId, list);
    }
  }
  const contractOf = (entity?: EntityAST) => {
    const ref = isContextEntity(entity) ? undefined : ownerContextOf(entity);
    return ref && isContractContext(graph.getEntity(ref)) ? ref : undefined;
  };
  const visibleNode = (id: string, consumer?: string) => {
    if (!inView(id)) return undefined;
    if (layout.nodeById.has(id)) return id;
    const owner = projection?.hiddenOwners.get(id);
    const cards = owner && placeholders.get(owner);
    return cards
      ? (cards.find(
          (card) => contractOf(layout.nodeById.get(card)?.entity) === consumer,
        ) ?? cards[0])
      : undefined;
  };
  const visits = new Map<string, ResolvedStoryStep[]>();
  for (const step of steps) {
    const list = visits.get(step.workObjectRef) ?? [];
    list.push(step);
    visits.set(step.workObjectRef, list);
  }
  const contextRefs = new Set(
    fixtures.map(({ workObjectRef }) => workObjectRef),
  );
  for (const ref of visits.keys()) {
    for (const rel of graph.outgoing(ref))
      if (
        rel.kind === 'references' &&
        graph.getEntity(rel.targetRef)?.category === 'participant'
      )
        contextRefs.add(rel.targetRef);
  }
  const contextNodeIds = new Set<string>();
  const contextLinkEdgeIds = new Set<string>();
  for (const ref of contextRefs) {
    const node = visibleNode(ref);
    if (node) contextNodeIds.add(node);
    for (const rel of incident.get(ref) ?? []) {
      if (rel.kind !== 'references' && rel.kind !== 'signs') continue;
      const other = rel.sourceRef === ref ? rel.targetRef : rel.sourceRef;
      const edge = visibleEdges.get(rel.id);
      if (edge && (contextRefs.has(other) || visits.has(other)))
        contextLinkEdgeIds.add(edge.relationshipId);
    }
  }
  let precedingVisit: ReturnType<typeof precedingVisits> | undefined;
  const bridges = new Map<
    number,
    { socketIds: Set<string>; edgeIds: Set<string> }
  >();
  for (const [source, providers] of visits) {
    const entity = graph.getEntity(source);
    for (const rel of graph.outgoing(source)) {
      const socket = graph.getEntity(rel.targetRef);
      if (
        rel.kind !== 'plays_role' ||
        socket?.category !== 'role' ||
        socket.kind !== 'evidence' ||
        contractOf(socket) === contractOf(entity)
      )
        continue;
      for (const use of graph.incoming(socket.id)) {
        if (use.kind !== 'references') continue;
        const consumers = visits.get(use.sourceRef);
        if (!consumers) continue;
        // A request precedes the confirmation that closes it. For a prerequisite,
        // the concrete document precedes the step that refers to its role.
        const closesRequest =
          isFulfillmentConfirmation(entity) &&
          isFulfillmentRequest(graph.getEntity(use.sourceRef));
        const [earlier, later] = closesRequest
          ? [consumers, providers]
          : [providers, consumers];
        for (const current of later) {
          const match = (precedingVisit ??= precedingVisits(steps))(
            earlier,
            current,
          );
          if (!match) continue;
          for (const step of [match, current]) {
            const bridge = bridges.get(step.sequence) ?? {
              socketIds: new Set<string>(),
              edgeIds: new Set<string>(),
            };
            bridge.socketIds.add(socket.id);
            for (const id of closesRequest ? [rel.id, use.id] : [rel.id]) {
              const edge = visibleEdges.get(id);
              if (edge) bridge.edgeIds.add(edge.relationshipId);
            }
            bridges.set(step.sequence, bridge);
          }
        }
      }
    }
  }
  const supportParticipants = (
    support: StepSupportingContext,
    workObjectRef: string,
    context?: string,
  ) => {
    const nodes = new Set<string>();
    const edges = new Set<string>();
    const roleifyEdges = new Set<string>();
    const addEdges = (ids: readonly string[], into = edges) => {
      for (const id of ids) {
        const edge = visibleEdges.get(id);
        if (edge) into.add(edge.relationshipId);
      }
    };
    const add = (
      { entity, edgeIds }: { entity: EntityAST; edgeIds: readonly string[] },
      into = edges,
    ) => {
      const node = visibleNode(entity.id, context);
      if (node) nodes.add(node);
      addEdges(edgeIds, into);
    };
    for (const evidence of support.supportingEvidences) {
      add(evidence);
      for (const source of evidence.sources) add(source);
    }
    for (const socket of support.referencedEvidenceRoles) {
      add(socket);
      // Concrete story receipts are matched to their occurrence by the numbered route and bridges.
      for (const provider of socket.providers)
        if (provider.entity.category === 'role') add(provider, roleifyEdges);
    }
    for (const link of support.thirdPartyCollaborations) add(link);
    for (const link of support.domainRoleDependencies) add(link);
    const played = new Set(support.playedEvidenceRoles.map(({ id }) => id));
    addEdges(
      graph
        .outgoing(workObjectRef)
        .flatMap(({ kind, targetRef, id }) =>
          kind === 'plays_role' && played.has(targetRef) ? [id] : [],
        ),
      roleifyEdges,
    );
    return {
      supportingNodeIds: [...nodes],
      supportingEdgeIds: [...edges],
      supportingRoleifyEdgeIds: [...roleifyEdges],
    };
  };
  const actorNodeIds = new Set<string>();
  const stepParticipants = new Map<number, FlowStepParticipant>();
  const supportByObject = new Map<
    string,
    ReturnType<typeof collectStepSupportingContext>
  >();
  for (const step of steps) {
    const object = graph.getEntity(step.workObjectRef);
    const context = contractOf(object);
    const contract = context && graph.rootContractOf(context)?.id;
    const actorNodeId = visibleNode(step.actorRef, context);
    const recipientId = step.targetActorRef;
    const recipientNodeId = recipientId && visibleNode(recipientId, context);
    const actorParties = graph.partiesOfRole(step.actorRef);
    const recipientParties = recipientId
      ? graph.partiesOfRole(recipientId)
      : [];
    const parties = [...new Set([...actorParties, ...recipientParties])];
    const partyNodeIds = [
      ...new Set(
        parties.flatMap((party) => visibleNode(party.id, context) ?? []),
      ),
    ];
    let support = supportByObject.get(step.workObjectRef);
    if (!support)
      supportByObject.set(
        step.workObjectRef,
        (support = collectStepSupportingContext(graph, step.workObjectRef)),
      );
    const bridge = bridges.get(step.sequence);
    const socketIds = new Set([
      ...(bridge?.socketIds ?? []),
      ...support.playedEvidenceRoles.map((role) => role.id),
    ]);
    const playedRoleNodeIds = [
      ...new Set(
        [...socketIds].flatMap((id) => visibleNode(id, context) ?? []),
      ),
    ];
    const linkEdgeIds = new Set<string>();
    const partyLinkEdgeIds = new Set<string>();
    const partyIds = new Set(parties.map((party) => party.id));
    for (const id of [step.actorRef, recipientId, ...partyIds]) {
      if (!id) continue;
      for (const rel of incident.get(id) ?? []) {
        const peer = rel.sourceRef === id ? rel.targetRef : rel.sourceRef;
        const edge = visibleEdges.get(rel.id);
        if (!edge) continue;
        if (
          peer === step.workObjectRef ||
          peer === contract ||
          ((id === step.actorRef || id === recipientId) &&
            partyIds.has(peer) &&
            rel.kind === 'plays_role')
        ) {
          linkEdgeIds.add(edge.relationshipId);
          if (partyIds.has(id) || partyIds.has(peer))
            partyLinkEdgeIds.add(edge.relationshipId);
        }
      }
    }
    for (const id of [actorNodeId, recipientNodeId, ...partyNodeIds])
      if (id) actorNodeIds.add(id);
    stepParticipants.set(step.sequence, {
      sequence: step.sequence,
      actorId: step.actorRef,
      actorNodeId,
      recipientId,
      recipientNodeId,
      playedRoleNodeIds,
      partyNodeIds,
      linkEdgeIds: [...linkEdgeIds],
      partyLinkEdgeIds: [...partyLinkEdgeIds],
      roleifyEdgeIds: [...(bridge?.edgeIds ?? [])],
      ...supportParticipants(support, step.workObjectRef, context),
    });
  }
  return { actorNodeIds, stepParticipants, contextNodeIds, contextLinkEdgeIds };
}
