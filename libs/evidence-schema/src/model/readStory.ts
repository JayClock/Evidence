import { z } from 'zod';
import { DomainIdSchema } from '../primitives/identifiers.js';
import { EntityIdSchema } from './entity.js';
import {
  StoryExpectationSchema,
  StoryPrerequisiteSchema,
  StoryStepIdSchema,
  StoryStepRefSchema,
} from './story.js';

export const ReadStoryStepSchema = z.strictObject({
  id: StoryStepIdSchema,
  sequence: z.number().int().positive(),
  actorRef: EntityIdSchema,
  readKind: z.enum([
    'canonical_detail',
    'contextual_collection',
    'top_level_collection',
    'async_poll_result',
  ]),
  targetEntityRef: EntityIdSchema,
  sourceStepRef: StoryStepRefSchema.optional(),
  halRel: z.string().min(1).optional(),
  queryParams: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
  expect: StoryExpectationSchema.optional(),
  deniedActorRefs: z
    .array(EntityIdSchema)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate denied actor')
    .optional(),
});
export const ReadStorySchema = z.strictObject({
  type: z.literal('read_story'),
  id: DomainIdSchema,
  title: z.string().regex(/\S/u),
  origin: z.enum(['ai_derived', 'authored']),
  primaryContextRef: EntityIdSchema,
  description: z.string().optional(),
  prerequisites: z.array(StoryPrerequisiteSchema).optional(),
  steps: z.array(ReadStoryStepSchema).min(1),
});
export type ReadStoryAST = z.infer<typeof ReadStorySchema>;
export type ReadStoryStep = z.infer<typeof ReadStoryStepSchema>;
