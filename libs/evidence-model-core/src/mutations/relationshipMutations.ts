import {
  type DomainModelDocument,
  type RelationshipAST,
  type RelationshipFlowKind,
  RelationshipASTSchema,
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
  isContractEntity,
} from '@evidence-poc/evidence-schema';
import { assertId, assertUniqueId, fail, requireEntity } from './guards.js';

const assertRelationshipValid = (
  document: DomainModelDocument,
  edge: RelationshipAST,
): void => {
  const parsed = RelationshipASTSchema.safeParse(edge);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path[0];
    if (field === 'sourceCardinality' || field === 'targetCardinality')
      fail('relationship.cardinality', issue.message);
    if (field === 'flowKind') fail('relationship.flowKind', issue.message);
    fail('relationship.shape', issue.message);
  }
  const source = requireEntity(document, edge.sourceRef);
  const target = requireEntity(document, edge.targetRef);
  if (source.id === target.id)
    fail('relationship.self', 'self relationships are not allowed.');
  if (isContractEntity(source) && isContractEntity(target))
    fail(
      'relationship.endpoint',
      'Contract must not connect directly to Contract.',
    );

  if (edge.kind === 'plays_role') {
    if (!isAllowedPlaysRoleEndpoints(source, target))
      fail(
        'relationship.endpoint',
        `'${source.id}' cannot play '${target.id}'.`,
      );
    return;
  }
  if (!isAllowedReferenceEndpoints(source, target))
    fail(
      'relationship.endpoint',
      `'${source.id}' cannot reference '${target.id}'.`,
    );
  const resolve = (id: string) =>
    document.entities.find((item) => item.id === id);
  for (const issue of referenceConstraintIssues(edge, source, target, resolve))
    fail(issue.code, issue.message);
};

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
