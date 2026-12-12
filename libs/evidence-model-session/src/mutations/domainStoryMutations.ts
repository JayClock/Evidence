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
  const items = draft.domainStories ?? [];
  const domainStories = items.filter((item) => item.id !== storyId);
  if (domainStories.length === items.length)
    throw new Error(`Unknown domain story '${storyId}'`);
  assertValidDomainModel({ ...draft, domainStories });
  if (domainStories.length) draft.domainStories = domainStories;
  else delete draft.domainStories;
}
