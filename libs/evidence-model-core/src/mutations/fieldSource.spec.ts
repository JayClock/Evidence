import { describe, expect, it } from 'vitest';
import type { AttributeSource } from '@evidence-poc/evidence-schema';
import { buildKeyDataLedger } from '../keyData/keyDataLedger.js';
import { createModelSession } from '../session/createModelSession.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import { analyzeTraceability } from '../validation/traceability.js';
import { bindKeyDataSourceMutator } from './fieldSource.js';

const withPublisher = (contextRef?: string) => {
  const document = createProcurementModel();
  document.entities.push({
    type: 'entity',
    category: 'participant',
    kind: 'party',
    id: 'party.publisher',
    name: 'Publisher',
    label: '出版方',
    contextRef,
    attributes: [
      {
        name: 'price',
        label: '报价',
        meaning: '出版方的报价',
        valueType: 'int',
        keyData: true,
      },
    ],
  });
  return document;
};
const publisherPrice = {
  kind: 'domain-source',
  entityRef: 'party.publisher',
  attribute: 'price',
} as const;

describe('bind_key_data_source', () => {
  it.each([
    [{ kind: 'request-input' }, 'Fulfillment Request'],
    [{ kind: 'result-fact' }, 'Fulfillment Confirmation'],
    [publisherPrice, 'not a valid domain-source provider'],
    [
      {
        kind: 'contract-term',
        entityRef: 'confirmation.payment',
        attribute: 'paid_minor_units',
      },
      'not a valid contract-term provider',
    ],
    [
      {
        kind: 'preceding-evidence',
        entityRef: 'contract.procurement',
        attribute: 'quantity',
      },
      'not a valid preceding-evidence provider',
    ],
    [
      {
        kind: 'preceding-evidence',
        entityRef: 'confirmation.payment',
        attribute: 'missing',
      },
      'Unknown source attribute',
    ],
    [
      {
        kind: 'domain-source',
        entityRef: 'thing.product',
        attribute: 'product_code',
      },
      'same value type',
    ],
  ] satisfies [AttributeSource, string][])(
    'rejects %j before replacing an existing rule',
    (source, reason) => {
      const document = withPublisher();
      const before = structuredClone(document);
      expect(() =>
        bindKeyDataSourceMutator(document, {
          evidenceRef: 'contract.procurement',
          attribute: 'total_minor_units',
          decision: { kind: 'direct', source },
        }),
      ).toThrowError(
        expect.objectContaining({
          code: 'attribute.source',
          message: expect.stringContaining(reason),
        }),
      );
      expect(document).toEqual(before);
    },
  );

  it('accepts a Domain Party provider and resolves it in the ledger and lineage', () => {
    const document = withPublisher('context.catalogue');
    const session = createModelSession({ document });
    session.dispatch({
      operator: 'bind_key_data_source',
      input: {
        evidenceRef: 'contract.procurement',
        attribute: 'total_minor_units',
        decision: { kind: 'direct', source: publisherPrice },
      },
    });
    const edited = session.getDocument();
    expect(session.getGraph().getRule('rule.contract-total')).toBeUndefined();
    expect(buildKeyDataLedger(edited).entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityRef: 'party.publisher',
          attribute: 'price',
          source: 'domain-source',
        }),
        expect.objectContaining({
          entityRef: 'contract.procurement',
          attribute: 'total_minor_units',
          source: 'domain-source',
          providers: [
            { alias: 'price', ref: 'party.publisher', attribute: 'price' },
          ],
        }),
      ]),
    );
    expect(analyzeTraceability(edited).document.edges).toContainEqual({
      source: 'party.publisher#price',
      target: 'contract.procurement#total_minor_units',
      sourceKind: 'domain-source',
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });
  it('allocates the same available rule ID when an edit is undone and repeated', () => {
    const document = createProcurementModel();
    const stem = 'rule.request.payment.requested-minor-units';
    document.entities.push({
      type: 'entity',
      category: 'participant',
      kind: 'party',
      id: stem,
      name: 'Existing ID',
      label: '既有对象',
    });
    const session = createModelSession({ document });
    const apply = () =>
      session.dispatch({
        operator: 'bind_key_data_source',
        input: {
          evidenceRef: 'request.payment',
          attribute: 'requested_minor_units',
          decision: { kind: 'expression', expression: 'procurement.quantity' },
        },
      });
    apply();
    const edited = session.getDocument();
    expect(edited.rules.at(-1)?.id).toBe(`${stem}-2`);
    session.undo();
    apply();
    expect(session.getDocument()).toEqual(edited);
  });

  it('edits a saved expression in place and retains collection aliases, business text and notes', () => {
    const document = createProcurementModel();
    const rule = document.rules.find(
      (rule) => rule.id === 'rule.contract-total',
    );
    if (!rule) throw new Error('Missing contract rule');
    rule.notes = '保留既有约定';
    rule.bindings.payments = {
      ref: 'confirmation.payment',
      cardinality: 'many',
    };
    const session = createModelSession({ document });
    const expression =
      'contract.quantity * size(payments.filter(p, p.paid_minor_units > 0))';
    session.dispatch({
      operator: 'bind_key_data_source',
      input: {
        evidenceRef: 'contract.procurement',
        attribute: 'total_minor_units',
        decision: { kind: 'expression', expression },
      },
    });
    expect(session.getGraph().getRule(rule.id)).toEqual({
      ...rule,
      expression,
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });

  it('rejects untraceable derivations without committing an edit', () => {
    const document = createProcurementModel();
    const session = createModelSession({ document });
    for (const expression of ['self.missing', '42', 'self.total_minor_units']) {
      expect(() =>
        session.dispatch({
          operator: 'bind_key_data_source',
          input: {
            evidenceRef: 'contract.procurement',
            attribute: 'quantity',
            decision: { kind: 'expression', expression },
          },
        }),
      ).toThrow();
    }
    expect(() =>
      session.dispatch({
        operator: 'bind_key_data_source',
        input: {
          evidenceRef: 'contract.procurement',
          attribute: 'quantity',
          decision: {
            kind: 'derived',
            rule: {
              id: 'rule.cycle',
              label: '循环公式',
              description: '引用正在派生的字段',
              expression: 'self.quantity',
              bindings: { self: { ref: 'contract.procurement' } },
              resultType: 'int',
            },
          },
        },
      }),
    ).toThrow(expect.objectContaining({ code: 'derivation.lineage' }));
    expect(session.canUndo()).toBe(false);
    expect(session.getDocument()).toBe(document);
  });
});
