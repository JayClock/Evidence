import { z } from 'zod';
import { DomainIdSchema } from '../primitives/identifiers.js';
import { StoryStepIdSchema, StoryStepRefSchema } from './story.js';

const nonEmptyText = z.string().regex(/\S/u, 'must be a non-empty string');

export const JourneyRoleBindingSchema = z.strictObject({
  slotStepRef: StoryStepRefSchema,
  providerStoryId: DomainIdSchema,
  returnStepId: StoryStepIdSchema,
  inputBindings: z.record(StoryStepIdSchema, StoryStepRefSchema).default({}),
  alias: StoryStepIdSchema.optional(),
});
export type JourneyRoleBinding = z.infer<typeof JourneyRoleBindingSchema>;

export const DomainJourneyASTSchema = z.strictObject({
  type: z.literal('journey'),
  id: DomainIdSchema,
  title: nonEmptyText,
  rootStoryId: DomainIdSchema,
  prerequisiteOverrides: z.record(StoryStepIdSchema, DomainIdSchema).optional(),
  roleBindings: z.array(JourneyRoleBindingSchema).default([]),
  tags: z
    .array(nonEmptyText)
    .refine((tags) => new Set(tags).size === tags.length)
    .optional(),
  description: nonEmptyText.optional(),
});
export type DomainJourneyAST = z.infer<typeof DomainJourneyASTSchema>;
