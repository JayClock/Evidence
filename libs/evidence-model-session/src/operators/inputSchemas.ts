import {
  DomainIdSchema,
  EntityIdSchema,
  EntityKeySchema,
  NamedEntitySchema,
} from '@evidence/schema';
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

const source = z.strictObject({
  kind: z.enum(['story', 'journey', 'domain_story', 'read_story']),
  id: DomainIdSchema,
});
const title = z.strictObject({
  source,
  mode: z.literal('title'),
  newTitle: z.string().trim().min(1),
});
const id = z.strictObject({
  source,
  mode: z.literal('id'),
  newId: DomainIdSchema,
});

export const FlowRenameRequestSchema = z.discriminatedUnion('mode', [
  title,
  id,
]);
export type FlowRenameRequest = z.infer<typeof FlowRenameRequestSchema>;

export const FlowRenameCommitSchema = z.strictObject({
  rename: FlowRenameRequestSchema,
  previewRevision: z.string().regex(/^[a-f0-9]{64}$/u),
});
export type FlowRenameCommit = z.infer<typeof FlowRenameCommitSchema>;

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
