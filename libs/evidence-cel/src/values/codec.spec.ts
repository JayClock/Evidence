import { VALUE_TYPE_NAMES } from '@evidence/schema';
import { Duration, UnsignedInt } from '@marcbachmann/cel-js/evaluator';

import { evaluateCelExpression } from '../engine/evaluator.js';
import { CEL_TYPE_NAMES, celValueToJson, prepareTypedValue } from './codec.js';

const at = (iso: string): Date => new Date(iso);

describe('CEL_TYPE_NAMES', () => {
  it('defines a CEL type mapping for every schema ValueType', () => {
    for (const valueType of VALUE_TYPE_NAMES) {
      expect(CEL_TYPE_NAMES[valueType]).toBeTypeOf('string');
      expect(CEL_TYPE_NAMES[valueType].length).toBeGreaterThan(0);
    }
    expect(CEL_TYPE_NAMES.timestamp).toBe('google.protobuf.Timestamp');
    expect(CEL_TYPE_NAMES.duration).toBe('google.protobuf.Duration');
    expect(CEL_TYPE_NAMES.decimal).toBe('double');
    expect(CEL_TYPE_NAMES.dynamic).toBe('dyn');
  });
});

it('prepares native CEL values from typed JSON', () => {
  const ts = prepareTypedValue(
    '2025-01-01T08:00:00+08:00',
    'timestamp',
    'time',
  );
  expect(ts).toEqual(at('2025-01-01T00:00:00.000Z'));

  const duration = prepareTypedValue('1.5s', 'duration', 'elapsed');
  expect(duration).toBeInstanceOf(Duration);
  expect(celValueToJson(duration)).toBe('1.5s');

  expect(prepareTypedValue('9223372036854775807', 'int', 'delta')).toBe(
    9223372036854775807n,
  );
  const count = prepareTypedValue('18446744073709551615', 'uint', 'count');
  expect(count).toBeInstanceOf(UnsignedInt);
  expect((count as UnsignedInt).value).toBe(18446744073709551615n);

  expect(prepareTypedValue('12.5', 'decimal', 'amount')).toBe(12.5);
  expect(prepareTypedValue(3.25, 'double', 'rate')).toBe(3.25);
  expect(prepareTypedValue('hello', 'string', 'greeting')).toBe('hello');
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
    expect(celValueToJson(evaluateCelExpression('duration("-1ns")', {}))).toBe(
      '-0.000000001s',
    );
    expect(
      celValueToJson(
        evaluateCelExpression('duration("1ns") - duration("2ns")', {}),
      ),
    ).toBe('-0.000000001s');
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
