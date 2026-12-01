import type {
  DomainGraph,
  FulfillmentPair,
} from '@evidence-poc/evidence-model-core';
import {
  isEvidenceEntity,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';

/** A local receipt or proof cites its request or an earlier confirmation. */
export function isFulfillmentResultReference(
  graph: DomainGraph,
  edge: RelationshipAST,
) {
  if (edge.kind !== 'references' || edge.terminalRemedyKind) return false;
  const result = graph.getEntity(edge.sourceRef);
  const basis = graph.getEntity(edge.targetRef);
  if (
    !isEvidenceEntity(result) ||
    !isEvidenceEntity(basis) ||
    result.contextRef !== basis.contextRef ||
    (result.kind !== 'fulfillment_confirmation' &&
      result.kind !== 'other_evidence')
  )
    return false;
  return (
    basis.kind === 'fulfillment_request' ||
    (basis.kind === 'fulfillment_confirmation' &&
      (result.kind === 'other_evidence' ||
        (edge.flowKind ?? 'primary') === 'primary'))
  );
}

export function isConfirmationRoleReference(
  graph: DomainGraph,
  edge: RelationshipAST,
) {
  if (edge.kind !== 'references' || (edge.flowKind ?? 'primary') !== 'primary')
    return false;
  const request = graph.getEntity(edge.sourceRef);
  const role = graph.getEntity(edge.targetRef);
  return (
    request?.kind === 'fulfillment_request' &&
    role?.category === 'role' &&
    role.kind === 'evidence' &&
    role.contextRef === request.contextRef
  );
}

export function localFulfillmentResultIds(
  graph: DomainGraph,
  pair: FulfillmentPair,
) {
  const members = new Set([pair.request.id]);
  for (const result of [...pair.confirmations, ...pair.proofs])
    if (result.contextRef === pair.request.contextRef) members.add(result.id);

  // Domain pairs follow the primary flow. The canvas also places explicit
  // compensation and escalation receipts with their own follow-up evidence.
  for (const id of members)
    for (const edge of graph.incoming(id))
      if (
        !members.has(edge.sourceRef) &&
        isFulfillmentResultReference(graph, edge)
      )
        members.add(edge.sourceRef);
  members.delete(pair.request.id);
  return members;
}
