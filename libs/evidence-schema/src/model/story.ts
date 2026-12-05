import { z } from 'zod';
import { EntityIdSchema } from './entity.js';
import { CapabilityErrorCodeSchema } from './capability.js';
import { AttributeNameSchema, DomainIdSchema } from '../primitives/identifiers.js';
import { JsonObjectSchema } from '../primitives/json.js';
import { vocabularyIds } from '../primitives/vocabulary.js';

const nonEmptyText = z.string().regex(/\S/u, 'must be a non-empty string');
export const StoryNarrationSchema = nonEmptyText.describe(
  '仅基于本步事实（经办方、动作、单据、接收方、时点、values）与 basedOn 直接引用的前置单据，用 2–3 句中文记录此刻的业务动作与关键数值。预期拒绝的情形写明尝试与预期不予受理。',
);
const uniqueTexts = z
  .array(nonEmptyText)
  .refine(
    (values) => new Set(values).size === values.length,
    'must contain unique non-empty strings',
  );

export const StoryTimestampSchema = z
  .string()
  .datetime({ offset: true, message: 'invalid business clock' })
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/,
    'asOf must be an RFC 3339 timestamp with an explicit offset',
  )
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'invalid business clock',
  );

/** Local fact ID or canonical `storyId#id` across the fork parent chain. */
export const StoryStepIdSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]*$/u);
export const StoryStepRefSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._-]*(?:#[a-z0-9][a-z0-9._-]*)?$/u);

const storyDependencies = z
  .array(StoryStepRefSchema)
  .refine((refs) => new Set(refs).size === refs.length, 'duplicate dependency');
const storyPathParameters = z.record(
  z
    .object({
      stepRef: StoryStepRefSchema,
      jsonpath: z.string().startsWith('$'),
    })
    .strict(),
);

export const STORY_KIND_DEFINITIONS = {
  primary: { label: '主履约故事（Primary）' },
  breach_branch: { label: '违约处置分支（Breach Branch）' },
  negative: { label: '负向拒绝场景（Negative）' },
} as const satisfies Record<string, { readonly label: string }>;

export type StoryKind = keyof typeof STORY_KIND_DEFINITIONS;
export const STORY_KINDS = vocabularyIds(STORY_KIND_DEFINITIONS);
export const StoryKindSchema = z.enum(
  STORY_KINDS as unknown as [StoryKind, ...StoryKind[]],
);

/** Explicit lineage anchor declaring where a branch story diverges from its parent. */
export const StoryForkAnchorSchema = z
  .object({
    storyId: DomainIdSchema,
    stepId: StoryStepIdSchema,
    asOf: StoryTimestampSchema.optional(),
    triggerRuleRef: DomainIdSchema.optional(),
    reason: nonEmptyText.optional(),
  })
  .strict();
export type StoryForkAnchor = z.infer<typeof StoryForkAnchorSchema>;

/** A Domain resource registered before the story's evidence is rehearsed. */
export const StoryFixtureASTSchema = z
  .object({
    id: StoryStepIdSchema,
    workObjectRef: EntityIdSchema,
    values: JsonObjectSchema,
    dependsOn: storyDependencies.optional(),
    pathParameters: storyPathParameters.optional(),
    actorRef: EntityIdSchema.optional(),
    asOf: StoryTimestampSchema.optional(),
  })
  .strict();
export type StoryFixtureAST = z.infer<typeof StoryFixtureASTSchema>;

const StoryExpectationSchema = JsonObjectSchema.and(
  z
    .object({
      capabilityError: z
        .object({
          roleKey: DomainIdSchema,
          operation: AttributeNameSchema,
          errorCode: CapabilityErrorCodeSchema,
        })
        .strict()
        .optional(),
    })
    .passthrough(),
).refine(
  (value) =>
    Object.keys(value).every(
      (key) => key === 'capabilityError' || key.startsWith('$'),
    ),
  'expect keys must be JSONPath expressions or capabilityError',
);

/** One Domain Storytelling sentence bound to formal evidence facts and HTTP assertions. */
export const StoryStepASTSchema = z
  .object({
    id: StoryStepIdSchema,
    sequence: z.number().int().min(1),
    actorRef: EntityIdSchema,
    activity: nonEmptyText.describe(
      '简短中文动词，如“发出”“签发”“出具”“签署”。只写动作本身，不含参与方或单据名称。',
    ),
    workObjectRef: EntityIdSchema,
    targetActorRef: EntityIdSchema.optional(),
    asOf: StoryTimestampSchema,
    basedOn: storyDependencies.default([]),
    values: JsonObjectSchema,
    narration: StoryNarrationSchema.optional(),
    expectedStatus: z.number().int().min(200).max(599).optional(),
    inputs: JsonObjectSchema.optional(),
    pathParameters: storyPathParameters.optional(),
    expect: StoryExpectationSchema.optional(),
  })
  .strict()
  .superRefine((step, ctx) => {
    if (step.expect?.capabilityError && (step.expectedStatus ?? 0) < 400)
      ctx.addIssue({
        code: 'custom',
        path: ['expect', 'capabilityError'],
        message: 'A capability rejection needs an explicit error status.',
      });
    if (
      step.inputs !== undefined &&
      !(step.expectedStatus !== undefined && step.expectedStatus >= 400)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['inputs'],
        message: 'inputs override is only allowed for explicit negative steps',
      });
    }
  });
export type StoryStepAST = z.infer<typeof StoryStepASTSchema>;

export const DomainStoryASTSchema = z
  .object({
    type: z.literal('story'),
    id: DomainIdSchema,
    title: nonEmptyText,
    kind: StoryKindSchema,
    tags: uniqueTexts.optional(),
    description: nonEmptyText.optional(),
    forkedFrom: StoryForkAnchorSchema.optional(),
    fixtures: z.array(StoryFixtureASTSchema).optional(),
    steps: z.array(StoryStepASTSchema).min(1),
    notes: nonEmptyText.optional(),
  })
  .strict()
  .superRefine((story, ctx) => {
    if (story.kind === 'breach_branch' && story.forkedFrom === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['forkedFrom'],
        message: 'a breach_branch story must declare forkedFrom',
      });
    }
    const sequences = new Set<number>();
    const seenIds = new Set<string>();
    for (const [index, fixture] of (story.fixtures ?? []).entries()) {
      if (seenIds.has(fixture.id))
        ctx.addIssue({
          code: 'custom',
          path: ['fixtures', index, 'id'],
          message: `duplicate fixture id '${fixture.id}' within story '${story.id}'`,
        });
      seenIds.add(fixture.id);
    }
    for (const [index, step] of story.steps.entries()) {
      if (sequences.has(step.sequence))
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index, 'sequence'],
          message: 'duplicate step sequence',
        });
      sequences.add(step.sequence);
      if (seenIds.has(step.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index, 'id'],
          message: `duplicate fact id '${step.id}' within story '${story.id}'`,
        });
      }
      seenIds.add(step.id);
    }
  });
export type DomainStoryAST = z.infer<typeof DomainStoryASTSchema>;
