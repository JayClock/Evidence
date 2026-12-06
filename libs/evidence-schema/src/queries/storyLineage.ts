import type {
  DomainStoryAST,
  StoryFixtureAST,
  StoryStepAST,
} from '../model/story.js';

export interface OwnedStoryStep {
  storyId: string;
  step: StoryStepAST;
}

export interface OwnedStoryFixture {
  storyId: string;
  fixture: StoryFixtureAST;
}

/** A bare fact ID belongs to the story which authored the reference. */
export const canonicalStepRef = (storyId: string, stepRef: string): string =>
  stepRef.includes('#') ? stepRef : `${storyId}#${stepRef}`;

function storyLineage(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
): { story: DomainStoryAST; through?: string }[] {
  const seen = new Set<string>();
  const lineage: { story: DomainStoryAST; through?: string }[] = [];
  let id = storyId;
  let through: string | undefined;
  for (;;) {
    if (seen.has(id)) throw new Error(`cyclic story lineage at '${id}'`);
    seen.add(id);
    const story = stories.get(id);
    if (!story) throw new Error(`unknown story '${id}'`);
    if (
      through !== undefined &&
      !story.steps.some((step) => step.id === through)
    )
      throw new Error(`unknown fork anchor '${id}#${through}'`);
    lineage.push({ story, through });
    if (!story.forkedFrom) break;
    id = story.forkedFrom.storyId;
    through = story.forkedFrom.stepId;
  }
  return lineage.reverse();
}

/** Each anchor includes its parent's local evidence step. */
export function storyLineageSteps(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
): OwnedStoryStep[] {
  return storyLineage(stories, storyId).flatMap(({ story, through }) => {
    const steps = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const end =
      through === undefined
        ? steps.length
        : steps.findIndex((step) => step.id === through) + 1;
    return steps.slice(0, end).map((step) => ({ storyId: story.id, step }));
  });
}

/** Fixtures are established in authored order, from the oldest ancestor onward. */
export function storyLineageFixtures(
  stories: ReadonlyMap<string, DomainStoryAST>,
  storyId: string,
): OwnedStoryFixture[] {
  return storyLineage(stories, storyId).flatMap(({ story }) =>
    (story.fixtures ?? []).map((fixture) => ({ storyId: story.id, fixture })),
  );
}
