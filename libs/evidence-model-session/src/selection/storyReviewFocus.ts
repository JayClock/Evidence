import {
  DomainIdSchema,
  EntityIdSchema,
  StoryStepIdSchema,
} from '@evidence/schema';
import { z } from 'zod';

export const StoryReviewCommentSchema = z.strictObject({
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema,
  stepSequence: z.number().int().positive(),
  workObjectRef: EntityIdSchema,
  fieldName: z.string().trim().min(1).max(256).optional(),
  comment: z.string().trim().min(1).max(4000),
});

export const StoryReviewFocusSchema = z.strictObject({
  flowId: DomainIdSchema,
  comments: StoryReviewCommentSchema.array().min(1).max(50).readonly(),
});

export type StoryReviewComment = z.infer<typeof StoryReviewCommentSchema>;
export type StoryReviewFocus = z.infer<typeof StoryReviewFocusSchema>;
