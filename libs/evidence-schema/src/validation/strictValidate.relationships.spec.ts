import { describe, expect, it } from 'vitest';
import {
  baseDocument,
  expectIssue,
  validate,
} from '../../tests/support/strictValidation.js';

describe('relationship checks', () => {
  it('rejects unknown endpoints', () => {
    const document = baseDocument();

    document.relationships[0]!.sourceRef = 'request.ghost';

    expectIssue(document, 'relationship.endpoint.unresolved');
  });

  it('rejects self relationships', () => {
    const document = baseDocument();
    const relationship = document.relationships[0]!;

    relationship.targetRef = relationship.sourceRef;

    expectIssue(document, 'relationship.self');
  });

  it('rejects contract-to-contract relationships', () => {
    const document = baseDocument();

    document.relationships.push({
      type: 'relationship',
      id: 'relation.contract-pair',
      kind: 'references',
      sourceRef: 'contract.product-procurement',
      targetRef: 'contract.wechat-payment',
      label: '错误连接',
    });

    expectIssue(document, 'relationship.contractPair');
  });

  it('rejects invalid plays_role endpoint pairs', () => {
    const document = baseDocument();
    const relationship = document.relationships.find(
      (item) => item.kind === 'plays_role',
    )!;

    relationship.sourceRef = 'role.seller';

    expectIssue(document, 'relationship.playsRole.endpoints');
  });

  it('accepts valid context playing role.context and contract playing role.evidence across contexts', () => {
    const document = baseDocument();

    // 1. Context playing role.context
    document.entities.push({
      type: 'entity',
      id: 'role.alipay-context',
      label: '支付宝上下文',
      category: 'role',
      kind: 'context',
      contextRef: 'context.product-procurement',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.context-plays-context-role',
      kind: 'plays_role',
      sourceRef: 'context.wechat-payment',
      targetRef: 'role.alipay-context',
      label: '外部上下文扮演角色',
    });

    // 2. Contract playing role.evidence across contexts
    document.entities.push({
      type: 'entity',
      id: 'role.payment-contract-evidence',
      label: '支付协议凭证角色',
      category: 'role',
      kind: 'evidence',
      contextRef: 'context.product-procurement',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.contract-plays-evidence-role',
      kind: 'plays_role',
      sourceRef: 'contract.wechat-payment',
      targetRef: 'role.payment-contract-evidence',
      label: '外部时刻合约扮演凭证角色',
    });

    const result = validate(document);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('rejects interval evidence playing role.evidence', () => {
    const document = baseDocument();

    document.entities.push({
      type: 'entity',
      id: 'role.payment-evidence-role',
      label: '支付凭证角色',
      category: 'role',
      kind: 'evidence',
      contextRef: 'context.product-procurement',
    });
    // request.wechat-payment is a fulfillment_request (an interval), which cannot play role.evidence
    document.relationships.push({
      type: 'relationship',
      id: 'relation.interval-plays-evidence-role',
      kind: 'plays_role',
      sourceRef: 'request.wechat-payment',
      targetRef: 'role.payment-evidence-role',
      label: '时段凭证不可扮演角色',
    });

    expectIssue(document, 'relationship.playsRole.momentOnly');
  });

  it('rejects an rfp or proposal playing role.evidence', () => {
    const document = baseDocument();

    document.entities.push({
      type: 'entity',
      id: 'role.proposal-evidence-role',
      label: '提案凭证角色',
      category: 'role',
      kind: 'evidence',
      contextRef: 'context.product-procurement',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation-proposal-plays-evidence-role',
      kind: 'plays_role',
      sourceRef: 'proposal.product-quotation',
      targetRef: 'role.proposal-evidence-role',
      label: '时段凭证不可扮演角色',
    });

    expectIssue(document, 'relationship.playsRole.momentOnly');
  });

  it('rejects malformed cardinality', () => {
    const document = baseDocument();

    document.relationships[0]!.sourceCardinality = { min: 2, max: 1 };

    expectIssue(document, 'relationship.cardinality');
  });

  it('rejects unsupported cross-context references', () => {
    const document = baseDocument();

    document.relationships.push({
      type: 'relationship',
      id: 'relation.cross-context',
      kind: 'references',
      sourceRef: 'request.payment',
      targetRef: 'thing.product',
      label: '允许的证据到对象引用',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.cross-context-invalid',
      kind: 'references',
      sourceRef: 'role.buyer',
      targetRef: 'request.wechat-payment',
      label: '跨上下文角色引用',
    });

    const result = validate(document);

    expect(result.valid).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: 'relationship.references.crossContext' }),
    );
  });
});
