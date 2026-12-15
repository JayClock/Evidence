import { describe, expect, it } from 'vitest';
import { fieldFor } from '@evidence/fulfillment';
import { createDomainGraph } from '@evidence/model-core';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import { executeOperator } from '../operators/execute.js';
import { resolveEntityInDraft } from './resolveRef.js';
import {
  GrowContractInputSchema,
  GrowDomainInputSchema,
  GrowFulfillmentInputSchema,
} from './growthOperators.js';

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
      domainParticipants: [
        { key: 'party.vendor', label: '软件商', kind: 'party' },
      ],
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

function expectServiceIds(document: DomainModelDocument, ...refs: string[]) {
  const graph = createDomainGraph(document);
  for (const ref of refs) {
    const { id, attributes } = resolveEntityInDraft(document, ref);
    expect(
      attributes?.filter(({ name }) => name === 'id'),
      ref,
    ).toHaveLength(1);
    const field = attributes![0]!;
    expect(field, ref).toMatchObject({
      name: 'id',
      valueType: 'id',
      required: true,
    });
    expect(field.source, ref).toBeUndefined();
    expect(field.keyData, ref).toBeUndefined();
    expect(fieldFor(field, graph, id).reason, ref).toBe('service-id');
  }
}

describe('model growth', () => {
  it('grows a domain with local roles and a named aggregate root', () => {
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'grow_domain',
      input: {
        context: {
          key: 'context.catalog',
          label: '商品目录',
          rootRefs: ['thing.catalog', 'party.editor'],
        },
        roles: [
          { key: 'role.editor', label: '编目员', playedBy: 'party.editor' },
        ],
        participants: [
          { key: 'thing.catalog', label: '目录', kind: 'thing' },
          {
            key: 'thing.product',
            label: '商品',
            kind: 'thing',
            tracesTo: [
              { targetRef: 'thing.catalog', cardinality: { min: 1, max: 1 } },
            ],
          },
          { key: 'party.editor', label: '经办方', kind: 'party' },
        ],
      },
    });
    expectServiceIds(
      document,
      'thing.catalog',
      'thing.product',
      'party.editor',
    );
    expect(
      resolveEntityInDraft(document, 'role.editor').attributes,
    ).toBeUndefined();
    expect(resolveEntityInDraft(document, 'context.catalog')).toHaveProperty(
      'rootRefs',
      [
        resolveEntityInDraft(document, 'thing.catalog').id,
        resolveEntityInDraft(document, 'party.editor').id,
      ],
    );
    expect(resolveEntityInDraft(document, 'role.editor')).toHaveProperty(
      'contextRef',
      resolveEntityInDraft(document, 'context.catalog').id,
    );
    expect(document.relationships).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'plays_role',
          sourceRef: resolveEntityInDraft(document, 'party.editor').id,
          targetRef: resolveEntityInDraft(document, 'role.editor').id,
        }),
        expect.objectContaining({
          kind: 'references',
          sourceRef: resolveEntityInDraft(document, 'thing.product').id,
          targetRef: resolveEntityInDraft(document, 'thing.catalog').id,
          targetCardinality: { min: 1, max: 1 },
        }),
      ]),
    );
  });
  it('routes service entries at the top level and anchors a single domain subject', () => {
    const service = sign();
    expect(resolveEntityInDraft(service, 'evidence.quote')).toMatchObject({
      subjectMatter: 'service',
      entryPlacement: 'top_level',
    });
    const products = sign(true);
    expectServiceIds(
      products,
      'party.vendor',
      'thing.software',
      'evidence.quote',
      'evidence.agreement',
    );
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
  it('preserves explicit id definitions on grown evidence and participants', () => {
    const customId = {
      name: 'id',
      label: '业务编号',
      meaning: '业务明确声明的编号。',
      valueType: 'id' as const,
      required: false,
      keyData: true,
    };
    const participantId = { ...customId, source: { kind: 'fact' as const } };
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'grow_contract',
      input: {
        preContract,
        domainParticipants: [
          {
            key: 'party.vendor',
            label: '软件商',
            kind: 'party',
            attributes: [participantId],
          },
        ],
        contracts: [
          {
            ...contract,
            contractEvidence: {
              ...contract.contractEvidence,
              attributes: [customId],
            },
          },
        ],
      },
    });
    for (const [ref, field] of [
      ['party.vendor', participantId],
      ['evidence.agreement', customId],
    ] as const) {
      expect(
        resolveEntityInDraft(document, ref).attributes?.filter(
          ({ name }) => name === 'id',
        ),
      ).toEqual([field]);
    }
  });

  it('infers canonical time roles for custom fields on newly grown evidence', () => {
    const timestamp = (name: string, label: string) => ({
      name,
      label,
      meaning: label,
      valueType: 'timestamp' as const,
      required: true,
      keyData: true,
    });
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'grow_contract',
      input: {
        preContract: {
          ...preContract,
          evidences: [
            {
              ...preContract.evidences[0]!,
              attributes: [
                timestamp('started_at', '报价时间'),
                timestamp('expired_at', '报价截止时间'),
              ],
            },
          ],
        },
        contracts: [
          {
            ...contract,
            contractEvidence: {
              ...contract.contractEvidence,
              attributes: [timestamp('signed_at', '约定签署时间')],
            },
          },
        ],
      },
    });
    expect(
      resolveEntityInDraft(document, 'evidence.quote').attributes,
    ).toMatchObject([
      { name: 'id' },
      { name: 'started_at', label: '报价时间', timeRole: 'start' },
      { name: 'expired_at', label: '报价截止时间', timeRole: 'deadline' },
    ]);
    expect(
      resolveEntityInDraft(document, 'evidence.agreement').attributes,
    ).toMatchObject([
      { name: 'id' },
      { name: 'signed_at', label: '约定签署时间', timeRole: 'occurrence' },
    ]);
  });
  it('uses the downstream negotiation draft to link a proposal to a later-listed RFP', () => {
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'grow_contract',
      input: {
        preContract: {
          ...preContract,
          evidences: [
            {
              ...preContract.evidences[0]!,
              tracesTo: [{ targetRef: 'evidence.rfp' }],
            },
            {
              key: 'evidence.rfp',
              kind: 'rfp',
              label: '询价单',
              responsibleRoleRef: 'role.sales',
            },
          ],
        },
        contracts: [contract],
      },
    });
    const rfp = resolveEntityInDraft(document, 'evidence.rfp');
    const proposal = resolveEntityInDraft(document, 'evidence.quote');
    expect(rfp).toHaveProperty('entryPlacement', 'top_level');
    expect(proposal).not.toHaveProperty('entryPlacement');
    expect(document.relationships).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        sourceRef: proposal.id,
        targetRef: rfp.id,
      }),
    );
  });

  it('rejects the removed relationship and role inputs even when they are empty', () => {
    const domain = {
      context: { key: 'context.domain', label: '领域' },
      participants: [{ kind: 'thing', key: 'thing.root', label: '根' }],
    };
    expect(
      GrowDomainInputSchema.safeParse({ ...domain, relationships: [] }).success,
    ).toBe(false);
    expect(
      GrowDomainInputSchema.safeParse({
        ...domain,
        roles: [
          {
            key: 'role.local',
            label: '本地角色',
            participantRef: 'party.local',
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      GrowContractInputSchema.safeParse({
        contracts: [{ ...contract, contextRoleRef: 'role.external' }],
      }).success,
    ).toBe(false);
    expect(
      GrowContractInputSchema.safeParse({
        contracts: [contract],
        preContract: {
          ...preContract,
          evidences: [
            { ...preContract.evidences[0], respondsToRef: 'evidence.rfp' },
          ],
        },
      }).success,
    ).toBe(false);
    expect(
      GrowFulfillmentInputSchema.safeParse({
        contractContextRef: 'context.software',
        assignRequestRefs: ['evidence.request'],
        boundaryRoles: [],
      }).success,
    ).toBe(false);
  });

  it('writes the fulfillment pair and breach with inline upstream references', () => {
    const { document: withBank } = executeOperator(sign(), {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'evidence.agreement',
        boundaryRoles: [
          { key: 'role.bank', label: '收款行', kind: 'third_party' },
        ],
        domainParticipants: [
          { key: 'party.bank', label: '银行', kind: 'party' },
        ],
        supportingEvidences: [
          {
            key: 'evidence.bank-receipt',
            label: '银行回执',
            responsibleRoleRef: 'role.vendor',
          },
        ],
      },
    });
    expectServiceIds(withBank, 'party.bank', 'evidence.bank-receipt');
    const { document } = executeOperator(withBank, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.software',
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
            tracesTo: [{ targetRef: 'evidence.screenshot' }],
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
                attributes: [
                  {
                    name: 'receipt_time',
                    label: '回执时间',
                    meaning: '原转账截图留存时间。',
                    valueType: 'timestamp',
                    required: true,
                    keyData: true,
                  },
                ],
                tracesTo: [{ targetRef: 'evidence.screenshot' }],
                keyDataSources: {
                  receipt_time: {
                    kind: 'direct',
                    source: {
                      kind: 'reference',
                      entityRef: 'evidence.screenshot',
                      attribute: 'created_at',
                    },
                  },
                },
              },
              remedyConfirmation: {
                key: 'evidence.refunded',
                label: '退款确认',
                responsibleRoleRef: 'role.vendor',
              },
            },
          },
          {
            requestRef: 'evidence.payment',
            condition: '对到账结果有争议',
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: {
                key: 'evidence.dispute',
                name: 'Arbitration Referral',
                label: '移交仲裁',
              },
            },
          },
        ],
      },
    });
    expectServiceIds(
      document,
      'evidence.payment',
      'evidence.receipt',
      'evidence.screenshot',
      'evidence.refund',
      'evidence.refunded',
      'evidence.dispute',
    );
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
    const screenshot = resolveEntityInDraft(document, 'evidence.screenshot');
    for (const ref of ['evidence.receipt', 'evidence.refund']) {
      expect(document.relationships).toContainEqual(
        expect.objectContaining({
          kind: 'references',
          sourceRef: resolveEntityInDraft(document, ref).id,
          targetRef: screenshot.id,
        }),
      );
    }
    expect(
      resolveEntityInDraft(document, 'evidence.refund').attributes,
    ).toContainEqual(
      expect.objectContaining({
        name: 'receipt_time',
        source: {
          kind: 'reference',
          entityRef: screenshot.id,
          attribute: 'created_at',
        },
      }),
    );
  });
});
