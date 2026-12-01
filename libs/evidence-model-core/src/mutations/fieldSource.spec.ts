import { describe, expect, it } from 'vitest';
import { createModelSession } from '../session/createModelSession.js';
import { createProcurementModel } from '../testing/modelFixture.js';

describe('bind_key_data_source', () => {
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

  it('rejects invalid input provenance, unknown fields and cycles without committing an edit', () => {
    const document = createProcurementModel();
    const session = createModelSession({ document });
    expect(() =>
      session.dispatch({
        operator: 'bind_key_data_source',
        input: {
          evidenceRef: 'contract.procurement',
          attribute: 'quantity',
          decision: { kind: 'direct', source: { kind: 'request-input' } },
        },
      }),
    ).toThrow('履约请求');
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
