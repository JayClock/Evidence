import {
  type DomainModelDocument,
  type RelationshipAST,
  RelationshipASTSchema,
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
  isContractEntity,
} from '@evidence-poc/evidence-schema';
import { fail, requireEntity } from './guards.js';

export const assertRelationshipValid = (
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
