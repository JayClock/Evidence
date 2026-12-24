import { z } from 'zod';
import { DomainIdSchema } from '../primitives/identifiers.js';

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
