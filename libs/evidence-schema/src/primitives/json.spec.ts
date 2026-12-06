import {
  isTimestampText,
  jsonValuesEqual,
  normalizeJsonValue,
} from './json.js';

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

  describe('jsonValuesEqual', () => {
    it('compares objects regardless of key insertion order', () => {
      expect(
        jsonValuesEqual(
          { a: 1, b: { x: true, y: 'ok' } },
          { b: { y: 'ok', x: true }, a: 1 },
        ),
      ).toBe(true);
    });

    it('treats arrays as order-sensitive', () => {
      expect(jsonValuesEqual([1, 2], [1, 2])).toBe(true);
      expect(jsonValuesEqual([1, 2], [2, 1])).toBe(false);
      expect(jsonValuesEqual([1], [1, 2])).toBe(false);
    });

    it('handles nested structures, primitives, null, and undefined boundaries', () => {
      expect(
        jsonValuesEqual(
          { items: [{ id: 'a', tags: ['x', 'y'] }], meta: null },
          { meta: null, items: [{ tags: ['x', 'y'], id: 'a' }] },
        ),
      ).toBe(true);
      expect(jsonValuesEqual(null, undefined)).toBe(false);
      expect(jsonValuesEqual(null, {})).toBe(false);
      expect(jsonValuesEqual([], {})).toBe(false);
      expect(jsonValuesEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    });
  });
});
