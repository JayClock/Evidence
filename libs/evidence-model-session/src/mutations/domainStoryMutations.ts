import { deleteStoryWithCascadeMutator } from './storyCascadeGc.js';
import {
  assertValidDomainModel,
  type AggregateStory,
  type DomainModelDocument,
} from '@evidence/schema';

export function upsertDomainStory(
  draft: DomainModelDocument,
  story: AggregateStory,
) {
  const items = draft.domainStories ?? [];
  const exists = items.some((item) => item.id === story.id);
  const domainStories = exists
    ? items.map((item) => (item.id === story.id ? story : item))
    : [...items, story];
  assertValidDomainModel({ ...draft, domainStories });
  draft.domainStories = domainStories;
  return { createdIds: exists ? [] : [story.id] };
}
export function deleteDomainStory(draft: DomainModelDocument, storyId: string) {
  if (!draft.domainStories?.some((s) => s.id === storyId))
    throw new Error(`Unknown domain story '${storyId}'`);
  deleteStoryWithCascadeMutator(draft, storyId);
}
