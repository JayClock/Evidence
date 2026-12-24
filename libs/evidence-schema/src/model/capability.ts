import { z } from 'zod';
import {
  AttributeNameSchema,
  EntityIdSchema,
} from '../primitives/identifiers.js';
import { ValueTypeSchema } from '../primitives/valueTypes.js';
import { DYNAMIC_PROBLEM_CONTRACTS } from '../protocol/problem.js';

export const CapabilityIdempotencySchema = z.enum([
  'none',
  'natural-key',
  'idempotency-key',
]);
export const CapabilityFieldSchema = z
  .object({
    name: AttributeNameSchema,
    label: z.string().min(1),
    valueType: ValueTypeSchema,
    required: z.boolean().default(true),
    meaning: z.string().min(1),
  })
  .strict();
export const CapabilityErrorCodeSchema = z.string().regex(/^[A-Z][A-Z0-9_]*$/);
export const CapabilityErrorSchema = z
  .object({
    code: CapabilityErrorCodeSchema,
    label: z.string().min(1),
    httpStatus: z.union(
      DYNAMIC_PROBLEM_CONTRACTS['capability.rejected'].allowedStatuses.map(
        (status) => z.literal(status),
      ),
    ),
    retryable: z.boolean().default(false),
  })
  .strict();
export const CapabilityOperationSchema = z
  .object({
    name: AttributeNameSchema,
    label: z.string().min(1),
    description: z.string().min(1),
    inputs: z.array(CapabilityFieldSchema),
    outputs: z.array(CapabilityFieldSchema).min(1),
    errors: z.array(CapabilityErrorSchema).default([]),
    idempotency: CapabilityIdempotencySchema.optional(),
    storyStateChanges: z
      .array(
        z.strictObject({
          entityRef: EntityIdSchema,
          field: AttributeNameSchema,
          instanceIdOutput: AttributeNameSchema,
          beforeOutput: AttributeNameSchema,
          afterOutput: AttributeNameSchema,
        }),
      )
      .min(1)
      .optional()
      .describe(
        '可选演练观测绑定：三项输出分别证明同一业务对象实例的 ID、该字段的变化前值与变化后值。不根据余额公式或字段名称补值。',
      ),
  })
  .strict();
export type CapabilityOperationAST = z.infer<typeof CapabilityOperationSchema>;
