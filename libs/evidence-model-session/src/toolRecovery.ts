import { z } from 'zod';

const targetSchema = z.object({
  kind: z.enum([
    'relationship',
    'story',
    'journey',
    'flow',
    'entity',
    'context',
    'rule',
    'argument',
    'operation',
  ]),
  reference: z.string().optional(),
  path: z
    .array(z.union([z.string(), z.int().nonnegative()]))
    .readonly()
    .optional(),
});

export type ToolFailureTarget = z.infer<typeof targetSchema>;

export const ToolFailureSchema = z.object({
  code: z.string(),
  reason: z.enum([
    'not_found',
    'ambiguous',
    'invalid_endpoint',
    'invalid_arguments',
    'review_required',
    'temporary_failure',
    'cancelled',
    'unknown',
  ]),
  operation: z.string(),
  message: z.string(),
  target: targetSchema.optional(),
  actions: z.array(
    z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('lookup'),
        tool: z.string(),
        arguments: z.record(z.string(), z.json()),
        instruction: z.string(),
      }),
      z.object({
        kind: z.enum([
          'correct_arguments',
          'request_review',
          'retry_later',
          'stop',
        ]),
        instruction: z.string(),
      }),
    ]),
  ),
});

export type ToolFailure = z.infer<typeof ToolFailureSchema>;
