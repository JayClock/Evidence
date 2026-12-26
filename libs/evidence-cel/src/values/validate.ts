import {
  DOMAIN_ID_PATTERN,
  EntityIdSchema,
  isCelDurationText,
  isExactIntegerValue,
  isRecord,
  isTimestampText,
} from '@evidence/schema';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The value CEL's double type can consume, or the corresponding input error. */
export function readFloatingPoint(value: unknown): number | string {
  if (typeof value === 'number')
    return Number.isFinite(value) ? value : 'must be finite';
  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return 'must be numeric or a decimal string';
}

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
      return isExactIntegerValue(value, false)
        ? null
        : 'must be an integer (safe number or exact int64 decimal string)';
    case 'uint':
      return isExactIntegerValue(value, true)
        ? null
        : 'must be a non-negative integer (safe number or exact uint64 decimal string)';
    case 'double':
    case 'decimal': {
      const result = readFloatingPoint(value);
      return typeof result === 'string' ? result : null;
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
      return isCelDurationText(value) ? null : 'must be a CEL duration string';
    case 'id':
      return typeof value === 'string' &&
        (DOMAIN_ID_PATTERN.test(value) ||
          EntityIdSchema.safeParse(value).success)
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
