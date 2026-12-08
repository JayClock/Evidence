import { EntityIdSchema, EntityKeySchema } from '@evidence-poc/evidence-schema';
import { z } from 'zod';

export const nonEmptyText = z.string().trim().min(1, '请填写业务名称。');
export const renameEntityInput = z
  .object({
    entityId: EntityIdSchema,
    label: nonEmptyText.optional(),
    name: nonEmptyText.optional(),
    key: EntityKeySchema.optional(),
  })
  .strict();
export type RenameEntityInput = z.infer<typeof renameEntityInput>;
