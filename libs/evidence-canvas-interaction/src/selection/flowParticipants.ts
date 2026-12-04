import type {
  DomainGraph,
  ResolvedStoryFixture,
  ResolvedStoryStep,
} from '@evidence-poc/evidence-model-core';
import {
  isContractContext,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import { canvasRelationships } from '../adapter/domainToLayoutTree.js';
import type { CollapsedContextProjection } from '../engine/collapseContextProjection.js';
import type { DomainGraphLayout } from '../layout/types.js';

export interface FlowStepParticipant {
  readonly sequence: number;
  readonly actorId: string;
  readonly actorLabel: string;
  readonly actorNodeId?: string;
  readonly collapsedActorContextId?: string;
  readonly actorParties: readonly string[];
  readonly recipientParties: readonly string[];
  readonly playedRoleNodeIds: readonly string[];
  readonly playedRoleLabels: readonly string[];
  readonly partyNodeIds: readonly string[];
  readonly recipientId?: string;
  readonly recipientLabel?: string;
  readonly recipientNodeId?: string;
  readonly linkEdgeIds: readonly string[];
  readonly partyLinkEdgeIds: readonly string[];
  readonly roleifyEdgeIds: readonly string[];
}

/** Resolve original endpoints before translating them to visible cards and aggregate edges. */
export function collectFlowParticipants(
  graph: DomainGraph,
  layout: DomainGraphLayout,
  steps: readonly ResolvedStoryStep[],
  fixtures: readonly ResolvedStoryFixture[],
  projection?: CollapsedContextProjection,
) {
  const visibleEdges = new Map(layout.edgeById);
  for (const [id, origins] of projection?.edgeOrigins ?? []) {
    const edge = layout.edgeById.get(id);
    if (edge)
      for (const ref of origins.relationshipIds) visibleEdges.set(ref, edge);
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
  const contractOf = (entity?: EntityAST) =>
    entity &&
    'contextRef' in entity &&
    entity.contextRef &&
    isContractContext(graph.getEntity(entity.contextRef))
      ? entity.contextRef
      : undefined;
  const visibleNode = (id: string, consumer?: string) => {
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
    const entity = graph.getEntity(ref);
    if (entity?.category === 'evidence' && entity.anchorRef)
      contextRefs.add(entity.anchorRef);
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
      if (rel.kind !== 'references') continue;
      const other = rel.sourceRef === ref ? rel.targetRef : rel.sourceRef;
      const edge = visibleEdges.get(rel.id);
      if (edge && (contextRefs.has(other) || visits.has(other)))
        contextLinkEdgeIds.add(edge.relationshipId);
    }
  }
  const byRef = new Map(steps.map((step) => [step.ref, step]));
  const ancestorsOf = (step: ResolvedStoryStep) => {
    const ancestors = new Set<string>();
    const pending = [...step.basedOn];
    while (pending.length) {
      const ref = pending.pop()!;
      const parent = byRef.get(ref);
      if (!parent || ancestors.has(ref)) continue;
      ancestors.add(ref);
      pending.push(...parent.basedOn);
    }
    return ancestors;
  };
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
          const prior = earlier
            .filter((candidate) => candidate.sequence < current.sequence)
            .reverse();
          const ancestors = ancestorsOf(current);
          const match =
            prior.find((candidate) => ancestors.has(candidate.ref)) ?? prior[0];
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
  const actorNodeIds = new Set<string>();
  const stepParticipants = new Map<number, FlowStepParticipant>();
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
    const playedRoles = graph.playedEvidenceRolesOf(step.workObjectRef);
    const bridge = bridges.get(step.sequence);
    const socketIds = new Set([
      ...(bridge?.socketIds ?? []),
      ...playedRoles.map((role) => role.id),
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
      actorLabel: graph.getEntity(step.actorRef)?.label ?? step.actorRef,
      actorNodeId,
      collapsedActorContextId: projection?.hiddenOwners.get(step.actorRef),
      recipientId,
      recipientLabel:
        recipientId && (graph.getEntity(recipientId)?.label ?? recipientId),
      recipientNodeId,
      actorParties: actorParties.map((party) => party.label),
      recipientParties: recipientParties.map((party) => party.label),
      playedRoleNodeIds,
      playedRoleLabels: playedRoles.map((role) => role.label),
      partyNodeIds,
      linkEdgeIds: [...linkEdgeIds],
      partyLinkEdgeIds: [...partyLinkEdgeIds],
      roleifyEdgeIds: [...(bridge?.edgeIds ?? [])],
    });
  }
  return { actorNodeIds, stepParticipants, contextNodeIds, contextLinkEdgeIds };
}
