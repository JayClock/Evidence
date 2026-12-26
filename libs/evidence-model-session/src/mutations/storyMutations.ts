import { fail } from './guards.js';
import {
  deleteStoryWithCascadeMutator,
  type StoryDeleteOptions,
} from './storyCascadeGc.js';
import { assertValidDomainModel } from '@evidence/model-core';
import {
  DomainStoryASTSchema,
  DomainJourneyASTSchema,
  type DomainJourneyAST,
  type DomainModelDocument,
  type DomainStoryAST,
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
    fail('journey.notFound', `Unknown journey '${id}'`, [], {
      kind: 'journey',
      reference: id,
    });
  assertValidDomainModel({ ...draft, journeys });
  draft.journeys = journeys;
}

export function requireStory(
  model: DomainModelDocument,
  id: string,
): DomainStoryAST {
  const story = model.stories.find((item) => item.id === id);
  if (!story)
    fail('story.notFound', `Unknown story '${id}'`, [], {
      kind: 'story',
      reference: id,
    });
  return story;
}

export function createStory(
  draft: DomainModelDocument,
  input: DomainStoryAST,
): void {
  const stories = [...draft.stories, DomainStoryASTSchema.parse(input)];
  assertValidDomainModel({ ...draft, stories });
  draft.stories = stories;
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
