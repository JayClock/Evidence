import { StoryReviewRequestSchema } from '@evidence/model-session/story-review';
import { z } from 'zod';
import type {
  CommittedOperatorTransaction,
  ModelSelection,
  ModelPatchResult,
  StoryReviewFocus,
} from '@evidence/model-session';
import {
  DomainIdSchema,
  EntityIdSchema,
  StoryStepIdSchema,
  isDomainModelDocumentShape,
  type DomainModelDocument,
} from '@evidence/schema';
import { ReviewDiscussionSchema, ReviewExecutionSchema } from './review.js';
export {
  ReviewDiscussionSchema,
  ReviewExecutionSchema,
  ReviewProposalSchema,
  type ReviewDiscussion,
  type ReviewExecution,
  type ReviewProposal,
  type ReviewSuggestion,
  ReviewSuggestionSchema,
} from './review.js';
export const BUILTIN_AGENT_ID = 'builtin' as const;
export const AI_NOT_CONFIGURED = 'AI_NOT_CONFIGURED';
/** The baseline is the document at editor open; save does not silently accept changes. */
const liveModelSchema = z.custom<DomainModelDocument>(
  isDomainModelDocumentShape,
);
export const LiveDeliveryInputSchema = z.strictObject({
  rootPath: z.string().min(1),
  revision: z.number().int().nonnegative(),
  document: liveModelSchema,
  baseDocument: liveModelSchema,
});
export type LiveDeliveryInput = z.infer<typeof LiveDeliveryInputSchema>;
const readOnlyField = { readOnly: z.literal(true).optional() };
const guidedModeling = z.enum(['start', 'discuss', 'write', 'handover']);
export type GuidedModelingPhase = z.infer<typeof guidedModeling>;
const inquiryFields = {
  ...readOnlyField,
  guidedModeling: guidedModeling.exclude(['start']).optional(),
  inquiry: z.literal('trace').optional(),
};
const rehearsalScope = z.strictObject({
  flowId: DomainIdSchema,
  fromStep: z.number().int().positive(),
  toStep: z.number().int().positive(),
});
export type RehearsalScope = z.infer<typeof rehearsalScope>;
export const WhatIfFocusSchema = z
  .object({
    kind: z.literal('what_if'),
    flowId: z.union([
      DomainIdSchema,
      z.string().regex(/^structural:(?:unscoped|[a-f0-9-]{36})$/u),
    ]),
    storyId: z.union([
      DomainIdSchema,
      z.string().regex(/^structural:(?:unscoped|[a-f0-9-]{36})$/u),
    ]),
    stepId: StoryStepIdSchema,
    // The replay occurrence, distinct from the authoring story and step IDs.
    stepRef: z.string().min(1).optional(),
    entityId: EntityIdSchema,
    triggerSummary: z.string().min(1).max(500).optional(),
    triggerKind: z
      .enum([
        'missing_confirmation',
        'late_confirmation',
        'deficit',
        'quality_failed',
        'missing_proof',
      ])
      .optional(),
    targetedRuleId: DomainIdSchema.optional(),
  })
  .strict();
export type WhatIfFocus = z.infer<typeof WhatIfFocusSchema>;

const storyReviewFocus = z.strictObject({
  flowId: DomainIdSchema,
  comments: z
    .strictObject({
      storyId: DomainIdSchema,
      stepId: StoryStepIdSchema,
      stepSequence: z.number().int().positive(),
      workObjectRef: EntityIdSchema,
      fieldName: z.string().trim().min(1).max(256).optional(),
      comment: z.string().trim().min(1).max(4000),
    })
    .array()
    .min(1)
    .max(50)
    .readonly(),
}) satisfies z.ZodType<StoryReviewFocus>;

const storyReceiptRef = z.strictObject({
  sequence: z.int().positive(),
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema,
  fieldName: z.string().min(1).max(256).optional(),
});
// Model output is display text only. Turn identity is attached by the host.
export const FollowUpQuestionSchema = z.strictObject({
  topic: z.enum([
    'source',
    'rule',
    'next',
    'what_if',
    'contract',
    'evidence',
    'clarify',
  ]),
  question: z
    .string()
    .refine((value) => !/[\p{C}\p{Zl}\p{Zp}]/u.test(value))
    .trim()
    .refine(
      (value) =>
        value.length > 0 &&
        Array.from(value).length <= 64 &&
        !/[<>[\]{}*_~#|\x60\\]|(?:[a-z][a-z\d+.-]*:\/\/|www\.|(?:mailto|data|javascript):|[\p{L}\d-]+\.[a-z]{2,}\b)/iu.test(
          value.normalize('NFKC'),
        ),
    ),
});
export type FollowUpQuestion = z.infer<typeof FollowUpQuestionSchema>;
export const FollowUpsSchema = z.strictObject({
  requestId: z.string().min(1).max(512),
  revision: z.int().nonnegative(),
  items: z.array(FollowUpQuestionSchema).min(1).max(3),
});
export type FollowUps = z.infer<typeof FollowUpsSchema>;
export const questionKey = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/gu, '')
    .replace(/[\p{P}]+$/u, '');

