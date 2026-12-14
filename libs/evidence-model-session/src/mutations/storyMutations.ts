import {
  deleteStoryWithCascadeMutator,
  type StoryDeleteOptions,
} from './storyCascadeGc.js';
import {
  assertValidDomainModel,
  DomainStoryASTSchema,
  DomainJourneyASTSchema,
  type DomainJourneyAST,
  type DomainModelDocument,
  type DomainStoryAST,
  type StoryStepAST,
  type StoryForkAnchor,
} from '@evidence/schema';

export function upsertJourney(
  draft: DomainModelDocument,
  input: DomainJourneyAST,
): void {
  const journey = DomainJourneyASTSchema.parse(input);
  const existing = draft.journeys.some(({ id }) => id === journey.id);
  const journeys = existing
    ? draft.journeys.map((item) => (item.id === journey.id ? journey : item))
    : [...draft.journeys, journey];
  assertValidDomainModel({ ...draft, journeys });
  draft.journeys = journeys;
}

export function deleteJourney(draft: DomainModelDocument, id: string): void {
  const journeys = draft.journeys.filter((journey) => journey.id !== id);
  if (journeys.length === draft.journeys.length)
    throw new Error(`Unknown journey '${id}'`);
  assertValidDomainModel({ ...draft, journeys });
  draft.journeys = journeys;
}

export function requireStory(
  model: DomainModelDocument,
  id: string,
): DomainStoryAST {
  const story = model.stories.find((item) => item.id === id);
  if (!story) throw new Error(`Unknown story '${id}'`);
  return story;
}

/** Validate the prospective document before changing the transaction draft. */
function publish(draft: DomainModelDocument, stories: DomainStoryAST[]) {
  assertValidDomainModel({ ...draft, stories });
  draft.stories = stories;
}

export function createStory(
  draft: DomainModelDocument,
  input: DomainStoryAST,
): void {
  const { deliveryRevisions: _revisions, ...story } = input;
  publish(draft, [...draft.stories, DomainStoryASTSchema.parse(story)]);
}

export function replaceStory(
  draft: DomainModelDocument,
  input: DomainStoryAST,
): void {
  const old = requireStory(draft, input.id);
  const { deliveryRevisions: _revisions, ...story } = input;
  const next = DomainStoryASTSchema.parse({
    ...story,
    ...(old.deliveryRevisions && { deliveryRevisions: old.deliveryRevisions }),
  });
  publish(
    draft,
    draft.stories.map((story) => (story.id === next.id ? next : story)),
  );
}

export function upsertStoryStep(
  draft: DomainModelDocument,
  storyId: string,
  step: StoryStepAST,
): void {
  const story = requireStory(draft, storyId);
  const steps = [
    ...story.steps.filter((item) => item.id !== step.id),
    step,
  ].sort((a, b) => a.sequence - b.sequence);
  replaceStory(draft, { ...story, steps });
}
export function reorderStorySteps(
  draft: DomainModelDocument,
  storyId: string,
  ids: readonly string[],
): void {
  const story = requireStory(draft, storyId);
  const byId = new Map(story.steps.map((step) => [step.id, step]));
  if (
    ids.length !== byId.size ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !byId.has(id))
  )
    throw new Error('Step order must include each local step exactly once');
  replaceStory(draft, {
    ...story,
    steps: ids.map((id, i) => ({ ...byId.get(id)!, sequence: i + 1 })),
  });
}
export function removeStoryStep(
  draft: DomainModelDocument,
  storyId: string,
  stepId: string,
): void {
  const story = requireStory(draft, storyId);
  if (!story.steps.some((step) => step.id === stepId))
    throw new Error(`Unknown step '${stepId}'`);
  replaceStory(draft, {
    ...story,
    steps: story.steps.filter((step) => step.id !== stepId),
  });
}
export function forkStory(
  draft: DomainModelDocument,
  input: Omit<DomainStoryAST, 'type' | 'kind' | 'forkedFrom'> & {
    forkedFrom: StoryForkAnchor;
  },
): void {
  createStory(draft, {
    ...input,
    type: 'story',
    kind: 'breach_branch',
  });
}
export function deleteStory(
  draft: DomainModelDocument,
  storyId: string,
  options?: StoryDeleteOptions,
): void {
  deleteStoryWithCascadeMutator(draft, storyId, options);
}
