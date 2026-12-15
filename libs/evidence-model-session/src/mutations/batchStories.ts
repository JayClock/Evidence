import { z } from 'zod';
import {
  AggregateStorySchema,
  AssumptionSchema,
  DisputePlaybackSchema,
  DomainIdSchema,
  DomainJourneyASTSchema,
  DomainStoryASTSyntaxSchema,
  DomainStoryStepSchema,
  ReadStorySchema,
  ReadStoryStepSchema,
  StoryFixtureASTSchema,
  StoryForkAnchorSchema,
  StoryInputSlotSchema,
  StoryStepASTSchema,
  StoryStepIdSchema,
  assertValidDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import { EntityRefSchema, entityIdOf } from './resolveRef.js';
import {
  createStory,
  deleteStory,
  deleteJourney,
  forkStory,
  replaceStory,
  requireStory,
  upsertJourney,
} from './storyMutations.js';
import {
  upsertDomainStory,
  deleteDomainStory,
} from './domainStoryMutations.js';
import {
  recordAssumptions,
  upsertDisputePlaybacks,
} from './storyReviewMutations.js';

const StepDraftSchema = StoryStepASTSchema.extend({
  actorRef: EntityRefSchema,
  workObjectRef: EntityRefSchema,
  targetActorRef: EntityRefSchema.optional(),
});
const FullStoryDraftSchema = DomainStoryASTSyntaxSchema.extend({
  primaryContextRef: EntityRefSchema,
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
const StepPatchSchema = StepDraftSchema.partial()
  .required({ id: true })
  .extend({
    basedOn: StepDraftSchema.shape.basedOn.removeDefault().optional(),
    values: StepDraftSchema.shape.values.removeDefault().optional(),
  });
const FulfillmentStoryItemSchema = z
  .strictObject({
    kind: z.literal('fulfillment'),
    story: FullStoryDraftSchema.optional(),
    storyId: DomainIdSchema.optional(),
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
    ({ story, storyId, steps, forkFrom }) =>
      story ? !storyId && !steps : Boolean(storyId && steps && !forkFrom),
    '请提交完整 story，或使用 storyId 和 steps 修改本地步骤。',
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
export const UpsertStoriesInputSchema = z
  .strictObject({
    stories: z.array(StoryItemSchema).optional(),
    journeys: z.array(DomainJourneyASTSchema).optional(),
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

function editSteps(
  draft: DomainModelDocument,
  id: string,
  edits: NonNullable<z.output<typeof FulfillmentStoryItemSchema>['steps']>,
) {
  const story = requireStory(draft, id);
  const steps = new Map(story.steps.map((step) => [step.id, step]));
  for (const patch of edits.upsert ?? [])
    steps.set(
      patch.id,
      resolveStep(
        draft,
        StepDraftSchema.parse({ ...steps.get(patch.id), ...patch }),
      ),
    );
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
  replaceStory(draft, {
    ...story,
    steps: order
      ? order.map((key, index) => ({ ...steps.get(key)!, sequence: index + 1 }))
      : [...steps.values()].sort((a, b) => a.sequence - b.sequence),
  });
}

export function upsertStories(
  draft: DomainModelDocument,
  input: z.output<typeof UpsertStoriesInputSchema>,
) {
  const createdIds: string[] = [];
  for (const item of input.stories ?? []) {
    const story = item.story;
    if (item.kind === 'fulfillment') {
      if (!item.story) {
        editSteps(draft, item.storyId!, item.steps!);
        continue;
      }
      const source = item.story;
      const next = {
        ...source,
        primaryContextRef: entityIdOf(draft, source.primaryContextRef),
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
      if (draft.stories.some(({ id }) => id === next.id)) {
        replaceStory(
          draft,
          item.forkFrom
            ? { ...next, kind: 'breach_branch', forkedFrom: item.forkFrom }
            : next,
        );
        continue;
      }
      if (item.forkFrom)
        forkStory(draft, { ...next, forkedFrom: item.forkFrom });
      else createStory(draft, next);
    } else if (item.kind === 'domain') {
      const source = item.story;
      createdIds.push(
        ...upsertDomainStory(draft, {
          ...source,
          contextRef: entityIdOf(draft, source.contextRef),
          rootEntityRef: entityIdOf(draft, source.rootEntityRef),
          steps: source.steps.map((step) => ({
            ...step,
            actingRoleRef: entityIdOf(draft, step.actingRoleRef),
            entityRef: entityIdOf(draft, step.entityRef),
          })),
        }).createdIds,
      );
      continue;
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
      const index = draft.readStories.findIndex(({ id }) => id === source.id);
      if (index >= 0) {
        draft.readStories[index] = next;
        continue;
      }
      draft.readStories.push(next);
    }
    createdIds.push(story!.id);
  }
  for (const journey of input.journeys ?? []) {
    if (!draft.journeys.some(({ id }) => id === journey.id))
      createdIds.push(journey.id);
    upsertJourney(draft, journey);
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
