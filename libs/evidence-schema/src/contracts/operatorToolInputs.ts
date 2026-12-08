import { z } from 'zod';
import { EntityIdSchema, NamedEntitySchema } from '../model/entity.js';

export const RoleifyConfirmationIntentSchema = z
  .object({
    targetConfirmationRef: EntityIdSchema,
    providerConfirmationRef:
      EntityIdSchema.describe('另一合同中已有的履约确认。'),
    socket: z.discriminatedUnion('mode', [
      NamedEntitySchema.extend({ mode: z.literal('create') }).strict(),
      z.object({ mode: z.literal('reuse'), ref: EntityIdSchema }).strict(),
      z
        .object({ mode: z.literal('auto') })
        .strict()
        .describe('复用提供方已扮演的同合同能力角色，或按需创建。'),
    ]),
  })
  .strict();
export type RoleifyConfirmationIntent = z.infer<
  typeof RoleifyConfirmationIntentSchema
>;
