import {
  ownerContextOf,
  isCapabilityRole,
  isContextEntity,
  isContractContext,
  isContractEntity,
  isPreContractContext,
  isChannelEvidence,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  type EntityAST,
  type RelationshipAST,
} from '@evidence/schema';
import {
  type DomainGraph,
  capabilityBindingsOf,
  relationshipCapabilities,
} from '@evidence/model-core';

import type { ModelSelection } from '../session/types.js';
import type { OperatorCommand } from '../operators/registry.js';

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

export type SelectionOperator = OperatorCommand<
  'upsert_relationships' | 'upsert_entities' | 'roleify_and_invert_dependency'
>;

/** Operations whose endpoints are fully identified by this ordered selection. */
export function selectionOperators(
  graph: DomainGraph,
  entities: readonly EntityAST[],
): SelectionOperator[] {
  if (entities.length !== 2) return [];
  const [first, second] = entities;
  const proposal = entities.find(
    (entity) => isChannelEvidence(entity) && entity.kind === 'proposal',
  );
  const contract = entities.find(isContractEntity);
  if (
    proposal?.category === 'evidence' &&
    contract &&
    proposal.contextRef &&
    contract.contextRef &&
    isPreContractContext(graph.getEntity(proposal.contextRef)) &&
    isContractContext(graph.getEntity(contract.contextRef)) &&
    !graph.negotiationResponses(proposal.id).length &&
    !graph
      .outgoing(proposal.id)
      .some((edge) => edge.kind === 'signs' && edge.targetRef === contract.id)
  )
    return [
      {
        operator: 'upsert_relationships',
        input: {
          relationships: [
            {
              kind: 'signs',
              sourceRef: proposal.id,
              targetRef: contract.id,
              label: '签约创建',
            },
          ],
        },
      },
    ];
  if (
    isChannelEvidence(first) &&
    isChannelEvidence(second) &&
    first.kind !== second.kind &&
    first.contextRef === second.contextRef &&
    !graph.outgoing(second.id).some(({ kind }) => kind === 'signs') &&
    (!first.contextRef ||
      graph.getEntity(first.contextRef)?.kind === 'pre_contract')
  )
    return [
      {
        operator: 'upsert_relationships',
        input: {
          relationships: [
            {
              kind: 'references',
              sourceRef: first.id,
              targetRef: second.id,
              label: '回应前序协商',
            },
          ],
        },
      },
    ];
  const evidence = entities.find(isEvidenceEntity);
  if (!evidence) return [];
  const other = first === evidence ? second : first;
  if (other.category === 'participant' && other.kind === 'thing')
    return [
      {
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: evidence.id,
              references: [{ targetRef: other.id, label: '标的物' }],
            },
          ],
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
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: evidence.id,
              references: [{ targetRef: other.id, label: '边界角色' }],
            },
          ],
        },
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
      operator: 'upsert_relationships',
      input: {
        relationships: [
          {
            kind: 'references',
            sourceRef: first.id,
            targetRef: second.id,
            label: '跨合同凭证引用',
          },
        ],
      },
    });
  return candidates;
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
