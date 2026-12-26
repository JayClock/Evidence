import { describe, expect, it } from 'vitest';
import { isDomainId } from '@evidence/schema';
import { uniqueId } from './uniqueId.js';

describe('uniqueId', () => {
  it('reserves each ID and adds a suffix on collision', () => {
    const taken = new Set<string>();
    const ids = Array.from({ length: 3 }, () =>
      uniqueId('confirmation', 'Payment Received', taken),
    );

    expect(ids).toEqual([
      'confirmation.payment-received',
      'confirmation.payment-received-2',
      'confirmation.payment-received-3',
    ]);
    expect([...taken]).toEqual(ids);
    expect(ids.every(isDomainId)).toBe(true);
  });

  it.each([
    ['123 Payment', undefined, 'confirmation.n-123-payment'],
    ['支付确认', 'row-3', 'confirmation.row-3'],
    ['支付确认', undefined, 'confirmation.n2'],
  ])('allocates an ID for %s with fallback %s', (label, fallback, expected) => {
    const taken = new Set(['confirmation.existing']);
    const id = uniqueId('confirmation', label, taken, fallback);

    expect(id).toBe(expected);
    expect(isDomainId(id)).toBe(true);
    expect(taken.has(id)).toBe(true);
  });
});
