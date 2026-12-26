import {
  type DomainModelDocument,
  type RelationshipAST,
  RelationshipASTSchema,
  isContractEntity,
  ownerContextOf,
} from '@evidence/schema';
import {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  isAllowedSignsEndpoints,
  signingContextsOf,
  referenceConstraintIssues,
  isChannelEvidence,
  isNegotiationReference,
} from '@evidence/model-core';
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
  const resolve = (id: string) =>
    document.entities.find((item) => item.id === id);
  const edges = document.relationships.filter(({ id }) => id !== edge.id);
  if (edge.kind === 'signs') {
    if (!isAllowedSignsEndpoints(source, target))
      fail('relationship.signs.endpoints', '只有方案可以签约创建合同。');
    if (!signingContextsOf(edge, resolve))
      fail(
        'relationship.signs.crossContext',
        '签约必须从前期上下文中的方案指向合同上下文中的合同。',
      );
    if (
      edges.some(
        (candidate) =>
          candidate.targetRef === source.id &&
          isNegotiationReference(candidate, resolve),
      )
    )
      fail(
        'relationship.signing.nonTerminal',
        '只有终局方案可以签约创建合同。',
      );
    return;
  }
  if (!isAllowedReferenceEndpoints(source, target))
    fail(
      'relationship.endpoint',
      `'${source.id}' cannot reference '${target.id}'.`,
    );
  for (const issue of referenceConstraintIssues(edge, source, target, resolve))
    fail(issue.code, issue.message, [], {
      objectRef: source.key,
      field: ['targetRef'],
      contextRef: ownerContextOf(source),
      relationship: edge,
    });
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
          candidate.sourceRef === target.id && candidate.kind === 'signs',
      )
    )
      fail('relationship.signing.nonTerminal', '已签约的方案不能继续协商。');
  }
};
