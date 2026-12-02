import { describe, expect, it } from 'vitest';
import {
  FulfillmentPairIntentSchema,
  RoleifyConfirmationIntentSchema,
} from '../index.js';

const pair = {
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  request: {
    key: 'request.refund',
    name: 'Refund',
    label: '退款申请',
    responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    window: '7 days',
  },
  confirmation: {
    key: 'confirmation.refund',
    name: 'Refunded',
    label: '退款确认',
    responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  },
  proof: { key: 'evidence.receipt', name: 'Receipt', label: '收据' },
};
describe('shared operator schemas', () => {
  it('preserves optional fields without adding defaults', () => {
    expect(FulfillmentPairIntentSchema.parse(pair)).toEqual(pair);
  });
  it('uses an existing confirmation and a new or existing socket', () => {
    const base = {
      targetConfirmationRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      providerConfirmationRef: 'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
    };
    for (const socket of [
      {
        mode: 'create',
        key: 'role.payment',
        name: 'Payment Processing',
        label: '付款能力',
      },
      { mode: 'reuse', ref: '46d414ae-7404-5c95-a943-4e770907e60a' },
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
