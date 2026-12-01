import { describe, expect, it } from 'vitest';
import {
  DomainCalculatorIntentSchema,
  FulfillmentPairIntentSchema,
  RoleifyConfirmationIntentSchema,
} from '../index.js';

const pair = {
  contextRef: 'context.procurement',
  request: {
    id: 'request.refund',
    name: 'Refund',
    label: '退款申请',
    responsibleRoleRef: 'role.buyer',
    window: '7 days',
  },
  confirmation: {
    id: 'confirmation.refund',
    name: 'Refunded',
    label: '退款确认',
    responsibleRoleRef: 'role.seller',
  },
  proof: { id: 'evidence.receipt', name: 'Receipt', label: '收据' },
};
const calculator = {
  host: {
    ref: 'request.payment',
    attribute: {
      name: 'total_amount',
      label: 'Total',
      meaning: 'computed from price',
      valueType: 'money',
    },
  },
  context: { id: 'context.pricing', name: 'Pricing', label: '计价' },
  calculator: {
    id: 'thing.calculator',
    name: 'Calculator',
    label: '计算器',
    role: 'calculator',
  },
  rule: {
    id: 'rule.price',
    label: 'Price',
    description: 'Price',
    expression: '1',
    resultType: 'money',
    alias: 'calculator',
  },
};

describe('shared operator schemas', () => {
  it('preserves optional fields without adding defaults', () => {
    expect(FulfillmentPairIntentSchema.parse(pair)).toEqual(pair);
    expect(DomainCalculatorIntentSchema.parse(calculator)).toEqual(calculator);
  });
  it.each([
    {
      ...calculator,
      host: {
        ...calculator.host,
        attribute: { ...calculator.host.attribute, name: 'camelCase' },
      },
    },
    {
      ...calculator,
      host: {
        ...calculator.host,
        attribute: { ...calculator.host.attribute, valueType: 'number' },
      },
    },
    {
      ...calculator,
      calculator: { ...calculator.calculator, role: 'invented' },
    },
    { ...calculator, rule: { ...calculator.rule, alias: 'not-a-variable' } },
    { ...calculator, bindings: { 'bad-alias': { ref: 'request.payment' } } },
  ])('rejects values outside the shared AST vocabulary', (input) => {
    expect(DomainCalculatorIntentSchema.safeParse(input).success).toBe(false);
  });
  it('uses an existing confirmation and a new or existing socket', () => {
    const base = {
      targetConfirmationRef: 'confirmation.payment',
      providerConfirmationRef: 'confirmation.wallet',
    };
    for (const socket of [
      {
        mode: 'create',
        id: 'role.payment',
        name: 'Payment Processing',
        label: '付款能力',
      },
      { mode: 'reuse', ref: 'role.payment' },
    ]) {
      expect(
        RoleifyConfirmationIntentSchema.parse({ ...base, socket }),
      ).toEqual({ ...base, socket });
      expect(
        RoleifyConfirmationIntentSchema.safeParse({
          ...base,
          socket,
          supporting: {},
        }).success,
      ).toBe(false);
    }
    expect(
      RoleifyConfirmationIntentSchema.safeParse({
        ...base,
        socket: { mode: 'reuse', label: '付款能力' },
      }).success,
    ).toBe(false);
  });
});
