import { z } from 'zod';
import { JSON_VALUE_SCHEMAS } from './jsonValueSchemas.js';
import type { ValueType } from './valueTypes.js';

export const HTTP_VALUE_SCHEMAS = {
  ...JSON_VALUE_SCHEMAS,
  // Zod checks safe integer transport at runtime. Only business bounds belong in JSON Schema.
  int: z.number().int(),
  uint: z.number().int().min(0),
  timestamp: z.string(),
  date: z.string(),
  duration: z.string(),
} satisfies Record<ValueType, z.ZodType>;
