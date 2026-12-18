import { randomUUID } from 'node:crypto';
import { createEmptyDomainModel } from '@evidence/schema';
import { expect, it } from 'vitest';
import { receiptConversionIssues } from './receiptConversion.js';

const expected = {
  roleKey: 'role.bank-gateway',
  supportingKey: 'evidence.bank-receipt',
  anchorKey: 'evidence.reconciliation',
  supportingField: 'amount_yuan',
  referenceField: 'paid_yuan',
  derivedField: 'paid_cents',
};

function sample() {
  const document = createEmptyDomainModel();
  const gateway = randomUUID(),
    receipt = randomUUID(),
    statement = randomUUID();
  const base = {
    type: 'entity',
    contextRef: randomUUID(),
    name: 'Bank',
    label: '银行',
  } as const;
  const output = {
    name: 'amount_yuan',
    valueType: 'int' as const,
    label: '实收金额',
    meaning: '元',
    required: true,
  };
  const source = {
    kind: 'capability-output' as const,
    roleRef: gateway,
    operation: 'read_receipt',
    output: output.name,
  };
  const reference = {
    kind: 'reference' as const,
    entityRef: receipt,
    attribute: output.name,
  };
  const yuan = {
    ...output,
    name: 'paid_yuan',
    source: reference,
    keyData: true,
  };
  const cents = {
    ...output,
    name: 'paid_cents',
    derivedByRuleRef: 'rule.convert',
    keyData: true,
  };
  document.entities.push(
    {
      ...base,
      id: gateway,
      key: expected.roleKey,
      category: 'role',
      kind: 'third_party',
      capabilities: [
        {
          name: 'read_receipt',
          label: '查询',
          description: '查询到账回执',
          inputs: [],
          outputs: [output],
          errors: [],
        },
      ],
    },
    {
      ...base,
      id: receipt,
      key: expected.supportingKey,
      category: 'evidence',
      kind: 'other_evidence',
      attributes: [{ ...output, source }],
    },
    {
      ...base,
      id: statement,
      key: expected.anchorKey,
      category: 'evidence',
      kind: 'other_evidence',
      attributes: [yuan, cents],
    },
  );
  const rule = {
    type: 'rule' as const,
    kind: 'derivation' as const,
    id: cents.derivedByRuleRef,
    contextRef: base.contextRef,
    label: '元转分',
    description: '实收元转分',
    resultType: 'int' as const,
    target: { entityRef: statement, attribute: cents.name },
    bindings: { input: { ref: receipt } },
    expression: 'input.amount_yuan * 100',
  };
  document.rules.push(rule);
  return {
    check: () => receiptConversionIssues(document, expected),
    rule,
    statement,
    source,
    reference,
    yuan,
    cents,
    output,
  };
}

it('runs the conversion against either authorized amount binding', () => {
  const { check, rule, statement } = sample();
  expect(check()).toEqual([]);
  rule.bindings.input.ref = statement;
  expect(check()).not.toEqual([]);
  rule.expression = '100 * input.paid_yuan';
  expect(check()).toEqual([]);
});

it.each([
  'input.amount_yuan * 10',
  '100',
  'input.amount_yuan + 99',
  'input.amount_yuan * 100 + 1',
])('rejects incorrect conversion %s', (expression) => {
  const { check, rule } = sample();
  rule.expression = expression;
  expect(check()).not.toEqual([]);
});

it.each(['source', 'output', 'reference', 'yuan', 'cents', 'target'] as const)(
  'rejects a broken %s contract',
  (part) => {
    const { check, rule, source, output, reference, yuan, cents } = sample();
    if (part === 'source') source.operation = 'read_estimate';
    if (part === 'output') output.name = 'expected_yuan';
    if (part === 'reference') reference.attribute = 'expected_yuan';
    if (part === 'yuan') yuan.required = false;
    if (part === 'cents') cents.keyData = false;
    if (part === 'target') rule.target.attribute = 'other_cents';
    expect(check()).not.toEqual([]);
  },
);
