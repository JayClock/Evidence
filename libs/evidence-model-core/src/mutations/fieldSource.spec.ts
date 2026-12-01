import { describe, expect, it } from 'vitest';
import { createModelSession } from '../session/createModelSession.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import { setFieldSourceMutator } from './fieldSource.js';

describe('setFieldSourceMutator', () => {
  it('allocates the same available rule ID when an edit is undone and repeated', () => {
    const document = createProcurementModel();
    const stem = 'rule.request.payment.requested-minor-units';
    document.rules.push({ ...document.rules[0], id: stem });
    const session = createModelSession({ document });
    const apply = () =>
      session.mutate((draft) =>
        setFieldSourceMutator(
          draft,
          'request.payment',
          'requested_minor_units',
          { kind: 'derived', expression: 'procurement.quantity' },
        ),
      );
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
    )!;
    rule.notes = '保留既有约定';
    rule.bindings.payments = {
      ref: 'confirmation.payment',
      cardinality: 'many',
    };
    const session = createModelSession({ document });
    const expression =
      'contract.quantity * size(payments.filter(p, p.paid_minor_units > 0))';
    session.mutate((draft) =>
      setFieldSourceMutator(
        draft,
        'contract.procurement',
        'total_minor_units',
        { kind: 'derived', expression },
      ),
    );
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
      session.mutate((draft) =>
        setFieldSourceMutator(draft, 'contract.procurement', 'quantity', {
          kind: 'request-input',
        }),
      ),
    ).toThrow('履约请求');
    for (const expression of ['self.missing', '42', 'self.total_minor_units']) {
      expect(() =>
        session.mutate((draft) =>
          setFieldSourceMutator(draft, 'contract.procurement', 'quantity', {
            kind: 'derived',
            expression,
          }),
        ),
      ).toThrow();
    }
    expect(session.canUndo()).toBe(false);
    expect(session.getDocument()).toBe(document);
  });
});
