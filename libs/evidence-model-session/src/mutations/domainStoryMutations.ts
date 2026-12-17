import { deleteStoryWithCascadeMutator } from './storyCascadeGc.js';
import type { DomainModelDocument } from '@evidence/schema';

export function deleteDomainStory(draft: DomainModelDocument, storyId: string) {
  if (!draft.domainStories?.some((s) => s.id === storyId))
    throw new Error(`Unknown domain story '${storyId}'`);
  deleteStoryWithCascadeMutator(draft, storyId);
}
