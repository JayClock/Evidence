import { describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  strictValidateDomainModel,
} from '@evidence/model-core';
import { createEmptyDomainModel } from '@evidence/schema';
import { executeOperator } from '../operators/execute.js';
import { createModelSession } from '../session/createModelSession.js';
import { resolveEntityInDraft } from './resolveRef.js';
import { TraceEvidenceInputSchema } from './traceEvidence.js';

function signContracts() {
  return executeOperator(createEmptyDomainModel(), {
    operator: 'grow_contract',
    input: {
      contracts: ['service', 'payment'].map((key) => ({
        key: `context.${key}`,
        label: `${key}合同`,
        roles: [
          { key: `${key}.buyer`, label: '采购方' },
          { key: `${key}.vendor`, label: '供应方' },
        ],
        contractEvidence: { key: `evidence.${key}`, label: '合同凭证' },
      })),
    },
  }).document;
}

function confirm(key: string) {
  return executeOperator(signContracts(), {
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.service',
      fulfillmentPairs: [
        {
          result: {
            kind: 'confirmation',
            key,
            label: '终检确认',
            responsibleRoleRef: 'service.buyer',
          },
          request: {
            key: 'request.existing',
            label: '现有请求',
            deadlineMeaning: '合同约定的期限',
          },
        },
      ],
    },
  }).document;
}

const completion = {
  id: 'rule.delivery-completed',
  label: '交付完成',
  description: '交付确认应在请求有效期内。',
  expression:
    'confirmations.exists(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at)',
  requestRef: 'request.delivery',
};

const one = { min: 1, max: 1 } as const;

const amount = {
  name: 'amount',
  label: '金额',
  meaning: '已确认的订单金额。',
  valueType: 'int',
  required: true,
  keyData: true,
} as const;

