import { uniqueId } from './uniqueId.js';
import {
  RelationshipFlowKindSchema,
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
    fail(
      'relationship.notFound',
      `unknown relationship '${relationshipId}'.`,
      [],
      { kind: 'relationship', reference: relationshipId },
    );
  draft.relationships.splice(index, 1);
  return true;
};
