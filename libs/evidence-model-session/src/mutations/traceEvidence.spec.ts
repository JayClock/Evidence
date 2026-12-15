import { describe, expect, it } from 'vitest';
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
            expression: 'receipt.amount + receipt.amount',
          },
        },
        derivationRules: [
          {
            id: 'rule.total',
            label: '汇总金额',
            description: '按回执金额计算总额。',
            expression: 'receipt.amount',
            bindings: { receipt: { ref: 'evidence.receipt' } },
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
        expression: 'receipt.amount + receipt.amount',
        target: { entityRef: id('evidence.service'), attribute: 'total' },
      }),
    );
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(before);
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