describe('trace_evidence', () => {
  it('creates upstream evidence, references, field sources and a derivation in one reversible command', () => {
    const before = signContracts();
    const session = createModelSession({ document: before });
    session.dispatch({
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'evidence.service',
        domainParticipants: [
          { key: 'party.customer', kind: 'party', label: '客户' },
          {
            key: 'thing.account',
            kind: 'thing',
            label: '账户',
            tracesTo: [{ targetRef: 'party.customer' }],
          },
        ],
        boundaryRoles: [
          {
            key: 'role.payment',
            kind: 'context',
            label: '支付系统',
            playedBy: 'context.payment',
          },
          {
            key: 'role.bank',
            kind: 'third_party',
            label: '收款银行',
            capabilities: [
              {
                name: 'read_receipt',
                label: '读取回执',
                description: '查询已入账款项。',
                inputs: [],
                outputs: [
                  {
                    name: amount.name,
                    label: amount.label,
                    meaning: amount.meaning,
                    required: true,
                    valueType: amount.valueType,
                  },
                ],
              },
            ],
          },
        ],
        supportingEvidences: [
          {
            key: 'evidence.receipt',
            label: '支付回执',
            responsibleRoleRef: 'service.vendor',
            attributes: [amount],
            keyDataSources: {
              amount: { kind: 'direct', source: { kind: 'fact' } },
            },
            tracesTo: [{ targetRef: 'role.bank' }],
          },
        ],
        tracesTo: [
          { targetRef: 'evidence.receipt' },
          { targetRef: 'role.payment' },
          { targetRef: 'thing.account' },
        ],
        attributes: [amount, { ...amount, name: 'total' }],
        keyDataSources: {
          amount: {
            kind: 'direct',
            source: {
              kind: 'reference',
              entityRef: 'evidence.receipt',
              attribute: 'amount',
            },
          },
          total: {
            kind: 'expression',
            expression: 'contract.amount + contract.amount',
          },
        },
        derivationRules: [
          {
            id: 'rule.total',
            label: '汇总金额',
            description: '按回执金额计算总额。',
            expression: 'contract.amount + contract.amount',
            bindings: { contract: { ref: 'evidence.service' } },
            target: { attribute: 'total' },
          },
        ],
      },
    });
    const document = session.getDocument();
    const entity = (ref: string) => resolveEntityInDraft(document, ref);
    const id = (ref: string) => entity(ref).id;
    for (const [source, target, kind] of [
      ['evidence.service', 'evidence.receipt', 'references'],
      ['context.payment', 'role.payment', 'plays_role'],
      ['evidence.service', 'role.payment', 'references'],
      ['evidence.receipt', 'role.bank', 'references'],
      ['thing.account', 'party.customer', 'references'],
    ]) {
      expect(document.relationships).toContainEqual(
        expect.objectContaining({
          sourceRef: id(source!),
          targetRef: id(target!),
          kind,
        }),
      );
    }
    expect(entity('evidence.receipt').attributes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ timeRole: 'occurrence' }),
        expect.objectContaining({ name: 'amount', source: { kind: 'fact' } }),
      ]),
    );
    expect(entity('evidence.service').attributes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'amount',
          source: {
            kind: 'reference',
            entityRef: id('evidence.receipt'),
            attribute: 'amount',
          },
        }),
        expect.objectContaining({
          name: 'total',
          derivedByRuleRef: 'rule.total',
        }),
      ]),
    );
    expect(document.rules).toContainEqual(
      expect.objectContaining({
        kind: 'derivation',
        id: 'rule.total',
        resultType: 'int',
        contextRef: id('context.service'),
        expression: 'contract.amount + contract.amount',
        target: { entityRef: id('evidence.service'), attribute: 'total' },
      }),
    );
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(before);
  });

  it('links new supporting evidence and capability outputs without duplicating explicit references', () => {
    expect(TraceEvidenceInputSchema.shape.tracesTo.description).toContain(
      '不再自动挂接',
    );
    const before = signContracts();
    const bank = {
      key: 'role.bank',
      kind: 'third_party' as const,
      label: '收款银行',
      capabilities: [
        {
          name: 'read_receipt',
          label: '读取回执',
          description: '查询已入账款项。',
          inputs: [],
          outputs: [
            {
              name: amount.name,
              label: amount.label,
              meaning: amount.meaning,
              valueType: amount.valueType,
              required: amount.required,
            },
          ],
        },
      ],
    };
    // Use the same role for inferred fields and an explicitly linked receipt.
    const decision = {
      kind: 'direct',
      createFromOutput: true,
      source: {
        kind: 'capability-output',
        roleRef: bank.key,
        operation: 'read_receipt',
        output: amount.name,
      },
    } as const;
    const { document } = executeOperator(before, {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'evidence.service',
        boundaryRoles: [bank],
        supportingEvidences: [
          {
            key: 'evidence.screenshot',
            label: '转账截图',
            responsibleRoleRef: 'service.vendor',
            attributes: [{ ...amount, source: decision.source }],
            tracesTo: [{ targetRef: 'evidence.receipt' }],
          },
          {
            key: 'evidence.receipt',
            label: '支付回执',
            responsibleRoleRef: 'service.vendor',
            keyDataSources: { amount: decision },
            tracesTo: [{ targetRef: bank.key, label: '由银行核对' }],
          },
        ],
        keyDataSources: { amount: decision, alternate_amount: decision },
      },
    });
    const id = (key: string) => resolveEntityInDraft(document, key).id;
    const edges = document.relationships.filter(
      ({ kind }) => kind === 'references',
    );
    expect(
      edges.map(({ sourceRef, targetRef }) => [sourceRef, targetRef]),
    ).toEqual([
      [id('evidence.screenshot'), id('evidence.receipt')],
      [id('evidence.receipt'), id(bank.key)],
      [id('evidence.screenshot'), id(bank.key)],
      [id('evidence.service'), id(bank.key)],
    ]);
    expect(edges[1]).toMatchObject({ label: '由银行核对' });
    expect(edges[3]).not.toHaveProperty('targetCardinality');
    expect(
      resolveEntityInDraft(document, 'evidence.service').attributes,
    ).toEqual(
      expect.arrayContaining(
        ['amount', 'alternate_amount'].map((name) =>
          expect.objectContaining({
            name,
            source: { ...decision.source, roleRef: id(bank.key) },
          }),
        ),
      ),
    );
    const replay = executeOperator(document, {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'evidence.service',
        keyDataSources: { amount: decision },
      },
    });
    expect(replay.document.relationships).toEqual(document.relationships);
  });

  it('traces confirmation to request and writes a completion rule in one undo step', () => {
    const before = confirm('confirmation.final');
    const session = createModelSession({ document: before });
    const { document } = session.dispatch({
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'confirmation.final',
        supportingEvidences: [
          {
            key: 'request.delivery',
            kind: 'fulfillment_request',
            label: '交付请求',
            deadlineMeaning: '必须在月底前交付',
            fulfillmentAction: 'Deliver',
            asyncAcceptance: true,
          },
        ],
        completionRules: [completion],
      },
    });
    const id = (key: string) => resolveEntityInDraft(document, key).id;
    const request = resolveEntityInDraft(document, 'request.delivery');
    expect(request).toMatchObject({
      responsibleRoleRef: id('service.vendor'),
      stage: 'fulfillment',
      fulfillmentAction: 'Deliver',
      asyncAcceptance: true,
    });
    expect(request.attributes).toContainEqual(
      expect.objectContaining({
        name: 'expired_at',
        meaning: '必须在月底前交付',
      }),
    );
    const pair = createDomainGraph(document).fulfillmentPair(request.id);
    expect(pair?.completionRules).toMatchObject([
      {
        id: completion.id,
        trigger: {
          requestRef: request.id,
          subjectRef: id('confirmation.final'),
        },
      },
    ]);
    const edge = document.relationships.find(
      ({ targetRef }) => targetRef === request.id,
    );
    expect(edge).toMatchObject({
      sourceRef: id('confirmation.final'),
      targetCardinality: one,
    });
    expect(edge).not.toHaveProperty('sourceCardinality');
    expect(document.relationships).toContainEqual(
      expect.objectContaining({
        sourceRef: request.id,
        targetRef: id('evidence.service'),
      }),
    );
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toBe(before);
  });

  it('traces an earlier confirmation and its request without adding a direct shortcut for completion', () => {
    const { document } = executeOperator(confirm('confirmation.final'), {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'confirmation.final',
        supportingEvidences: [
          {
            key: 'request.delivery',
            kind: 'fulfillment_request',
            label: '交付请求',
            anchorRef: 'confirmation.arrival',
          },
          {
            key: 'confirmation.arrival',
            kind: 'fulfillment_confirmation',
            label: '到货签收',
            targetCardinality: one,
          },
        ],
        completionRules: [completion],
      },
    });
    const id = (key: string) => resolveEntityInDraft(document, key).id;
    expect(
      resolveEntityInDraft(document, 'confirmation.arrival'),
    ).toMatchObject({
      responsibleRoleRef: id('service.buyer'),
      stage: 'fulfillment',
    });
    const edges = document.relationships.map(({ sourceRef, targetRef }) => [
      sourceRef,
      targetRef,
    ]);
    expect(edges).toEqual(
      expect.arrayContaining([
        [id('confirmation.final'), id('confirmation.arrival')],
        [id('confirmation.arrival'), id('request.delivery')],
      ]),
    );
    expect(edges).not.toContainEqual([
      id('confirmation.final'),
      id('request.delivery'),
    ]);
    const pair = createDomainGraph(document).fulfillmentPair(
      id('request.delivery'),
    );
    expect(pair?.completionRules[0]?.trigger?.subjectRef).toBe(
      id('confirmation.final'),
    );
    expect(pair?.confirmations.map(({ id }) => id)).toEqual([
      id('confirmation.arrival'),
      id('confirmation.final'),
    ]);
  });

  it.each([false, true])(
    'preserves shared confirmation cardinality (multiple request types: %s)',
    (multiple) => {
      const { document } = executeOperator(confirm('confirmation.final'), {
        operator: 'trace_evidence',
        input: {
          anchorEvidenceRef: 'confirmation.final',
          supportingEvidences: [
            {
              key: 'request.delivery',
              kind: 'fulfillment_request',
              label: '交付请求',
              sourceCardinality: one,
              targetCardinality: multiple ? one : { min: 1, max: 'many' },
            },
            ...(multiple
              ? [
                  {
                    key: 'request.replacement',
                    kind: 'fulfillment_request' as const,
                    label: '换货请求',
                  },
                ]
              : []),
          ],
          completionRules: [completion],
        },
      });
      const graph = createDomainGraph(document);
      const id = (key: string) => resolveEntityInDraft(document, key).id;
      const classified = graph
        .fulfillmentConfirmations()
        .find(({ entity }) => entity.id === id('confirmation.final'));
      expect(classified?.topologyKind).toBe('shared');
      expect(classified?.incomingRequests).toHaveLength(multiple ? 3 : 2);
      expect(
        graph
          .outgoing(id('confirmation.final'))
          .find(({ targetRef }) => targetRef === id('request.delivery')),
      ).toMatchObject({
        sourceCardinality: one,
        targetCardinality: multiple ? one : { min: 1, max: 'many' },
      });
    },
  );

  it('uses per-item contexts and anchors in one batch without extra inferred links', () => {
    const { document } = executeOperator(signContracts(), {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: 'evidence.service',
        supportingEvidences: [
          {
            key: 'evidence.checklist',
            label: '质检清单',
            responsibleRoleRef: 'service.vendor',
          },
          {
            key: 'evidence.ledger',
            label: '付款台账',
            anchorRef: 'evidence.payment',
            responsibleRoleRef: 'payment.vendor',
          },
          {
            key: 'evidence.invoice',
            label: '付款发票',
            anchorRef: 'evidence.payment',
            responsibleRoleRef: 'payment.vendor',
          },
          {
            key: 'evidence.audit',
            label: '审计记录',
            responsibleRoleRef: 'service.vendor',
            tracesTo: [{ targetRef: 'evidence.invoice' }],
          },
        ],
      },
    });
    const id = (key: string) => resolveEntityInDraft(document, key).id;
    expect(resolveEntityInDraft(document, 'evidence.invoice')).toMatchObject({
      contextRef: id('context.payment'),
    });
    expect(
      document.relationships.map(({ sourceRef, targetRef }) => [
        sourceRef,
        targetRef,
      ]),
    ).toEqual([
      [id('evidence.audit'), id('evidence.invoice')],
      [id('evidence.service'), id('evidence.checklist')],
      [id('evidence.payment'), id('evidence.ledger')],
    ]);
  });

  it.each(['domain', 'third_party'] as const)(
    'rejects playedBy on a %s boundary role at the schema',
    (kind) => {
      expect(
        TraceEvidenceInputSchema.safeParse({
          anchorEvidenceRef: 'evidence.service',
          boundaryRoles: [
            {
              key: 'role.external',
              label: '外部能力',
              kind,
              playedBy: 'context.payment',
            },
          ],
        }).success,
      ).toBe(false);
    },
  );

  it('rejects empty requests and non-evidence anchors', () => {
    expect(
      TraceEvidenceInputSchema.safeParse({
        anchorEvidenceRef: 'x',
        keyDataSources: {},
      }).success,
    ).toBe(false);
    expect(() =>
      executeOperator(signContracts(), {
        operator: 'trace_evidence',
        input: {
          anchorEvidenceRef: 'context.service',
          tracesTo: [{ targetRef: 'evidence.payment' }],
        },
      }),
    ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
  });

  it('rolls back staged entities and edges when a field source is invalid', () => {
    const before = signContracts();
    const session = createModelSession({ document: before });
    expect(() =>
      session.dispatch({
        operator: 'trace_evidence',
        input: {
          anchorEvidenceRef: 'evidence.service',
          boundaryRoles: [
            { key: 'role.bank', label: '收款银行', kind: 'third_party' },
          ],
          tracesTo: [{ targetRef: 'role.bank' }],
          attributes: [amount],
          keyDataSources: {
            amount: {
              kind: 'direct',
              source: {
                kind: 'reference',
                entityRef: 'role.bank',
                attribute: 'amount',
              },
            },
          },
        },
      }),
    ).toThrow(expect.objectContaining({ code: 'attribute.source' }));
    expect(session.getDocument()).toBe(before);
    expect(session.canUndo()).toBe(false);
  });
});