const storyQuestion = z.strictObject({
  flowId: DomainIdSchema,
  origin: storyReceiptRef,
  revision: z.int().nonnegative(),
});
export type StoryQuestion = z.infer<typeof storyQuestion>;
export const StoryAnswerSourceSchema = storyQuestion.extend({
  source: storyReceiptRef,
});
export type StoryAnswerSource = z.infer<typeof StoryAnswerSourceSchema>;

export const AgentTurnFocusSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('canvas'),
      storyQuestion: storyQuestion.optional(),
      previousStoryTurnId: z.uuid().optional(),
      storyReviewFocus: storyReviewFocus.optional(),
      reviewRequest: StoryReviewRequestSchema.optional(),
      reviewDiscussion: ReviewDiscussionSchema.optional(),
      reviewExecution: ReviewExecutionSchema.optional(),
      ...readOnlyField,
      guidedModeling: guidedModeling.optional(),
      rehearsal: rehearsalScope.optional(),
    })
    .strict()
    .refine(
      (focus) =>
        (!focus.previousStoryTurnId || !!focus.storyQuestion) &&
        (!focus.storyQuestion ||
          (focus.readOnly === true &&
            !focus.reviewDiscussion &&
            !focus.reviewExecution &&
            !focus.reviewRequest &&
            !focus.storyReviewFocus &&
            !focus.rehearsal)) &&
        (!focus.reviewDiscussion ||
          (focus.readOnly === true &&
            !focus.reviewRequest &&
            !focus.storyReviewFocus &&
            !focus.rehearsal &&
            !focus.reviewExecution)) &&
        (!focus.reviewExecution ||
          (focus.reviewExecution.kind === focus.reviewRequest?.kind &&
            !focus.readOnly &&
            !focus.storyReviewFocus &&
            !focus.rehearsal)),
      'Review discussion must be read-only and review execution must have one matching request.',
    )
    .refine(
      (focus) =>
        !focus.guidedModeling ||
        (!focus.storyQuestion &&
          !focus.storyReviewFocus &&
          !focus.reviewRequest &&
          !focus.reviewDiscussion &&
          !focus.reviewExecution &&
          !focus.rehearsal),
      'Guided modeling is a separate conversation from review and rehearsal.',
    ),
  z
    .object({
      kind: z.literal('entities'),
      nodeIds: EntityIdSchema.array().min(1).readonly(),
      rehearsal: rehearsalScope.optional(),
      ...inquiryFields,
    })
    .strict(),
  z
    .object({
      kind: z.literal('relationship'),
      edgeId: DomainIdSchema,
      ...inquiryFields,
    })
    .strict(),
  WhatIfFocusSchema,
]);
export type AgentTurnFocus = z.infer<typeof AgentTurnFocusSchema>;
export type InquiryFocus = Extract<
  AgentTurnFocus,
  { kind: 'entities' | 'relationship' }
>;
export const PatchFeedbackSchema = z
  .object({
    turnId: z.string().uuid(),
    kind: z.enum(['undo_ai_write', 'reject_patch', 'overwrite_ai_write']),
  })
  .strict();
export type LiveModelInput = LiveDeliveryInput & {
  editorId: string;
  feedback?: z.infer<typeof PatchFeedbackSchema>;
};
export interface CanvasContext {
  projectRoot: string;
  modelId?: string;
  selection: ModelSelection;
  selectedEntities: readonly {
    nodeId: string;
    label: string;
    category: string;
    kind: string;
    contextRef?: string;
  }[];
  selectedRelationship?: {
    edgeId: string;
    kind: string;
    label: string;
    sourceRef: string;
    targetRef: string;
  };
}

export interface PatchTransaction extends CommittedOperatorTransaction {
  readonly id: string;
  readonly turnId: string;
  readonly baseRevision: number;
  readonly revision: number;
  readonly focusNodeId?: string;
}

export type McpWriteSettlement = ModelPatchResult & {
  transaction?: PatchTransaction;
};
export const CanvasSelectionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }).strict(),
  z
    .object({ kind: z.literal('relationship'), edgeId: DomainIdSchema })
    .strict(),
  z
    .object({
      kind: z.literal('entities'),
      nodeIds: EntityIdSchema.array().min(1).readonly(),
      primaryId: EntityIdSchema,
      attributeName: z.string().nullable(),
    })
    .strict(),
]);
