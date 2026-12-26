import { z } from 'zod';
import {
  AggregateStorySchema,
  AssumptionSchema,
  DisputePlaybackSchema,
  DomainIdSchema,
  DomainJourneyASTSchema,
  DomainStoryASTSchema,
  DomainStoryASTSyntaxSchema,
  DomainStoryStepSchema,
  JourneyPrerequisiteBindingSchema,
  ReadStorySchema,
  ReadStoryStepSchema,
  StoryCastBindingSchema,
  StoryFixtureASTSchema,
  StoryForkAnchorSchema,
  StoryInputSlotSchema,
  StoryInstanceOverridesSchema,
  StoryStepASTSchema,
  StoryStepIdSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import { assertValidDomainModel } from '@evidence/model-core';
import { EntityRefSchema, entityIdOf } from './resolveRef.js';
import { deleteStory, deleteJourney, requireStory } from './storyMutations.js';
import { deleteDomainStory } from './domainStoryMutations.js';
import {
  recordAssumptions,
  upsertDisputePlaybacks,
} from './storyReviewMutations.js';

const StepDraftSchema = StoryStepASTSchema.extend({
  actorRef: EntityRefSchema,
  workObjectRef: EntityRefSchema,
  targetActorRef: EntityRefSchema.optional(),
});
const CastDraftSchema = z
  .array(StoryCastBindingSchema.extend({ roleRef: EntityRefSchema }))
  .describe('本例中担当指定角色的人或机构的显示名。');
const FullStoryDraftSchema = DomainStoryASTSyntaxSchema.extend({
  primaryContextRef: EntityRefSchema,
  cast: CastDraftSchema.optional(),
  inputs: z
    .array(StoryInputSlotSchema.extend({ entityRef: EntityRefSchema }))
    .optional(),
  fixtures: z
    .array(StoryFixtureASTSchema.extend({ workObjectRef: EntityRefSchema }))
    .optional()
    .describe(
      '仅用于领域上下文中的参与方或标的物数据种子。已有合同、报价和履约凭证通过 prerequisites 与 basedOn 引用。',
    ),
  steps: z.array(StepDraftSchema).min(1),
});
const StepValues = StepDraftSchema.shape.values.removeDefault();
const StepPatchSchema = StepDraftSchema.partial()
  .required({ id: true })
  .extend({
    basedOn: StepDraftSchema.shape.basedOn.removeDefault().optional(),
    values: StepValues.optional().describe(
      '按顶层字段合并样本值，省略的字段保留。',
    ),
    removeValues: z
      .array(z.string().min(1))
      .min(1)
      .optional()
      .describe('明确要从样本删除的字段名。'),
    replaceValues: StepValues.optional().describe(
      '明确重建时整体替换样本值，空对象清空。',
    ),
  })
  .refine(
    ({ values, removeValues, replaceValues }) =>
      replaceValues === undefined ||
      (values === undefined && removeValues === undefined),
    'replaceValues 不能与 values 或 removeValues 同时使用。',
  )
  .refine(
    ({ values, removeValues }) =>
      !removeValues?.some((key) => Object.hasOwn(values ?? {}, key)),
    '同一步骤不能同时修改和删除同一演练字段。',
  );
const FulfillmentStoryItemSchema = z
  .strictObject({
    kind: z.literal('fulfillment'),
    story: FullStoryDraftSchema.optional(),
    storyId: DomainIdSchema.optional(),
    cast: CastDraftSchema.optional().describe(
      '替换本故事的角色显示名，空数组清空。',
    ),
    forkFrom: StoryForkAnchorSchema.optional(),
    steps: z
      .strictObject({
        upsert: z.array(StepPatchSchema).optional(),
        remove: z.array(StoryStepIdSchema).optional(),
        order: z.array(StoryStepIdSchema).min(1).optional(),
      })
      .optional(),
  })
  .refine(
    ({ story, storyId, steps, forkFrom, cast }) =>
      story
        ? !storyId && !steps && cast === undefined
        : Boolean(storyId && (steps || cast) && !forkFrom),
    '请提交完整 story，或使用 storyId 和 steps 或 cast 修改故事。',
  );
const StoryItemSchema = z.discriminatedUnion('kind', [
  FulfillmentStoryItemSchema,
  z.strictObject({
    kind: z.literal('read'),
    story: ReadStorySchema.extend({
      primaryContextRef: EntityRefSchema,
      steps: z
        .array(
          ReadStoryStepSchema.extend({
            actorRef: EntityRefSchema,
            targetEntityRef: EntityRefSchema,
            deniedActorRefs: z.array(EntityRefSchema).optional(),
          }),
        )
        .min(1),
    }),
  }),
  z.strictObject({
    kind: z.literal('domain'),
    story: AggregateStorySchema.extend({
      contextRef: EntityRefSchema,
      rootEntityRef: EntityRefSchema,
      steps: z
        .array(
          DomainStoryStepSchema.extend({
            actingRoleRef: EntityRefSchema,
            entityRef: EntityRefSchema,
          }),
        )
        .min(1),
    }),
  }),
]);
const JourneyDraftSchema = DomainJourneyASTSchema.extend({
  prerequisiteBindings: z
    .array(
      JourneyPrerequisiteBindingSchema.safeExtend({
        instanceOverrides: StoryInstanceOverridesSchema.extend({
          cast: CastDraftSchema.optional().describe(
            '只替换这次故事复用的角色显示名，空数组清空。',
          ),
        }).optional(),
      }),
    )
    .default([]),
});

export const UpsertStoriesInputSchema = z
  .strictObject({
    stories: z.array(StoryItemSchema).optional(),
    journeys: z.array(JourneyDraftSchema).optional(),
    descriptions: z
      .array(
        z.strictObject({
          type: z.enum(['journey', 'story', 'domain_story', 'read_story']),
          id: DomainIdSchema,
          description: z.string().regex(/\S/u).nullable(),
        }),
      )
      .optional()
      .describe('仅更新指定已有故事或旅程的说明；null 清空说明。'),
    assumptions: AssumptionSchema.array().optional(),
    disputePlaybacks: DisputePlaybackSchema.array().optional(),
  })
  .refine(
    (input) => Object.values(input).some((items) => items?.length),
    '请提交待保存的故事、旅程、假设或争议。',
  );
export const DeleteStoriesInputSchema = z
  .strictObject({
    storyIds: z.array(DomainIdSchema).optional(),
    journeyIds: z.array(DomainIdSchema).optional(),
    cascade: z.boolean().optional(),
    recycleDomainRefs: z.array(EntityRefSchema).optional(),
    deleteJourneys: z.boolean().optional(),
  })
  .refine(
    ({ storyIds, journeyIds }) =>
      Boolean(storyIds?.length || journeyIds?.length),
    '请提交待删除的故事或旅程。',
  );

function resolveStep(
  draft: DomainModelDocument,
  step: z.output<typeof StepDraftSchema>,
) {
  return {
    ...step,
    actorRef: entityIdOf(draft, step.actorRef),
    workObjectRef: entityIdOf(draft, step.workObjectRef),
    ...(step.targetActorRef && {
      targetActorRef: entityIdOf(draft, step.targetActorRef),
    }),
  };
}

function resolveCast(
  draft: DomainModelDocument,
  cast: z.output<typeof CastDraftSchema>,
) {
  return cast.map(({ roleRef, name }) => ({
    roleRef: entityIdOf(draft, roleRef),
    name,
  }));
}

function editSteps(
  draft: DomainModelDocument,
  story: z.output<typeof DomainStoryASTSchema>,
  edits: NonNullable<z.output<typeof FulfillmentStoryItemSchema>['steps']>,
) {
  const steps = new Map(story.steps.map((step) => [step.id, step]));
  for (const { removeValues, replaceValues, ...patch } of edits.upsert ?? []) {
    const existing = steps.get(patch.id);
    const values = replaceValues ?? { ...existing?.values, ...patch.values };
    for (const key of removeValues ?? []) {
      if (!Object.hasOwn(values, key))
        throw new Error(`找不到演练字段 ${story.id}#${patch.id}.${key}。`);
      delete values[key];
    }
    const next = StepDraftSchema.parse({ ...existing, ...patch, values });
    steps.set(patch.id, resolveStep(draft, next));
  }
  for (const id of edits.remove ?? []) {
    if (!steps.delete(id)) throw new Error(`Unknown step '${id}'`);
  }
  const order = edits.order;
  if (
    order &&
    (order.length !== steps.size ||
      new Set(order).size !== steps.size ||
      order.some((key) => !steps.has(key)))
  )
    throw new Error('Step order must include each local step exactly once');
  return order
    ? order.map((key, index) => ({ ...steps.get(key)!, sequence: index + 1 }))
    : [...steps.values()].sort((a, b) => a.sequence - b.sequence);
}

// Stories and assumptions can reference each other. Validate cross-references
// once all items have been staged in the operator's transaction.
function stageById<T extends { id: string }>(
  items: T[],
  next: T,
  createdIds: string[],
) {
  const index = items.findIndex(({ id }) => id === next.id);
  if (index >= 0) {
    items[index] = next;
    return;
  }
  items.push(next);
  createdIds.push(next.id);
}

export function upsertStories(
  draft: DomainModelDocument,
  input: z.output<typeof UpsertStoriesInputSchema>,
) {
  const createdIds: string[] = [];
  for (const item of input.stories ?? []) {
    if (item.kind === 'fulfillment') {
      if (!item.story) {
        const story = requireStory(draft, item.storyId!);
        const edited = DomainStoryASTSchema.parse({
          ...story,
          ...(item.cast && { cast: resolveCast(draft, item.cast) }),
          ...(item.steps && { steps: editSteps(draft, story, item.steps) }),
        });
        stageById(draft.stories, edited, createdIds);
        continue;
      }
      const source = item.story;
      const next = {
        ...source,
        primaryContextRef: entityIdOf(draft, source.primaryContextRef),
        ...(source.cast && { cast: resolveCast(draft, source.cast) }),
        ...(source.inputs && {
          inputs: source.inputs.map((slot) => ({
            ...slot,
            entityRef: entityIdOf(draft, slot.entityRef),
          })),
        }),
        ...(source.fixtures && {
          fixtures: source.fixtures.map((fact) => ({
            ...fact,
            workObjectRef: entityIdOf(draft, fact.workObjectRef),
          })),
        }),
        steps: source.steps.map((step) => resolveStep(draft, step)),
      };
      const story = DomainStoryASTSchema.parse(
        item.forkFrom
          ? { ...next, kind: 'breach_branch', forkedFrom: item.forkFrom }
          : next,
      );
      stageById(draft.stories, story, createdIds);
    } else if (item.kind === 'domain') {
      const source = item.story;
      draft.domainStories ??= [];
      stageById(
        draft.domainStories,
        {
          ...source,
          contextRef: entityIdOf(draft, source.contextRef),
          rootEntityRef: entityIdOf(draft, source.rootEntityRef),
          steps: source.steps.map((step) => ({
            ...step,
            actingRoleRef: entityIdOf(draft, step.actingRoleRef),
            entityRef: entityIdOf(draft, step.entityRef),
          })),
        },
        createdIds,
      );
    } else {
      const source = item.story;
      const next = {
        ...source,
        primaryContextRef: entityIdOf(draft, source.primaryContextRef),
        steps: source.steps.map((step) => ({
          ...step,
          actorRef: entityIdOf(draft, step.actorRef),
          targetEntityRef: entityIdOf(draft, step.targetEntityRef),
          ...(step.deniedActorRefs && {
            deniedActorRefs: step.deniedActorRefs.map((ref) =>
              entityIdOf(draft, ref),
            ),
          }),
        })),
      };
      stageById(draft.readStories, next, createdIds);
    }
  }
  for (const journey of input.journeys ?? []) {
    if (
      !journey.prerequisiteBindings.some(
        ({ instanceOverrides }) => instanceOverrides?.cast,
      )
    ) {
      stageById(draft.journeys, journey, createdIds);
      continue;
    }
    const prerequisiteBindings = journey.prerequisiteBindings.map((binding) => {
      const overrides = binding.instanceOverrides;
      return overrides?.cast
        ? {
            ...binding,
            instanceOverrides: {
              ...overrides,
              cast: resolveCast(draft, overrides.cast),
            },
          }
        : binding;
    });
    stageById(
      draft.journeys,
      DomainJourneyASTSchema.parse({ ...journey, prerequisiteBindings }),
      createdIds,
    );
  }
  for (const { type, id, description } of input.descriptions ?? []) {
    const items = {
      journey: draft.journeys,
      story: draft.stories,
      domain_story: draft.domainStories,
      read_story: draft.readStories,
    }[type];
    const current = items?.find((item) => item.id === id);
    if (!current)
      throw new Error(`找不到 ${type} ${id}，请核对目标类型和 ID。`);
    if (description === null) delete current.description;
    else current.description = description;
  }
  if (input.assumptions?.length)
    createdIds.push(...recordAssumptions(draft, input.assumptions).createdIds);
  if (input.disputePlaybacks?.length)
    createdIds.push(
      ...upsertDisputePlaybacks(draft, input.disputePlaybacks).createdIds,
    );
  assertValidDomainModel(draft);
  return { createdIds };
}

export function deleteStories(
  draft: DomainModelDocument,
  {
    storyIds = [],
    journeyIds = [],
    recycleDomainRefs,
    ...options
  }: z.output<typeof DeleteStoriesInputSchema>,
) {
  for (const id of new Set(journeyIds)) deleteJourney(draft, id);
  const refs = recycleDomainRefs?.map((ref) => entityIdOf(draft, ref));
  for (const id of new Set(storyIds)) {
    if (draft.domainStories?.some((story) => story.id === id))
      deleteDomainStory(draft, id);
    else if (draft.readStories.some((story) => story.id === id))
      draft.readStories = draft.readStories.filter((story) => story.id !== id);
    else deleteStory(draft, id, { ...options, recycleDomainRefs: refs });
  }
  return { createdIds: [] };
}
