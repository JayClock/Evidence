import {
  isCelDurationText,
  isExactIntegerValue,
} from '../primitives/celScalarValues.js';
import { JSON_VALUE_SCHEMAS } from '../primitives/jsonValueSchemas.js';
import type { ValueType } from '../primitives/valueTypes.js';
import { z } from 'zod';
import { EntityIdSchema } from './entity.js';
import { DomainIdSchema } from '../primitives/identifiers.js';
import {
  isRecord,
  JsonObjectSchema,
  TimestampSchema,
} from '../primitives/json.js';
import { vocabularyIds } from '../primitives/vocabulary.js';

/** A bare fact ID belongs to the story which authored the reference. */
export const canonicalStepRef = (storyId: string, stepRef: string): string =>
  stepRef.includes('#') ? stepRef : `${storyId}#${stepRef}`;

const storyValueSchemas = {
  ...JSON_VALUE_SCHEMAS,
  date: z.iso.date(),
  timestamp: TimestampSchema,
};

export function isStoryValueOfType(value: unknown, type: ValueType): boolean {
  if (type === 'int' || type === 'uint')
    return isExactIntegerValue(value, type === 'uint');
  if (type === 'duration') return isCelDurationText(value);
  return storyValueSchemas[type].safeParse(value).success;
}

const nonEmptyText = z.string().regex(/\S/u, 'must be a non-empty string');
export const StoryNarrationSchema = nonEmptyText.describe(
  '首稿用一句自然中文写本步进展，可沿用明确的指代。样本数值与时标写入 values 和 asOf。审阅修订时按需补充直接相关的单据、角色或关键数值。不提内部 role.domain 实现角色或计算动作。',
);
const uniqueTexts = z
  .array(nonEmptyText)
  .refine(
    (values) => new Set(values).size === values.length,
    'must contain unique non-empty strings',
  );

/** Local fact ID or canonical `storyId#id` across story dependencies. */
export const StoryStepIdSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]*$/u);
export const StoryStepRefSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._-]*(?:#[a-z0-9][a-z0-9._-]*)?$/u);

const storyDependencies = z
  .array(StoryStepRefSchema)
  .refine((refs) => new Set(refs).size === refs.length, 'duplicate dependency');

const storyPathParameters = z.record(
  z.string(),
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
    asOf: TimestampSchema.optional(),
    triggerRuleRef: DomainIdSchema.optional(),
    reason: nonEmptyText.optional(),
  })
  .strict();
export type StoryForkAnchor = z.infer<typeof StoryForkAnchorSchema>;

/** A read-only domain data seed available before the business story begins. */
export const StoryFixtureASTSchema = z
  .object({
    id: StoryStepIdSchema,
    workObjectRef: EntityIdSchema,
    values: JsonObjectSchema,
    dependsOn: storyDependencies.optional(),
    pathParameters: storyPathParameters.optional(),
  })
  .strict();
export type StoryFixtureAST = z.infer<typeof StoryFixtureASTSchema>;

export const StoryExpectationSchema = JsonObjectSchema.refine(
  (value) => Object.keys(value).every((key) => key.startsWith('$')),
  'expect keys must be JSONPath expressions',
);

export const StoryCastBindingSchema = z.strictObject({
  roleRef: EntityIdSchema,
  name: nonEmptyText.trim(),
});
export type StoryCastBinding = z.infer<typeof StoryCastBindingSchema>;

export const StoryCastSchema = z
  .array(StoryCastBindingSchema)
  .superRefine((cast, ctx) => {
    const roles = new Set<string>();
    for (const [index, { roleRef }] of cast.entries()) {
      if (roles.has(roleRef))
        ctx.addIssue({
          code: 'custom',
          path: [index, 'roleRef'],
          message: `duplicate cast binding for role '${roleRef}'`,
        });
      roles.add(roleRef);
    }
  })
  .describe('本例中担当指定角色的人或机构的显示名。省略时显示角色称谓。');

/** Fixed-duration shifts of the rehearsal clock, in days and time units. */
export const StoryTimeShiftPattern =
  /^([+-]?)P(?=\d+D|T\d)(?:(\d+)D)?(?:T(?=\d)(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d{1,3})?)S)?)?$/u;

