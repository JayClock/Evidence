import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

/** Resolve validation array offsets against the snapshot that produced them. */
export function storyIssueLocation(model: DomainModelDocument, path: string) {
  const match =
    /^stories\[(\d+)\](?:\.(steps|fixtures)\[(\d+)\])?(?:\.(.*))?$/u.exec(path);
  if (!match) return undefined;
  const story = model.stories[Number(match[1])];
  if (!story) return undefined;
  const collection = match[2];
  const index = Number(match[3]);
  return {
    story,
    stepId: collection === 'steps' ? story.steps[index]?.id : undefined,
    fixtureId:
      collection === 'fixtures' ? story.fixtures?.[index]?.id : undefined,
    field: match[4] ?? '',
  };
}
