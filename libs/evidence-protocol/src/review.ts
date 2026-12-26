import { AssumptionResolutionSchema } from '@evidence/model-session/story-review';
import { z } from 'zod';
import {
  DomainIdSchema,
  EntityIdSchema,
  isJsonValue,
  StoryStepIdSchema,
} from '@evidence/schema';

const text = z.string().trim().min(1).max(4000);
const revision = z.number().int().nonnegative();
const step = z.strictObject({
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema,
});
const field = z.string().trim().min(1).max(256);
const evidenceRef = step.extend({ fieldName: field.optional() });
const target = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('assumption'), id: DomainIdSchema }),
  z.strictObject({ kind: z.literal('dispute'), id: DomainIdSchema }),
  evidenceRef.extend({ kind: z.literal('step') }),
]);

export const ReviewDiscussionSchema = z.strictObject({
  revision,
  target,
  flowId: DomainIdSchema.optional(),
  step: step.optional(),
  sequence: z.number().int().positive().optional(),
  context: z.array(text).max(8).optional(),
});
export type ReviewDiscussion = z.infer<typeof ReviewDiscussionSchema>;

export const ReviewExecutionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('assumption'),
    revision,
    previewId: z.uuid(),
  }),
  z.strictObject({ kind: z.literal('dispute'), revision }),
]);
export type ReviewExecution = z.infer<typeof ReviewExecutionSchema>;

const evidenceRefs = z.array(evidenceRef).min(1).max(32);
export const ReviewSuggestionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('explain'),
    conclusion: text,
    evidence: evidenceRefs,
  }),
  z.strictObject({
    kind: z.literal('clarify'),
    known: z.array(text).max(20),
    unresolved: z.array(text).min(1).max(20),
    question: text,
  }),
  z.strictObject({
    kind: z.literal('keep'),
    conditions: z.array(text).max(20),
    evidence: evidenceRefs,
  }),
  z.strictObject({
    kind: z.literal('revise'),
    choice: text,
    alternativeId: DomainIdSchema.optional(),
    rules: z
      .array(z.strictObject({ id: DomainIdSchema, expression: text }))
      .max(16),
    unresolved: z.array(text).max(20),
    evidence: evidenceRefs,
  }),
  z.strictObject({
    kind: z.literal('proof'),
    evidence: evidenceRefs,
    missing: z.array(text).max(20),
  }),
  z.strictObject({ kind: z.literal('note') }),
]);
export type ReviewSuggestion = z.infer<typeof ReviewSuggestionSchema>;

const jsonValue = z.unknown().refine(isJsonValue);
export const ReviewProposalSchema = z.strictObject({
  requestId: z
    .string()
    .min(1)
    .max(512)
    .refine((value) => value === value.trim()),
  rootPath: z.string().min(1),
  revision,
  target,
  flowId: DomainIdSchema.optional(),
  step: step.optional(),
  sequence: z.number().int().positive().optional(),
  original: text,
  suggestion: ReviewSuggestionSchema,
  currentChoice: text.optional(),
  sources: z.array(
    evidenceRef.extend({
      label: text,
      value: jsonValue.optional(),
      status: z.enum(['supported', 'missing', 'different']).optional(),
      proofValue: jsonValue.optional(),
    }),
  ),
  preview: z
    .strictObject({
      id: z.uuid(),
      resolution: AssumptionResolutionSchema,
      beforeChoice: text,
      choice: text,
      alternativeEffect: text.optional(),
      rules: z.array(
        z.strictObject({
          id: DomainIdSchema,
          label: text,
          before: text,
          after: text,
        }),
      ),
      entities: z.array(z.strictObject({ id: EntityIdSchema, label: text })),
      steps: z.array(step.extend({ label: text })),
      flows: z.array(z.strictObject({ id: DomainIdSchema, label: text })),
      facts: z.array(
        evidenceRef.required().extend({
          flowId: DomainIdSchema,
          sequence: z.number().int().positive(),
          asOf: z.string().optional(),
          before: jsonValue,
          after: jsonValue,
        }),
      ),
    })
    .optional(),
});
export type ReviewProposal = z.infer<typeof ReviewProposalSchema>;
