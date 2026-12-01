import {
  isContractContext,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  type EntityAST,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from './graph.js';

export const contextIdOf = (entity: EntityAST) =>
  entity.category === 'context' ? entity.id : entity.contextRef;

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

export type SelectionOperator =
  | { name: 'link_proposal_to_rfp'; proposalRef: string; rfpRef: string }
  | {
      name: 'identify_subject_matter';
      evidenceRefs: string[];
      subjectMatter: { mode: 'reuse'; ref: string };
    }
  | { name: 'bind_boundary_role'; evidenceRef: string; boundaryRoleRef: string }
  | {
      name: 'link_cross_context_evidence';
      sourceRef: string;
      targetRef: string;
    }
  | {
      name: 'roleify_and_invert_dependency';
      targetConfirmationRef: string;
      providerConfirmationRef: string;
    };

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
        name: 'link_proposal_to_rfp',
        proposalRef: proposal.id,
        rfpRef: rfp.id,
      },
    ];
  const evidence = entities.find(isEvidenceEntity);
  if (!evidence) return [];
  const other = first === evidence ? second : first;
  if (other.category === 'participant' && other.kind === 'thing')
    return [
      {
        name: 'identify_subject_matter',
        evidenceRefs: [evidence.id],
        subjectMatter: { mode: 'reuse', ref: other.id },
      },
    ];
  if (
    other.category === 'role' &&
    ['context', 'domain', 'third_party'].includes(other.kind) &&
    evidence.contextRef === other.contextRef
  )
    return [
      {
        name: 'bind_boundary_role',
        evidenceRef: evidence.id,
        boundaryRoleRef: other.id,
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
      name: 'roleify_and_invert_dependency',
      targetConfirmationRef: existing?.sourceRef ?? first.id,
      providerConfirmationRef: existing?.targetRef ?? second.id,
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
      name: 'link_cross_context_evidence',
      sourceRef: first.id,
      targetRef: second.id,
    });
  return candidates;
}
