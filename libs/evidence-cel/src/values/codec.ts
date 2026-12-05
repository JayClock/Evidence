import type { ValueType } from '@evidence-poc/evidence-schema';
import { Duration, UnsignedInt, parse } from '@marcbachmann/cel-js/evaluator';

/** CEL types at the model's JSON evaluation boundary. */
export const CEL_TYPE_NAMES: Record<ValueType, string> = {
  bool: 'bool',
  int: 'int',
  uint: 'uint',
  double: 'double',
  decimal: 'double',
  string: 'string',
  bytes: 'string',
  timestamp: 'google.protobuf.Timestamp',
  duration: 'google.protobuf.Duration',
  date: 'string',
  money: 'map',
  enum: 'string',
  id: 'string',
  list: 'list',
  map: 'map',
  dynamic: 'dyn',
};

const parseDuration = parse('duration(value)');

/** Converts a validated JSON value into the runtime representation CEL expects. */
export const typedToCel = (value: unknown, type: string): unknown => {
  if (type === 'timestamp')
    return typeof value === 'string' ? new Date(value) : value;
  if (type === 'duration') return parseDuration({ value });
  if (type === 'int') return BigInt(value as number | string | bigint);
  if (type === 'uint')
    return new UnsignedInt(BigInt(value as number | string | bigint));
  if (['double', 'decimal'].includes(type))
    return typeof value === 'number' ? value : Number(value);
  return value;
};

/** JSON boundary: safe integers stay numbers; wider integers stay exact strings. */
export const celValueToJson = (value: unknown): unknown => {
  if (value instanceof Date) return `${value.toISOString().slice(0, 19)}Z`;
  if (value instanceof Duration) return value.toString();
  if (value instanceof UnsignedInt) return celValueToJson(value.value);
  if (typeof value === 'bigint') {
    return value >= BigInt(Number.MIN_SAFE_INTEGER) &&
      value <= BigInt(Number.MAX_SAFE_INTEGER)
      ? Number(value)
      : value.toString();
  }
  if (Array.isArray(value)) return value.map(celValueToJson);
  if (value instanceof Map) {
    return Object.fromEntries(
      [...value].map(([key, item]) => [String(key), celValueToJson(item)]),
    );
  }
  if (value instanceof Uint8Array) {
    return btoa(
      Array.from(value, (byte) => String.fromCharCode(byte)).join(''),
    );
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, celValueToJson(item)]),
    );
  }
  return value;
};
