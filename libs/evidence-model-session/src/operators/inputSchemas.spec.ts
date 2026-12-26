import { describe, expect, it } from 'vitest';
import { RoleifyConfirmationIntentSchema } from './inputSchemas.js';

describe('RoleifyConfirmationIntentSchema', () => {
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
