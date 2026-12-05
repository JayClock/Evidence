import {
  isCapabilityRole,
  isContextEntity,
  isContractContext,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isPartyRole,
  type EntityAST,
  type EvidenceEntityAST,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from './graph.js';
import type { ModelSelection } from '../session/types.js';
import type { DualOperatorCommand } from '../operators/registry.js';

export const contextIdOf = (entity: EntityAST) =>
  entity.category === 'context' ? entity.id : entity.contextRef;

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
  const from = source && contextIdOf(source);
  const to = target && contextIdOf(target);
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
    edge.kind === 'references' &&
    (target?.category !== 'role' || target.kind === 'evidence');
  return { isCrossContext, canRoleify, canSetCardinality };
}

export type SelectionOperator = DualOperatorCommand<
  | 'link_proposal_to_rfp'
  | 'identify_subject_matter'
  | 'bind_boundary_role'
  | 'link_cross_context_evidence'
  | 'roleify_and_invert_dependency'
>;

/** Operations whose endpoints are fully identified by this ordered selection. */
export function selectionOperators(
  graph: DomainGraph,
  entities: readonly EntityAST[],
): SelectionOperator[] {
  if (entities.length !== 2) return [];
  const [first, second] = entities;
  const proposal = entities.find((entity) => entity.kind === 'proposal');
  const rfp = entities.find((entity) => entity.kind === 'rfp');
  if (
    isEvidenceEntity(proposal) &&
    isEvidenceEntity(rfp) &&
    proposal.contextRef === rfp.contextRef &&
    (!proposal.contextRef ||
      graph.getEntity(proposal.contextRef)?.kind === 'pre_contract')
  )
    return [
      {
        operator: 'link_proposal_to_rfp',
        input: { proposalRef: proposal.id, rfpRef: rfp.id },
      },
    ];
  const evidence = entities.find(isEvidenceEntity);
  if (!evidence) return [];
  const other = first === evidence ? second : first;
  if (other.category === 'participant' && other.kind === 'thing')
    return [
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: [evidence.id],
          subjectMatter: { mode: 'reuse', ref: other.id },
        },
      },
    ];
  if (
    other.category === 'role' &&
    ['context', 'domain', 'third_party'].includes(other.kind) &&
    evidence.contextRef === other.contextRef
  )
    return [
      {
        operator: 'bind_boundary_role',
        input: { evidenceRef: evidence.id, boundaryRoleRef: other.id },
      },
    ];
  if (
    !isFulfillmentConfirmation(first) ||
    !isFulfillmentConfirmation(second) ||
    !first.contextRef ||
    !second.contextRef ||
    first.contextRef === second.contextRef ||
    !isContractContext(graph.getEntity(first.contextRef)) ||
    !isContractContext(graph.getEntity(second.contextRef))
  )
    return [];
  const existing = [first, second]
    .flatMap((entity) => graph.outgoing(entity.id))
    .find(
      (edge) =>
        edge.kind === 'references' &&
        (edge.flowKind ?? 'primary') === 'primary' &&
        (edge.sourceRef === first.id
          ? edge.targetRef === second.id
          : edge.targetRef === first.id),
    );
  const candidates: SelectionOperator[] = [
    {
      operator: 'roleify_and_invert_dependency',
      input: {
        targetConfirmationRef: existing?.sourceRef ?? first.id,
        providerConfirmationRef: existing?.targetRef ?? second.id,
        socket: { mode: 'auto' },
      },
    },
  ];
  if (
    !graph
      .outgoing(first.id)
      .some(
        (edge) => edge.kind === 'references' && edge.targetRef === second.id,
      )
  )
    candidates.push({
      operator: 'link_cross_context_evidence',
      input: { sourceRef: first.id, targetRef: second.id },
    });
  return candidates;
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

/** The current entity, including its surrounding business relationships. */
export const selectedEntityDetails = (
  graph: DomainGraph,
  selection: ModelSelection,
) => {
  if (selection.kind !== 'entities') return null;
  const { primaryId: nodeId, attributeName } = selection;

  const entity = graph.getEntity(nodeId);

  if (entity === undefined) {
    return null;
  }

  const contextRef = 'contextRef' in entity ? entity.contextRef : undefined;
  const pair = graph.fulfillmentPair(entity.id);

  return {
    entity,
    ...(isCapabilityRole(entity) && {
      capabilityBindings: capabilityBindingsOf(graph, entity.id),
    }),
    attributeName,
    context:
      contextRef === undefined ? null : (graph.getEntity(contextRef) ?? null),
    incomingRelations: graph.incoming(nodeId),
    outgoingRelations: graph.outgoing(nodeId),
    derivationRules: graph
      .rulesReferencing(nodeId)
      .filter((rule) => rule.kind === 'derivation'),
    fulfillmentPair:
      pair === undefined
        ? null
        : {
            request: pair.request,
            confirmations: pair.confirmations,
            completionRules: pair.completionRules,
            breachRules: pair.breachRules,
          },
  };
};
