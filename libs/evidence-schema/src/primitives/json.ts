import isEqualWith from 'lodash-es/isEqualWith.js';
import { z } from 'zod';

/** JSON facts can arrive over IPC without having passed through JSON.parse.
 * Check ancestors (not a global seen set): aliases are valid, cycles are not.
 * A recursive Zod lazy schema would overflow on such cycles before reporting.
 */
export const isJsonValue = (
  value: unknown,
  ancestors = new Set<object>(),
): boolean => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || ancestors.has(value)) return false;
  if (
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) !== Object.prototype &&
    Object.getPrototypeOf(value) !== null
  )
    return false;
  ancestors.add(value);
  const valid = Object.values(value).every((child) =>
    isJsonValue(child, ancestors),
  );
  ancestors.delete(value);
  return valid;
};

export const JsonObjectSchema = z
  .unknown()
  .refine(
    (value): value is Record<string, unknown> =>
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      isJsonValue(value),
    'must be a JSON object containing only finite, acyclic JSON values',
  )
  .meta({ type: 'object' });

// Zod permits a timestamp with only hour and minute; FM requires seconds.
export const TimestampSchema = z.iso
  .datetime({ offset: true })
  .regex(/T\d{2}:\d{2}:\d{2}/, 'timestamp must include seconds');

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasWrapperMarker = (value: unknown) =>
  isRecord(value) && Object.hasOwn(value, '__wrapped__');
const sortedEntries = (value: Record<string, unknown>) =>
  Object.keys(value)
    .sort()
    .map((key) => [key, value[key]]);

/** Deep equality for JSON data. A user-supplied key is never a Lodash wrapper. */
export const equalJsonData = (left: unknown, right: unknown): boolean =>
  isEqualWith(left, right, (a: unknown, b: unknown) => {
    if (!hasWrapperMarker(a) && !hasWrapperMarker(b)) return undefined;
    // Lodash would otherwise interpret the marker as its own and call value().
    return (
      isRecord(a) &&
      isRecord(b) &&
      equalJsonData(sortedEntries(a), sortedEntries(b))
    );
  });

/** True when `value` is an RFC 3339 timestamp with an explicit offset. */
export const isTimestampText = (value: unknown): value is string =>
  typeof value === 'string' &&
  TimestampSchema.safeParse(value.toUpperCase()).success;

const toUtcSeconds = (text: string): string | null => {
  if (!isTimestampText(text)) {
    return null;
  }

  const iso = new Date(text).toISOString();

  return `${iso.slice(0, 19)}Z`;
};

/**
 * Normalizes a JSON value the way the reports print it: UTC timestamps become
 * `...Z`, a whole double prints as an integer, and containers stay JSON.
 */
export const normalizeJsonValue = (value: unknown): unknown => {
  if (typeof value === 'string') {
    const normalized = toUtcSeconds(value);

    return normalized ?? value;
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeJsonValue(item));
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        normalizeJsonValue(item),
      ]),
    );
  }

  return value;
};
