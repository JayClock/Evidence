import {
  AssumptionSchema,
  DisputeFieldTargetSchema,
  DomainIdSchema,
} from '@evidence/schema';
import { z } from 'zod';

export const AssumptionResolutionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    id: DomainIdSchema,
    action: z.enum(['confirm', 'dismiss', 'reopen']),
  }),
  z.strictObject({
    id: DomainIdSchema,
    action: z.literal('select_alternative'),
    alternativeId: DomainIdSchema,
  }),
  z.strictObject({
    id: DomainIdSchema,
    action: z.literal('override'),
    choice: AssumptionSchema.shape.currentChoice,
  }),
]);
export type AssumptionResolution = z.infer<typeof AssumptionResolutionSchema>;

export const VariationKindSchema = z.enum([
  'pre_contract',
  'roleify_and_invert_dependency',
]);

export const StoryReviewRequestSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('assumption'),
    resolution: AssumptionResolutionSchema,
  }),
  z
    .strictObject({
      kind: z.literal('dispute'),
      disputeId: DomainIdSchema.optional(),
      ...DisputeFieldTargetSchema.partial().shape,
    })
    .refine(
      ({ disputeId, targetStepRef, fieldName }) =>
        disputeId
          ? !targetStepRef && !fieldName
          : !!targetStepRef && !!fieldName,
      'Choose an existing dispute or specify a step and field.',
    ),
  z.strictObject({
    kind: z.literal('variation'),
    storyId: DomainIdSchema,
    variationKind: VariationKindSchema,
    comparisonFlowId: DomainIdSchema.optional(),
  }),
]);
export type StoryReviewRequest = z.infer<typeof StoryReviewRequestSchema>;
