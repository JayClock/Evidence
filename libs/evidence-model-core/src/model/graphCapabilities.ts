import {
  ownerContextOf,
  isContextEntity,
  isContractContext,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isPartyRole,
  type EvidenceEntityAST,
  type RelationshipAST,
} from '@evidence/schema';
import type { DomainGraph } from './graph.js';

export function responsibleRoleOptions(
  graph: DomainGraph,
  evidence: EvidenceEntityAST,
) {
  if (!evidence.contextRef || evidence.kind === 'contract') return [];
  const context = graph.getEntity(evidence.contextRef);
  if (!isContextEntity(context) || context.kind === 'domain') return [];
  const bound = isContractContext(context)
    ? graph.rootContractOf(context.id)?.roleRefs
    : undefined;
  return graph
    .entitiesInContext(context.id)
    .filter(isPartyRole)
    .filter((role) => bound?.length !== 2 || bound.includes(role.id));
}

export function relationshipCapabilities(
  graph: DomainGraph,
  edge: RelationshipAST,
) {
  const source = graph.getEntity(edge.sourceRef);
  const target = graph.getEntity(edge.targetRef);
  const from = ownerContextOf(source);
  const to = ownerContextOf(target);
  const isCrossContext = !!from && !!to && from !== to;
  const canRoleify =
    isCrossContext &&
    edge.kind === 'references' &&
    (edge.flowKind ?? 'primary') === 'primary' &&
    isFulfillmentConfirmation(source) &&
    isFulfillmentConfirmation(target) &&
    isContractContext(graph.getEntity(from)) &&
    isContractContext(graph.getEntity(to));
  const canSetCardinality =
    edge.kind === 'signs' ||
    (edge.kind === 'references' &&
      (target?.category !== 'role' || target.kind === 'evidence'));
  return { isCrossContext, canRoleify, canSetCardinality };
}

/** Consumers of a role's outputs, including attributes whose names differ from the output. */
export function capabilityBindingsOf(graph: DomainGraph, roleRef: string) {
  const bindings = [];
  for (const evidence of graph.entities().filter(isEvidenceEntity)) {
    for (const { name, source } of evidence.attributes ?? []) {
      if (source?.kind === 'capability-output' && source.roleRef === roleRef)
        bindings.push({
          evidenceRef: evidence.id,
          evidenceLabel: evidence.label,
          attribute: name,
          operation: source.operation,
          output: source.output,
        });
    }
  }
  return bindings;
}
