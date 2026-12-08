import {
  ownerContextOf,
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

export function matchesCanvasFocus(
  focus:
    | { kind: 'canvas' }
    | { kind: 'relationship'; edgeId: string }
    | { kind: 'entities'; nodeIds: readonly string[] }
    | { kind: 'what_if'; entityId: string },
  selection: ModelSelection,
): boolean {
  switch (focus.kind) {
    case 'canvas':
      return selection.kind === 'none';
    case 'relationship':
      return (
        selection.kind === 'relationship' && selection.edgeId === focus.edgeId
      );
    case 'entities':
      return (
        selection.kind === 'entities' &&
        selection.nodeIds.length === focus.nodeIds.length &&
        focus.nodeIds.every((id, index) => id === selection.nodeIds[index])
      );
    case 'what_if':
      return (
        selection.kind === 'entities' &&
        selection.nodeIds.includes(focus.entityId)
      );
  }
}

const describeEntity = (entity: EntityAST) => ({
  id: entity.id,
  label: entity.label,
  category: entity.category,
  kind: entity.kind,
  contextRef: isContextEntity(entity) ? undefined : ownerContextOf(entity),
});

function describeEntities(graph: DomainGraph, entities: EntityAST[]) {
  const ids = new Set(entities.map((entity) => entity.id));
  const contextRefs = [...new Set(entities.map(ownerContextOf))];
  const contracts = contextRefs.filter(
    (ref) => ref && isContractContext(graph.getEntity(ref)),
  );
  return {
    entities: entities.map(describeEntity),
    contextRefs,
    crossContract: contracts.length > 1,
    relationships: entities.flatMap((entity) =>
      graph.outgoing(entity.id).filter((edge) => ids.has(edge.targetRef)),
    ),
    operators: selectionOperators(graph, entities),
  };
}

function describeEdge(graph: DomainGraph, relationship: RelationshipAST) {
  const source = graph.getEntity(relationship.sourceRef);
  const target = graph.getEntity(relationship.targetRef);
  return {
    relationship,
    source: source && describeEntity(source),
    target: target && describeEntity(target),
    ...relationshipCapabilities(graph, relationship),
    sourceCardinality: relationship.sourceCardinality ?? null,
    targetCardinality: relationship.targetCardinality ?? null,
  };
}

/** Describe the ordered selection against a single graph snapshot. */
export function describeSelectionContext(
  graph: DomainGraph,
  selection: ModelSelection,
) {
  if (selection.kind === 'none') return { kind: 'none' } as const;
  if (selection.kind === 'relationship') {
    const relationship = graph.getRelationship(selection.edgeId);
    return relationship
      ? ({
          kind: 'relationship',
          ...describeEdge(graph, relationship),
        } as const)
      : ({ kind: 'relationship', missingRef: selection.edgeId } as const);
  }
  const entities = [];
  const missingRefs = [];
  for (const id of new Set(selection.nodeIds)) {
    const entity = graph.getEntity(id);
    if (entity) entities.push(entity);
    else missingRefs.push(id);
  }
  if (entities.length <= 1) {
    const [entity] = entities;
    const details =
      entity &&
      selectedEntityDetails(graph, {
        ...selection,
        primaryId: entity.id,
      });
    return {
      kind: 'entity',
      entities: entities.map(describeEntity),
      details,
      missingRefs,
    } as const;
  }
  return {
    kind: 'entities',
    ...describeEntities(graph, entities),
    missingRefs,
  } as const;
}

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

  const contextRef = isContextEntity(entity)
    ? undefined
    : ownerContextOf(entity);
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
