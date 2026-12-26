import { z } from 'zod';

const identifier = z.string().trim().min(1).max(512);

export const implementationAudienceSchema = z.enum([
  'full',
  'frontend',
  'backend',
  'testing',
]);

export const implementationQuerySchema = z.strictObject({
  target: z.union([
    z.strictObject({ sliceKey: identifier }),
    z.strictObject({ operationId: identifier }),
    z.strictObject({ obligationId: identifier }),
    z.strictObject({ flowId: identifier, occurrenceId: identifier }),
    z.strictObject({
      method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
      path: z.string().startsWith('/').max(32768),
    }),
  ]),
  audience: implementationAudienceSchema.optional(),
});

export type ImplementationQuery = z.infer<typeof implementationQuerySchema>;
