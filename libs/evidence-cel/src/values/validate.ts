import { parse } from '@marcbachmann/cel-js';

import {
  DOMAIN_ID_PATTERN,
  isTimestampText,
} from '@evidence-poc/evidence-schema';

/** Typed-value rules for compile-time example evaluation. */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const durationExpression = parse('duration(value)');
const INTEGER_TEXT_PATTERN = /^(?:0|-?[1-9][0-9]*)$/;

/** JSON integers use safe numbers or exact decimal strings within CEL's 64 bits. */
const isIntegerValue = (value: unknown, unsigned: boolean): boolean => {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) return false;
  } else if (typeof value !== 'string' || !INTEGER_TEXT_PATTERN.test(value)) {
    return false;
  }
  const integer = BigInt(value);
  return unsigned
    ? integer >= 0n && integer <= 18446744073709551615n
    : integer >= -9223372036854775808n && integer <= 9223372036854775807n;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Returns the reason `value` does not satisfy `valueType`, or null when it does.
 *
 * `dynamic` and unknown value types accept anything: only the declared FM types
 * carry a rule.
 */
export const validateTypedValue = (
  value: unknown,
  valueType: string,
): string | null => {
  switch (valueType) {
    case 'bool':
      return typeof value === 'boolean' ? null : 'must be a boolean';
    case 'int':
      return isIntegerValue(value, false)
        ? null
        : 'must be an integer (safe number or exact int64 decimal string)';
    case 'uint':
      return isIntegerValue(value, true)
        ? null
        : 'must be a non-negative integer (safe number or exact uint64 decimal string)';
    case 'double':
    case 'decimal': {
      if (typeof value === 'number') {
        return Number.isFinite(value) ? null : 'must be finite';
      }
      if (typeof value === 'string' && value.trim() !== '') {
        return Number.isFinite(Number(value))
          ? null
          : 'must be numeric or a decimal string';
      }

      return 'must be numeric or a decimal string';
    }
    case 'string':
    case 'bytes':
    case 'enum':
      return typeof value === 'string' ? null : 'must be a string';
    case 'timestamp':
      return isTimestampText(value) ? null : 'must be an RFC 3339 timestamp';
    case 'date':
      return typeof value === 'string' && ISO_DATE_PATTERN.test(value)
        ? null
        : 'must be an ISO date';
    case 'duration':
      if (typeof value === 'string') {
        try {
          durationExpression({ value });
          return null;
        } catch {
          // CEL is the authority on supported duration units and precision.
        }
      }
      return 'must be a CEL duration string';
    case 'id':
      return typeof value === 'string' && DOMAIN_ID_PATTERN.test(value)
        ? null
        : 'must be a stable FM id';
    case 'list':
      return Array.isArray(value) ? null : 'must be a list';
    case 'map':
      return isRecord(value) ? null : 'must be an object';
    case 'money': {
      if (!isRecord(value)) {
        return 'must be an object with minorUnits and currency';
      }
      if (
        typeof value['minorUnits'] !== 'number' ||
        !Number.isInteger(value['minorUnits'])
      ) {
        return 'minorUnits must be an integer';
      }
      if (
        typeof value['currency'] !== 'string' ||
        value['currency'].length === 0
      ) {
        return 'currency must be a non-empty string';
      }

      return null;
    }
    default:
      return null;
  }
};
