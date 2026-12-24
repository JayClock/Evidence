import { createEmptyDomainModel, type RuleAST } from '@evidence/schema';

import { analyzeRule } from './ruleTypeCheck.js';

const REQUEST_ID = '186b3e07-8be8-5cea-ad93-f899c416d066';
const CONFIRMATION_ID = '6f95bdde-3c9e-530c-a110-0eb3b699638a';
const CONTEXT_ID = '5dd237a9-522f-5abd-aa26-5faf5610fba9';

const model = createEmptyDomainModel({
  id: 'type-check-demo',
  name: 'Type Check Demo',
  entryContextRefs: [],
});

model.entities.push(
  {
    type: 'entity',
    id: REQUEST_ID,
    key: 'request.payment',
    category: 'evidence',
    kind: 'fulfillment_request',
    contextRef: CONTEXT_ID,
    name: 'PaymentRequest',
    label: '支付申请',
    attributes: [
      {
        name: 'amount',
        label: 'Amount',
        meaning: 'Quantity times unit price',
        valueType: 'decimal',
        required: false,
      },
      {
        name: 'quantity',
        label: 'Quantity',
        meaning: 'Quantity',
        valueType: 'int',
        required: false,
      },
      {
        name: 'unit_price',
        label: 'Unit Price',
        meaning: 'Unit Price',
        valueType: 'decimal',
        required: false,
      },
      {
        name: 'expired_at',
        timeRole: 'deadline',
        label: 'Expired At',
        meaning: 'Expired At',
        valueType: 'timestamp',
        required: true,
      },
    ],
  },
  {
    type: 'entity',
    id: CONFIRMATION_ID,
    key: 'confirmation.payment',
    category: 'evidence',
    kind: 'fulfillment_confirmation',
    contextRef: CONTEXT_ID,
    name: 'PaymentConfirmation',
    label: '支付确认',
    attributes: [
      {
        name: 'confirmed_at',
        timeRole: 'occurrence',
        label: 'Confirmed At',
        meaning: 'Confirmed At',
        valueType: 'timestamp',
        required: true,
      },
    ],
  },
);

const common = {
  type: 'rule',
  id: 'rule.demo',
  label: 'Demo',
  description: 'Demo',
  contextRef: CONTEXT_ID,
} as const;
const baseRule: RuleAST = {
  ...common,
  kind: 'derivation',
  target: { entityRef: REQUEST_ID, attribute: 'amount' },
  bindings: {
    request: { ref: REQUEST_ID },
  },
  expression: 'double(request.quantity) * request.unit_price',
  resultType: 'decimal',
};

describe('analyzeRule', () => {
  it('checks integer sums over bound fields and mapped collections', () => {
    const sum = {
      ...baseRule,
      bindings: { items: { ref: REQUEST_ID, cardinality: 'many' } },
      expression: 'items.map(i, i.quantity).sum()',
      resultType: 'int',
    } as const;
    expect(analyzeRule(model, sum)).toBeUndefined();
    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: '[request.quantity, 1].sum()',
        resultType: 'int',
      }),
    ).toBeUndefined();
    expect(analyzeRule(model, { ...sum, resultType: 'bool' })).toContain(
      'CEL returns int',
    );
  });

  it('accepts valid entity bindings, timestamps, and collection macros', () => {
    expect(analyzeRule(model, baseRule)).toBeUndefined();
    expect(
      analyzeRule(model, {
        ...common,
        kind: 'breach',
        trigger: { event: 'on_deadline', subjectRef: REQUEST_ID },
        bindings: {
          request: { ref: REQUEST_ID },
          confirmations: { ref: CONFIRMATION_ID, cardinality: 'many' },
          now: { type: 'timestamp' },
        },
        expression:
          'now > request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
        resultType: 'bool',
      }),
    ).toBeUndefined();
  });

  it('allows int/uint promotion to decimal/double and entity results for map', () => {
    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: 'request.quantity',
        resultType: 'decimal',
      }),
    ).toBeUndefined();
    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: 'request',
        resultType: 'map',
      }),
    ).toBeUndefined();
  });

  it('supports presence and null checks on modeled entity bindings', () => {
    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: 'request == null || "quantity" in request',
        resultType: 'bool',
      }),
    ).toBeUndefined();
  });

  it('reports unknown entities, invalid CEL syntax/attributes, and result type mismatches', () => {
    expect(
      analyzeRule(model, {
        ...baseRule,
        bindings: { missing: { ref: '00000000-0000-5000-8000-000000000000' } },
      }),
    ).toBe(
      "Unknown entity '00000000-0000-5000-8000-000000000000' for 'missing'.",
    );

    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: 'request.unknown_field',
      }),
    ).toBeTypeOf('string');

    expect(
      analyzeRule(model, {
        ...baseRule,
        expression: 'request.quantity > 0',
        resultType: 'decimal',
      }),
    ).toBe('CEL returns bool, expected decimal.');
  });
});
