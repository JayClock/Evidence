import {
  RelationshipFlowKindSchema,
  isEvidenceEntity,
  type CardinalityAST,
  type DomainModelDocument,
  type RelationshipAST,
  type RelationshipFlowKind,
} from '@evidence-poc/evidence-schema';
import {
  assertId,
  assertUniqueId,
  fail,
  requireEntity,
  requireContractContext,
} from './guards.js';
import { assertRelationshipValid } from './relationshipGuards.js';

export const createRelationshipMutator = (
  draft: DomainModelDocument,
  relationship: RelationshipAST,
  index = draft.relationships.length,
): RelationshipAST => {
  assertId(relationship.id);
  assertUniqueId(draft, relationship.id);
  assertRelationshipValid(draft, relationship);
  if (
    relationship.kind === 'plays_role' &&
    draft.relationships.some(
      (edge) =>
        edge.kind === 'plays_role' &&
        edge.sourceRef === relationship.sourceRef &&
        edge.targetRef === relationship.targetRef,
    )
  ) {
    fail(
      'relationship.playsRole.duplicate',
      'This player already plays this Role.',
    );
  }
  draft.relationships.splice(Math.max(0, index), 0, relationship);
  return relationship;
};

export const setRelationshipFlowMutator = (
  draft: DomainModelDocument,
  relationshipId: string,
  flowKind: RelationshipFlowKind,
): void => {
  const edge = draft.relationships.find((item) => item.id === relationshipId);
  if (edge === undefined)
    fail('relationship.notFound', `unknown relationship '${relationshipId}'.`);
  if (!RelationshipFlowKindSchema.safeParse(flowKind).success)
    fail('relationship.flowKind', 'Unknown relationship flow kind.');
  const next = { ...edge, flowKind };
  if (flowKind !== 'escalation') delete next.terminalRemedyKind;
  assertRelationshipValid(draft, next);
  if (flowKind === 'primary') delete edge.flowKind;
  else edge.flowKind = flowKind;
  if (flowKind !== 'escalation') delete edge.terminalRemedyKind;
};

export const deleteRelationshipMutator = (
  draft: DomainModelDocument,
  relationshipId: string,
): boolean => {
  const index = draft.relationships.findIndex(
    (relationship) => relationship.id === relationshipId,
  );
  if (index === -1)
    fail('relationship.notFound', `unknown relationship '${relationshipId}'.`);
  draft.relationships.splice(index, 1);
  return true;
};

export interface UpdateRelationshipCardinalityInput {
  relationshipId: string;
  end: 'source' | 'target';
  cardinality?: CardinalityAST;
}

export function updateRelationshipCardinalityMutator(
  draft: DomainModelDocument,
  { relationshipId, end, cardinality }: UpdateRelationshipCardinalityInput,
) {
  const edge = draft.relationships.find((item) => item.id === relationshipId);
  if (!edge) fail('relationship.notFound', `找不到关系 ${relationshipId}。`);
  if (edge.kind !== 'references')
    fail('relationship.cardinality', '只有引用关系可以设置基数。');
  const field = end === 'source' ? 'sourceCardinality' : 'targetCardinality';
  assertRelationshipValid(draft, { ...edge, [field]: cardinality });
  if (cardinality === undefined) delete edge[field];
  else edge[field] = cardinality;
  return { createdIds: [] };
}

export function renameRelationshipMutator(
  draft: DomainModelDocument,
  relationshipId: string,
  label: string,
) {
  const edge = draft.relationships.find((item) => item.id === relationshipId);
  if (!edge) fail('relationship.notFound', `找不到关系 ${relationshipId}。`);
  if (!label.trim()) fail('relationship.shape', '请填写关系名称。');
  edge.label = label.trim();
}

export function linkCrossContextEvidenceMutator(
  draft: DomainModelDocument,
  input: Pick<
    RelationshipAST,
    'sourceRef' | 'targetRef' | 'sourceCardinality' | 'targetCardinality'
  > & { label?: string },
) {
  const source = requireEntity(draft, input.sourceRef);
  const target = requireEntity(draft, input.targetRef);
  if (
    !isEvidenceEntity(source) ||
    !isEvidenceEntity(target) ||
    !source.contextRef ||
    !target.contextRef ||
    source.contextRef === target.contextRef
  )
    fail(
      'relationship.references.crossContext',
      '请选择不同合同上下文中的两张凭证。',
    );
  requireContractContext(draft, source.contextRef);
  requireContractContext(draft, target.contextRef);
  if (
    draft.relationships.some(
      (edge) =>
        edge.kind === 'references' &&
        edge.sourceRef === source.id &&
        edge.targetRef === target.id,
    )
  )
    throw new Error('两张凭证已经存在同向引用。');
  const edge = createRelationshipMutator(draft, {
    type: 'relationship',
    kind: 'references',
    id: `relation.${source.key}-references-${target.key}`,
    ...input,
    label: input.label ?? '跨合同凭证引用',
  });
  return { createdIds: [edge.id] };
}
