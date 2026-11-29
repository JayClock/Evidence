import {
  RelationshipFlowKindSchema,
  type DomainModelDocument,
  type RelationshipAST,
  type RelationshipFlowKind,
} from '@evidence-poc/evidence-schema';
import { assertId, assertUniqueId, fail } from './guards.js';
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
