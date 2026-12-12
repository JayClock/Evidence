import { z } from 'zod';
import type { ValueType } from './valueTypes.js';

export const HTTP_VALUE_SCHEMAS = {
  bool: z.boolean(),
  int: z
    .number()
    .int()
    .min(Number.MIN_SAFE_INTEGER)
    .max(Number.MAX_SAFE_INTEGER),
  uint: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  double: z.number(),
  decimal: z.number(),
  money: z.strictObject({
    minorUnits: z.number().int(),
    currency: z.string().min(1),
  }),
  string: z.string(),
  bytes: z.string(),
  timestamp: z.string(),
  date: z.string(),
  duration: z.string(),
  id: z.string(),
  enum: z.string(),
  list: z.array(z.unknown()),
  map: z.record(z.string(), z.unknown()),
  // A required dynamic field accepts any JSON value, but must still be present.
  dynamic: z.unknown().refine((value) => value !== undefined),
} satisfies Record<ValueType, z.ZodType>;
