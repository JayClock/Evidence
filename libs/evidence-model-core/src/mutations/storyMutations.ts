import {
  assertValidDomainModel,
  DomainStoryASTSchema,
  isDomainId,
  type DomainModelDocument,
  type DomainStoryAST,
  type StoryFixtureAST,
  type StoryStepAST,
  type StoryForkAnchor,
} from '@evidence-poc/evidence-schema';
import { modelIds } from './guards.js';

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
  publish(draft, [...draft.stories, DomainStoryASTSchema.parse(input)]);
}

export function replaceStory(
  draft: DomainModelDocument,
  input: DomainStoryAST,
): void {
  requireStory(draft, input.id);
  const next = DomainStoryASTSchema.parse(input);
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
    kind?: 'breach_branch' | 'negative';
    forkedFrom: StoryForkAnchor;
  },
): void {
  createStory(draft, {
    ...input,
    type: 'story',
    kind: input.kind ?? 'breach_branch',
  });
}
export function deleteStory(draft: DomainModelDocument, storyId: string): void {
  requireStory(draft, storyId);
  publish(
    draft,
    draft.stories.filter((story) => story.id !== storyId),
  );
}

function scenarioId(draft: DomainModelDocument, title: string): string {
  if (draft.stories.some((story) => story.title === title))
    throw new Error('请填写未使用的场景名称。');
  const occupied = modelIds(draft);
  if (isDomainId(title) && !occupied.has(title)) return title;
  let serial = 1;
  while (occupied.has(`story-${serial}`)) serial++;
  return `story-${serial}`;
}

export function createScenario(
  draft: DomainModelDocument,
  title: string,
  steps: StoryStepAST[],
  fixtures?: StoryFixtureAST[],
): string {
  const id = scenarioId(draft, title);
  createStory(draft, {
    type: 'story',
    kind: 'primary',
    id,
    title,
    steps,
    ...(fixtures && { fixtures }),
  });
  return id;
}

export function copyScenario(
  draft: DomainModelDocument,
  storyId: string,
  title: string,
): string {
  const source = requireStory(draft, storyId);
  const id = scenarioId(draft, title);
  const prefix = `${storyId}#`;
  const localRef = (ref: string) =>
    ref.startsWith(prefix) ? ref.slice(prefix.length) : ref;
  const copyCaptures = (pathParameters: StoryStepAST['pathParameters']) =>
    pathParameters && {
      pathParameters: Object.fromEntries(
        Object.entries(pathParameters).map(([name, capture]) => [
          name,
          { ...capture, stepRef: localRef(capture.stepRef) },
        ]),
      ),
    };
  const steps = source.steps.map((step) => ({
    ...step,
    basedOn: (step.basedOn ?? []).map(localRef),
    ...copyCaptures(step.pathParameters),
  }));
  const fixtures = source.fixtures?.map((fixture) => ({
    ...fixture,
    ...(fixture.dependsOn && { dependsOn: fixture.dependsOn.map(localRef) }),
    ...copyCaptures(fixture.pathParameters),
  }));
  createStory(draft, {
    ...source,
    id,
    title,
    steps,
    ...(fixtures && { fixtures }),
  });
  return id;
}
