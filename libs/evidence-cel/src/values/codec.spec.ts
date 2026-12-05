import { VALUE_TYPES } from '@evidence-poc/evidence-schema';
import { Duration, UnsignedInt } from '@marcbachmann/cel-js/evaluator';

import { evaluateCelExpression } from '../engine/evaluator.js';
import { CEL_TYPE_NAMES, celValueToJson, typedToCel } from './codec.js';

const at = (iso: string): Date => new Date(iso);

describe('CEL_TYPE_NAMES', () => {
  it('defines a CEL type mapping for every schema ValueType', () => {
    for (const valueType of VALUE_TYPES) {
      expect(CEL_TYPE_NAMES[valueType]).toBeTypeOf('string');
      expect(CEL_TYPE_NAMES[valueType].length).toBeGreaterThan(0);
    }
    expect(CEL_TYPE_NAMES.timestamp).toBe('google.protobuf.Timestamp');
    expect(CEL_TYPE_NAMES.duration).toBe('google.protobuf.Duration');
    expect(CEL_TYPE_NAMES.decimal).toBe('double');
    expect(CEL_TYPE_NAMES.dynamic).toBe('dyn');
  });
});

describe('typedToCel', () => {
  it('converts timestamp, duration, int, uint, and floating-point values', () => {
    const ts = typedToCel('2025-01-01T08:00:00+08:00', 'timestamp');
    expect(ts).toBeInstanceOf(Date);
    expect((ts as Date).toISOString()).toBe('2025-01-01T00:00:00.000Z');
    expect(typedToCel(ts, 'timestamp')).toBe(ts);

    const dur = typedToCel('1.5s', 'duration');
    expect(dur).toBeInstanceOf(Duration);
    expect((dur as Duration).toString()).toBe('1.5s');

    expect(typedToCel('9223372036854775807', 'int')).toBe(
      9223372036854775807n,
    );
    const uintVal = typedToCel('18446744073709551615', 'uint');
    expect(uintVal).toBeInstanceOf(UnsignedInt);
    expect((uintVal as UnsignedInt).value).toBe(18446744073709551615n);

    expect(typedToCel('12.5', 'decimal')).toBe(12.5);
    expect(typedToCel(3.25, 'double')).toBe(3.25);
    expect(typedToCel('hello', 'string')).toBe('hello');
  });
});

describe('celValueToJson', () => {
  it('normalizes native timestamps and preserves fractional duration precision', () => {
    expect(celValueToJson(at('2025-01-01T08:00:00+08:00'))).toBe(
      '2025-01-01T00:00:00Z',
    );
    expect(celValueToJson(new Duration(90n, 500_000_000))).toBe('90.5s');
    expect(
      celValueToJson(evaluateCelExpression('duration("0.000000001s")', {})),
    ).toBe('0.000000001s');
    expect(celValueToJson([at('2025-01-01T00:00:00.750Z')])).toEqual([
      '2025-01-01T00:00:00Z',
    ]);
  });

  it.each([
    [0n, 0],
    [1200n, 1200],
    [9007199254740991n, Number.MAX_SAFE_INTEGER],
    [-9007199254740991n, Number.MIN_SAFE_INTEGER],
    [9007199254740992n, '9007199254740992'],
    [-9007199254740992n, '-9007199254740992'],
    [1857392817294827136n, '1857392817294827136'],
  ])('normalizes integer %s without losing precision', (value, expected) => {
    expect(celValueToJson(value)).toBe(expected);
  });

  it('serializes native CEL bytes using the JSON base64 representation', () => {
    expect(celValueToJson(evaluateCelExpression('b"hello"', {}))).toBe(
      'aGVsbG8=',
    );
    expect(celValueToJson(new Uint8Array([0, 1, 255]))).toBe('AAH/');
  });

  it('normalizes uints and nested containers without leaking native classes or bigint', () => {
    expect(
      celValueToJson(evaluateCelExpression('18446744073709551615u', {})),
    ).toBe('18446744073709551615');
    const value = {
      nested: [
        1200n,
        new UnsignedInt(3n),
        {
          id: 1857392817294827136n,
          when: at('2025-06-01T00:00:00Z'),
        },
      ],
      map: new Map([['count', 2n]]),
    };
    expect(JSON.parse(JSON.stringify(celValueToJson(value)))).toEqual({
      nested: [
        1200,
        3,
        { id: '1857392817294827136', when: '2025-06-01T00:00:00Z' },
      ],
      map: { count: 2 },
    });
  });
});
