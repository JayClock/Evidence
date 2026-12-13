import { z } from 'zod';
import {
  AttributeNameSchema,
  DomainIdSchema,
} from '../primitives/identifiers.js';
import { isJsonValue } from '../primitives/json.js';
import { EntityIdSchema } from './entity.js';
import { StoryStepIdSchema } from './story.js';

const text = z.string().trim().min(1);
export const StoryReviewTargetSchema = z.strictObject({
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema.optional(),
});

export const AssumptionSchema = z
  .strictObject({
    type: z.literal('assumption'),
    id: DomainIdSchema,
    category: z.enum([
      'rights_direction',
      'pre_contract_boundary',
      'pricing_and_derivation',
      'deadline_and_breach',
      'evidence_sufficiency',
      'variation_point',
    ]),
    status: z.enum([
      'ai_assumed',
      'user_confirmed',
      'user_overridden',
      'dismissed',
    ]),
    impact: z.enum(['high', 'medium', 'low']),
    summary: text,
    rationale: text,
    currentChoice: text,
    alternatives: z
      .array(
        z.strictObject({
          id: DomainIdSchema,
          label: text,
          businessEffect: text,
        }),
      )
      .min(1)
      .max(3)
      .refine(
        (items) => new Set(items.map(({ id }) => id)).size === items.length,
        'Alternative IDs must be unique.',
      ),
    targetRefs: z
      .array(
        StoryReviewTargetSchema.extend({
          entityIds: z.array(EntityIdSchema).optional(),
          ruleIds: z.array(DomainIdSchema).optional(),
        }),
      )
      .min(1),
  })
  .refine(
    ({ alternatives, currentChoice, impact }) =>
      impact !== 'high' ||
      alternatives.some(({ label }) => label !== currentChoice),
    {
      path: ['alternatives'],
      message: 'A high-impact assumption needs a distinct alternative.',
    },
  );
export type Assumption = z.infer<typeof AssumptionSchema>;

const proofField = z.union([AttributeNameSchema, z.literal('asOf')]);
const DisputeFieldTargetSchema = z.strictObject({
  targetStepRef: StoryReviewTargetSchema.required(),
  fieldName: proofField,
});

export const DisputePlaybackSchema = z.strictObject({
  type: z.literal('dispute_playback'),
  id: DomainIdSchema,
  title: text,
  challengerRole: text,
  claim: text,
  fieldTarget: DisputeFieldTargetSchema.optional(),
  evidenceChain: z
    .array(
      z.strictObject({
        stepRef: StoryReviewTargetSchema.required(),
        evidenceLabel: text,
        proofField,
        proofValue: z
          .unknown()
          .refine((value) => isJsonValue(value))
          .optional(),
        explanation: text,
      }),
    )
    .min(1),
  verdict: text,
  suggestedGapFix: text.optional(),
  status: z.enum(['pending_review', 'accepted', 'gap_reported']),
});
export type DisputePlayback = z.infer<typeof DisputePlaybackSchema>;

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
    choice: text,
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
      targetStepRef: StoryReviewTargetSchema.required().optional(),
      fieldName: proofField.optional(),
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
