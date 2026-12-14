import {
  RelationshipFlowKindSchema,
  isEvidenceEntity,
  uniqueId,
  type CardinalityAST,
  type DomainModelDocument,
  type RelationshipAST,
  type RelationshipFlowKind,
  type TerminalRemedyKind,
} from '@evidence/schema';
import {
  assertId,
  assertUniqueId,
  fail,
  modelIds,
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
    (relationship.kind === 'plays_role' || relationship.kind === 'signs') &&
    draft.relationships.some(
      (edge) =>
        edge.kind === relationship.kind &&
        edge.sourceRef === relationship.sourceRef &&
        edge.targetRef === relationship.targetRef,
    )
  ) {
    if (relationship.kind === 'signs')
      fail('relationship.signs.duplicate', '该方案已签约创建此合同。');
    fail(
      'relationship.playsRole.duplicate',
      'This player already plays this Role.',
    );
  }
  draft.relationships.splice(Math.max(0, index), 0, relationship);
  return relationship;
};

export function createTypedRelationshipMutator(
  draft: DomainModelDocument,
  input: Omit<RelationshipAST, 'id' | 'type'>,
) {
  const source = requireEntity(draft, input.sourceRef);
  const target = requireEntity(draft, input.targetRef);
  const id = uniqueId(
    'relation',
    `${source.key}-${input.kind}-${target.key}`,
    modelIds(draft),
  );
  const edge = { ...input, type: 'relationship' as const, id };
  if (edge.flowKind === 'primary') delete edge.flowKind;
  createRelationshipMutator(draft, edge);
  return { createdIds: [id] };
}

export const setRelationshipFlowMutator = (
  draft: DomainModelDocument,
  relationshipId: string,
  flowKind: RelationshipFlowKind,
  {
    terminalRemedyKind,
    notes,
  }: {
    terminalRemedyKind?: TerminalRemedyKind | null;
    notes?: string | null;
  } = {},
): void => {
  const index = draft.relationships.findIndex(
    (item) => item.id === relationshipId,
  );
  const edge = draft.relationships[index];
  if (edge === undefined)
    fail('relationship.notFound', `unknown relationship '${relationshipId}'.`);
  if (!RelationshipFlowKindSchema.safeParse(flowKind).success)
    fail('relationship.flowKind', 'Unknown relationship flow kind.');
  if (flowKind !== 'escalation' && terminalRemedyKind !== undefined)
    fail(
      'relationship.shape',
      `创建或修改 ${edge.kind} 关系不允许填写 terminalRemedyKind（仅 references 且 flowKind 为 escalation 时可用），请移除 terminalRemedyKind 后重试。`,
    );
  const next: RelationshipAST = { ...edge, flowKind };
  if (flowKind === 'primary') delete next.flowKind;
  if (flowKind !== 'escalation' || terminalRemedyKind === null)
    delete next.terminalRemedyKind;
  else if (terminalRemedyKind !== undefined)
    next.terminalRemedyKind = terminalRemedyKind;
  if (notes === null) delete next.notes;
  else if (notes !== undefined) next.notes = notes;
  assertRelationshipValid(draft, next);
  draft.relationships[index] = next;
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
  if (edge.kind === 'plays_role')
    fail('relationship.cardinality', '只有引用和签约关系可以设置基数。');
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
