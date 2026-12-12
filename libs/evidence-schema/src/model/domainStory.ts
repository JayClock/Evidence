import { z } from 'zod';
import { EntityIdSchema } from './entity.js';
import { StoryExpectationSchema, StoryStepIdSchema } from './story.js';
import { DomainIdSchema } from '../primitives/identifiers.js';
import { JsonObjectSchema, TimestampSchema } from '../primitives/json.js';

export const DomainOperationSchema = z.enum([
  'create',
  'read',
  'update',
  'replace',
  'delete',
]);
export type DomainOperation = z.infer<typeof DomainOperationSchema>;
export const DomainStoryStepSchema = z.strictObject({
  id: StoryStepIdSchema,
  actingRoleRef: EntityIdSchema,
  actorSlot: z.enum(['primary', 'foreign']).optional(),
  entityRef: EntityIdSchema,
  operation: DomainOperationSchema,
  parentStepRef: StoryStepIdSchema.optional(),
  targetStepRef: StoryStepIdSchema.optional(),
  asOf: TimestampSchema.optional(),
  values: JsonObjectSchema.default({}),
  expect: StoryExpectationSchema.optional(),
});
export type DomainStoryStep = z.infer<typeof DomainStoryStepSchema>;

// DomainStoryAST is the historical name of a business story.
export const AggregateStorySchema = z.strictObject({
  type: z.literal('domain_story'),
  id: DomainIdSchema,
  title: z.string().regex(/\S/u),
  contextRef: EntityIdSchema,
  rootEntityRef: EntityIdSchema,
  steps: z.array(DomainStoryStepSchema).min(1),
  tags: z.array(z.string().min(1)).optional(),
  description: z.string().min(1).optional(),
});
export type AggregateStory = z.infer<typeof AggregateStorySchema>;