export const StoryInstanceOverridesSchema = z.strictObject({
  label: z
    .string()
    .trim()
    .regex(/^(?!''')[^\r\n\t\u2028\u2029]+$/u)
    .optional(),
  timeShift: z.string().regex(StoryTimeShiftPattern).optional(),
  cast: StoryCastSchema.optional(),
  steps: z
    .record(
      StoryStepIdSchema,
      z.strictObject({
        asOf: TimestampSchema.optional(),
        values: JsonObjectSchema.optional(),
      }),
    )
    .optional(),
});

export type StoryInstanceOverrides = z.infer<
  typeof StoryInstanceOverridesSchema
>;

export const StoryPrerequisiteSchema = z.strictObject({
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema.optional(),
  alias: StoryStepIdSchema.optional(),
});
export type StoryPrerequisite = z.infer<typeof StoryPrerequisiteSchema>;

/** One Domain Storytelling sentence bound to formal evidence facts and HTTP assertions. */
export const StoryStepASTSchema = z.strictObject(
  {
    id: StoryStepIdSchema,
    sequence: z.number().int().min(1),
    actorRef: EntityIdSchema,
    activity: nonEmptyText.describe(
      '简短中文动词，如“发出”“签发”“出具”“签署”。只写动作本身，不含参与方或单据名称。',
    ),
    workObjectRef: EntityIdSchema,
    targetActorRef: EntityIdSchema.optional(),
    asOf: TimestampSchema.optional(),
    basedOn: storyDependencies.default([]),
    values: JsonObjectSchema.default({}),
    narration: StoryNarrationSchema.optional(),
    pathParameters: storyPathParameters.optional(),
    expect: StoryExpectationSchema.optional(),
  },
  {
    error: (issue) => {
      if (
        issue.code !== 'unrecognized_keys' ||
        !issue.keys.includes('observations')
      )
        return undefined;
      const id = isRecord(issue.input) ? issue.input['id'] : undefined;
      const step =
        typeof id === 'string' ? `story step '${id}'` : 'this story step';
      return `Unrecognized keys ${issue.keys.join(', ')} on ${step}. Move UI checks to downstream tests and remove observations. Use expect for HTTP results and role permissions or read stories for business access.`;
    },
  },
);
export type StoryStepAST = z.infer<typeof StoryStepASTSchema>;

export const StoryInputSlotSchema = z.strictObject({
  id: StoryStepIdSchema,
  entityRef: EntityIdSchema,
});
export type StoryInputSlot = z.infer<typeof StoryInputSlotSchema>;

export const DomainStoryASTSyntaxSchema = z
  .object({
    type: z.literal('story'),
    id: DomainIdSchema,
    title: nonEmptyText,
    kind: StoryKindSchema,
    primaryContextRef: EntityIdSchema,
    prerequisites: z.array(StoryPrerequisiteSchema).optional(),
    inputs: z.array(StoryInputSlotSchema).optional(),
    cast: StoryCastSchema.optional(),
    tags: uniqueTexts.optional(),
    description: nonEmptyText.optional(),
    forkedFrom: StoryForkAnchorSchema.optional(),
    fixtures: z.array(StoryFixtureASTSchema).optional(),
    steps: z.array(StoryStepASTSchema).min(1),
    notes: nonEmptyText.optional(),
    assumptionRefs: z.array(DomainIdSchema).optional(),
  })
  .strict();

export const DomainStoryASTSchema = DomainStoryASTSyntaxSchema.superRefine(
  (story, ctx) => {
    if ((story.kind === 'breach_branch') !== (story.forkedFrom !== undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['forkedFrom'],
        message:
          story.kind === 'breach_branch'
            ? 'a breach_branch story must declare forkedFrom'
            : 'forkedFrom is only allowed on breach_branch stories',
      });
    }
    const prefixes = new Set([story.id]);
    if (story.forkedFrom) prefixes.add(story.forkedFrom.storyId);
    for (const [index, dependency] of (story.prerequisites ?? []).entries()) {
      const prefix = dependency.alias ?? dependency.storyId;
      if (prefixes.has(prefix))
        ctx.addIssue({
          code: 'custom',
          path: ['prerequisites', index],
          message: `duplicate or reserved dependency prefix '${prefix}'`,
        });
      prefixes.add(prefix);
    }
    const sequences = new Set<number>();
    const seenIds = new Set<string>();
    for (const [index, input] of (story.inputs ?? []).entries()) {
      if (seenIds.has(input.id))
        ctx.addIssue({
          code: 'custom',
          path: ['inputs', index, 'id'],
          message: `duplicate input id '${input.id}' within story '${story.id}'`,
        });
      seenIds.add(input.id);
    }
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
  },
);
export type DomainStoryAST = z.infer<typeof DomainStoryASTSchema>;
