import { describe, expect, it } from 'vitest';

import {
  ATTRIBUTE_NAME_PATTERN,
  CEL_VARIABLE_PATTERN,
  DOMAIN_ID_PATTERN,
  MODEL_VERSION_PATTERN,
  isAttributeName,
  isCelVariableName,
  isDomainId,
  isModelVersion,
  uniqueId,
} from '../index.js';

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

describe('id grammar', () => {
  it.each([
    'request.payment',
    'b42f9151-623d-5450-b4a0-8d9713d923bf',
    'role.buyer',
    'contract',
    'a1',
    'a.b.c-1',
  ])('accepts %s as a domain id', (value) => {
    expect(DOMAIN_ID_PATTERN.test(value)).toBe(true);
    expect(isDomainId(value)).toBe(true);
  });

  it.each([
    'Request.Payment',
    '1request',
    '-request',
    'request..payment',
    'request.payment-',
    '',
    'request payment',
  ])('rejects %s as a domain id', (value) => {
    expect(isDomainId(value)).toBe(false);
  });

  it('rejects non-string ids', () => {
    expect(isDomainId(undefined)).toBe(false);
    expect(isDomainId(42)).toBe(false);
    expect(isDomainId({ id: 'request.payment' })).toBe(false);
  });

  it.each(['confirmed_at', 'total_minor_units', 'name', 'a1_b2'])(
    'accepts %s as an attribute name',
    (value) => {
      expect(ATTRIBUTE_NAME_PATTERN.test(value)).toBe(true);
      expect(isAttributeName(value)).toBe(true);
    },
  );

  it.each([
    'confirmedAt',
    'Confirmed_at',
    'confirmedat_',
    '_confirmed_at',
    'a.b',
  ])('rejects %s as an attribute name', (value) => {
    expect(isAttributeName(value)).toBe(false);
  });

  it('accepts semantic versions with prerelease metadata', () => {
    expect(isModelVersion('1.0.0')).toBe(true);
    expect(isModelVersion('1.1.0-rc.1')).toBe(true);
    expect(isModelVersion('0.0.1+build.7')).toBe(true);
  });

  it('rejects malformed model versions', () => {
    expect(MODEL_VERSION_PATTERN.test('1.0')).toBe(false);
    expect(isModelVersion('v1.0.0')).toBe(false);
    expect(isModelVersion(undefined)).toBe(false);
  });

  it.each(['request', 'confirmations', '_now', 'a1'])(
    'accepts %s as a CEL alias',
    (value) => {
      expect(CEL_VARIABLE_PATTERN.test(value)).toBe(true);
      expect(isCelVariableName(value)).toBe(true);
    },
  );

  it.each(['1request', 'request-number', 'request number', ''])(
    'rejects %s as a CEL alias',
    (value) => {
      expect(isCelVariableName(value)).toBe(false);
    },
  );
});
