import { describe, expect, it } from 'vitest';
import {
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
describe('shared operator schemas', () => {
  it('preserves optional fields without adding defaults', () => {
    expect(FulfillmentPairIntentSchema.parse(pair)).toEqual(pair);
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
