import {
  equalJsonData,
  type DomainModelDocument,
  type ReadStoryAST,
} from '@evidence/schema';
import type { MaintainReads } from './execute.js';

/** Reconcile companion stories in the author's transaction, never on open, undo or projection. */
export function createReadStorySynthesizer(
  project: (model: DomainModelDocument) => ReadStoryAST[],
): MaintainReads {
  return (before: DomainModelDocument, after: DomainModelDocument) => {
    if (
      equalJsonData(before.entities, after.entities) &&
      equalJsonData(before.relationships, after.relationships) &&
      equalJsonData(before.rules, after.rules) &&
      equalJsonData(before.stories, after.stories) &&
      equalJsonData(before.domainStories, after.domainStories) &&
      equalJsonData(before.journeys, after.journeys) &&
      equalJsonData(before.readStories, after.readStories)
    )
      return after.readStories;
    const generated = project(after);
    return equalJsonData(generated, after.readStories)
      ? after.readStories
      : generated;
  };
}
