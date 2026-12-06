import { equalJsonData, isTimestampText, normalizeJsonValue } from './json.js';

describe('JSON and timestamp primitives', () => {
  describe('isTimestampText', () => {
    it.each([
      '2026-01-15T12:30:00Z',
      '2026-01-15t12:30:00z',
      '2026-01-15T12:30:00.123Z',
      '2026-01-15T20:30:00+08:00',
      '2026-01-15T04:30:00-08:00',
    ])('accepts valid RFC 3339 timestamp %s', (value) => {
      expect(isTimestampText(value)).toBe(true);
    });

    it.each([
      '2026-01-15T12:30:00',
      '2026-01-15',
      '2026-13-01T00:00:00Z',
      '2026-02-29T00:00:00Z',
      '2026-01-15T12:30Z',
      '2026-01-15T12:30:00+24:00',
      'not-a-timestamp',
      '',
      null,
      undefined,
      1768480200000,
      {},
    ])('rejects invalid timestamp value %p', (value) => {
      expect(isTimestampText(value)).toBe(false);
    });
  });

  describe('normalizeJsonValue', () => {
    it('normalizes RFC 3339 timestamps to UTC second precision', () => {
      expect(normalizeJsonValue('2026-01-15T20:30:45.999+08:00')).toBe(
        '2026-01-15T12:30:45Z',
      );
      expect(normalizeJsonValue('2026-01-15T12:30:45Z')).toBe(
        '2026-01-15T12:30:45Z',
      );
      expect(normalizeJsonValue('plain text')).toBe('plain text');
    });

    it('converts non-finite numbers to strings while keeping finite numbers', () => {
      expect(normalizeJsonValue(42)).toBe(42);
      expect(normalizeJsonValue(Number.NaN)).toBe('NaN');
      expect(normalizeJsonValue(Number.POSITIVE_INFINITY)).toBe('Infinity');
      expect(normalizeJsonValue(Number.NEGATIVE_INFINITY)).toBe('-Infinity');
    });

    it('normalizes nested arrays and objects recursively', () => {
      expect(
        normalizeJsonValue({
          createdAt: '2026-01-15T08:00:00+08:00',
          items: [
            '2026-01-15T00:00:00.500Z',
            { count: 2, overflow: Number.POSITIVE_INFINITY },
          ],
        }),
      ).toEqual({
        createdAt: '2026-01-15T00:00:00Z',
        items: ['2026-01-15T00:00:00Z', { count: 2, overflow: 'Infinity' }],
      });
    });
  });

  it('compares JSON keys as data, preserving array order', () => {
    const wrapped = { __wrapped__: true, value: ['a', 'b'] };
    expect(
      equalJsonData(
        { nested: wrapped },
        {
          nested: { value: ['a', 'b'], __wrapped__: true },
        },
      ),
    ).toBe(true);
    expect(
      equalJsonData(wrapped, { __wrapped__: true, value: ['b', 'a'] }),
    ).toBe(false);
    expect(equalJsonData(wrapped, { value: ['a', 'b'] })).toBe(false);
  });
});
