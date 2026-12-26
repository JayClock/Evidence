import { z } from 'zod';

/** JSON shapes shared by authored Story samples and HTTP values. */
export const JSON_VALUE_SCHEMAS = {
  bool: z.boolean(),
  double: z.number(),
  decimal: z.number(),
  money: z.strictObject({
    minorUnits: z.number().int(),
    currency: z.string().min(1),
  }),
  string: z.string(),
  bytes: z.string(),
  id: z.string(),
  enum: z.string(),
  list: z.array(z.unknown()),
  map: z.record(z.string(), z.unknown()),
  // A required dynamic field accepts any JSON value, but must still be present.
  dynamic: z.unknown().refine((value) => value !== undefined),
};
