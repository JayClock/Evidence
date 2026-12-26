import { isDeepStrictEqual } from 'node:util';
import { synthesizeReadStories } from '@evidence/api';
import type { DomainModelDocument } from '@evidence/schema';

export function readStoriesMatchAuthorizedWrite(
  before: DomainModelDocument['readStories'],
  after: DomainModelDocument,
  exposeTopLevelCollections?: boolean,
) {
  if (isDeepStrictEqual(before, after.readStories)) return true;
  // Recompute from the authorized graph and original read stories. Trusting
  // the saved origins would let an unrelated edit pass as a generated story.
  const projected = synthesizeReadStories(
    { ...after, readStories: before },
    { exposeTopLevelCollections },
  );
  return isDeepStrictEqual(projected, after.readStories);
}
