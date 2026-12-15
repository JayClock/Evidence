import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import { executeOperator } from '../operators/execute.js';
import { resolveEntityInDraft } from './resolveRef.js';

const contract = {
  key: 'context.software',
  label: '订阅合同',
  roles: [
    { key: 'role.client', label: '采购方' },
    { key: 'role.vendor', label: '供应方' },
  ],
  contractEvidence: {
    key: 'evidence.agreement',
    label: '订阅合同',
    attributes: [
      {
        name: 'price',
        label: '年费',
        meaning: '由双方签约确认的年费。',
        valueType: 'money' as const,
        required: true,
        keyData: true,
      },
    ],
  },
  signedFromProposalRef: 'evidence.quote',
};
const preContract = {
  key: 'context.quote',
  label: '报价渠道',
  roles: [{ key: 'role.sales', label: '销售方' }],
  evidences: [
    {
      key: 'evidence.quote',
      label: '报价单',
      kind: 'proposal' as const,
      responsibleRoleRef: 'role.sales',
    },
  ],
};

function sign(includesSubject = false) {
  return executeOperator(createEmptyDomainModel(), {
    operator: 'grow_contract',
    input: {
      preContract,
      contracts: [
        includesSubject
          ? {
              ...contract,
              subjectMatter: {
                mode: 'create',
                key: 'thing.software',
                label: '标准软件',
              },
            }
          : contract,
      ],
    },
  }).document;
}

describe('model growth', () => {
  it('grows a domain with local roles and a named aggregate root', () => {
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'grow_domain',
      input: {
        context: {
          key: 'context.catalog',
          label: '商品目录',
          rootRefs: ['thing.catalog'],
        },
        roles: [{ key: 'role.editor', label: '编目员' }],
        participants: [{ key: 'thing.catalog', label: '目录', kind: 'thing' }],
      },
    });
    expect(resolveEntityInDraft(document, 'context.catalog')).toHaveProperty(
      'rootRefs',
      [resolveEntityInDraft(document, 'thing.catalog').id],
    );
    expect(resolveEntityInDraft(document, 'role.editor')).toHaveProperty(
      'contextRef',
      resolveEntityInDraft(document, 'context.catalog').id,
    );
  });
  it('routes service entries at the top level and anchors a single domain subject', () => {
    const service = sign();
    expect(resolveEntityInDraft(service, 'evidence.quote')).toMatchObject({
      subjectMatter: 'service',
      entryPlacement: 'top_level',
    });
    const products = sign(true);
    const quote = resolveEntityInDraft(products, 'evidence.quote');
    expect(quote).not.toHaveProperty('entryPlacement');
    expect(products.relationships).toContainEqual(
      expect.objectContaining({
        sourceRef: quote.id,
        targetRef: resolveEntityInDraft(products, 'thing.software').id,
        targetCardinality: { min: 1, max: 1 },
      }),
    );
    expect(
      resolveEntityInDraft(service, 'evidence.agreement').attributes,
    ).toContainEqual(
      expect.objectContaining({ name: 'price', source: { kind: 'fact' } }),
    );
  });
  it('writes the pair, supporting receipt, boundary role, and breach together', () => {
    const { document } = executeOperator(sign(), {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.software',
        boundaryRoles: [
          { key: 'role.bank', label: '收款行', kind: 'third_party' },
        ],
        evidences: [
          {
            key: 'evidence.payment',
            label: '首款支付请求',
            kind: 'fulfillment_request',
            responsibleRoleRef: 'role.client',
          },
          {
            key: 'evidence.receipt',
            label: '收款确认',
            kind: 'fulfillment_confirmation',
            responsibleRoleRef: 'role.vendor',
            callbackRoleRefs: ['role.bank'],
          },
          {
            key: 'evidence.screenshot',
            label: '转账截图',
            kind: 'other_evidence',
            responsibleRoleRef: 'role.client',
          },
        ],
        fulfillmentPairs: [
          {
            requestRef: 'evidence.payment',
            confirmationRef: 'evidence.receipt',
          },
        ],
        breachOutcomes: [
          {
            requestRef: 'evidence.payment',
            condition: '未按期支付',
            outcome: {
              kind: 'remedy_pair',
              remedyRequest: {
                key: 'evidence.refund',
                label: '退款',
                deadlineMeaning: '逾期后次日退款',
              },
            },
          },
        ],
      },
    });
    expect(document.rules).toContainEqual(
      expect.objectContaining({ kind: 'completion' }),
    );
    expect(document.relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'breach_compensation',
        sourceRef: resolveEntityInDraft(document, 'evidence.refund').id,
      }),
    );
    expect(resolveEntityInDraft(document, 'evidence.receipt')).toHaveProperty(
      'callbackRoleRefs',
      [resolveEntityInDraft(document, 'role.bank').id],
    );
    expect(resolveEntityInDraft(document, 'evidence.screenshot').kind).toBe(
      'other_evidence',
    );
  });
});
