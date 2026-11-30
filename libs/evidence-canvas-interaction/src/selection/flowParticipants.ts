import type {
  DomainGraph,
  ResolvedStoryStep,
} from '@evidence-poc/evidence-model-core';
import {
  isContractContext,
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
  readonly partyId?: string;
  readonly partyLabel?: string;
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
    entity && 'contextRef' in entity && entity.contextRef
      ? graph.contextPath(entity.contextRef).filter(isContractContext).at(-1)
          ?.id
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
  const objects = new Set(steps.map((step) => step.workObjectRef));
  const bridges = new Map<string, Set<string>>();
  for (const source of objects) {
    for (const rel of graph.outgoing(source)) {
      const socket = graph.getEntity(rel.targetRef);
      const edge = visibleEdges.get(rel.id);
      if (
        !edge ||
        rel.kind !== 'plays_role' ||
        socket?.category !== 'role' ||
        socket.kind !== 'evidence' ||
        contractOf(socket) === contractOf(graph.getEntity(source))
      )
        continue;
      for (const use of graph.incoming(socket.id)) {
        if (use.kind !== 'references' || !objects.has(use.sourceRef)) continue;
        for (const id of [source, use.sourceRef]) {
          const ids = bridges.get(id) ?? new Set();
          ids.add(edge.relationshipId);
          bridges.set(id, ids);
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
    const parties = graph.incoming(step.actorRef).flatMap((rel) => {
      const party = graph.getEntity(rel.sourceRef);
      return rel.kind === 'plays_role' &&
        party?.category === 'participant' &&
        party.kind === 'party'
        ? [party]
        : [];
    });
    const partyNodeIds = parties.flatMap(
      (party) => visibleNode(party.id, context) ?? [],
    );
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
          (id === step.actorRef &&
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
      partyId: parties[0]?.id,
      partyLabel: parties.length
        ? parties.map((party) => party.label).join('、')
        : undefined,
      partyNodeIds,
      linkEdgeIds: [...linkEdgeIds],
      partyLinkEdgeIds: [...partyLinkEdgeIds],
      roleifyEdgeIds: [...(bridges.get(step.workObjectRef) ?? [])],
    });
  }
  return { actorNodeIds, stepParticipants };
}
