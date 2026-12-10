import {
  type DomainModelDocument,
  type RelationshipAST,
  RelationshipASTSchema,
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
  isContractEntity,
  isChannelEvidence,
  isNegotiationReference,
} from '@evidence/schema';
import { assertEntityPlacement, fail, requireEntity } from './guards.js';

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
  const edges = document.relationships.filter(({ id }) => id !== edge.id);
  if (isChannelEvidence(source) && source.entryPlacement !== undefined)
    assertEntityPlacement(
      { ...document, relationships: [...edges, edge] },
      source,
    );
  const predecessors = () =>
    Map.groupBy(
      edges.filter((candidate) => isNegotiationReference(candidate, resolve)),
      ({ sourceRef }) => sourceRef,
    );
  if (isNegotiationReference(edge, resolve)) {
    const pending = new Set([target.id]);
    const bySource = predecessors();
    for (const ref of pending) {
      if (ref === source.id)
        fail('relationship.negotiation.cycle', '渠道协商引用不能成环。');
      for (const parent of bySource.get(ref) ?? [])
        pending.add(parent.targetRef);
    }
    if (
      edges.some(
        (candidate) =>
          candidate.targetRef === target.id &&
          candidate.kind === 'references' &&
          isContractEntity(resolve(candidate.sourceRef)),
      )
    )
      fail(
        'relationship.signing.nonTerminal',
        '不能继续已作为签约依据的协商轮次。',
      );
  }
  if (
    isContractEntity(source) &&
    isChannelEvidence(target) &&
    edges.some(
      (candidate) =>
        candidate.targetRef === target.id &&
        isNegotiationReference(candidate, resolve),
    )
  )
    fail('relationship.signing.nonTerminal', '合同必须引用终局协商凭证。');
};
