import { canonicalStepRef, equalJsonData } from '@evidence/schema';
import type { BusinessStoryProjection, StoryScene } from './types.js';

export interface StoryStepDiff {
  readonly fieldDiffs: Readonly<
    Record<string, { before: string; after: string }>
  >;
  readonly narrationChanged: boolean;
}

export interface StoryProjectionDiff {
  readonly addedStepIds: readonly string[];
  readonly removedStepIds: readonly string[];
  readonly modifiedStepIds: readonly string[];
  readonly addedStepKeys: ReadonlySet<string>;
  readonly changedAssumptionIds: readonly string[];
  readonly removedScenes: readonly StoryScene[];
  readonly modifiedSteps: ReadonlyMap<string, StoryStepDiff>;
}

export const storyProjectionStepKey = (scene: StoryScene): string =>
  scene.stepRef ?? canonicalStepRef(scene.storyId, scene.stepId);

const fieldsOf = ({ documentCard }: StoryScene) =>
  new Map(
    [...documentCard.submittedFields, ...documentCard.systemFields].map(
      ({ name, value }) => [name, value],
    ),
  );

export function computeStoryProjectionDiff(
  before: BusinessStoryProjection | undefined,
  after: BusinessStoryProjection | undefined,
): StoryProjectionDiff {
  const previous = new Map(
    before?.scenes.map((scene) => [storyProjectionStepKey(scene), scene]),
  );
  const addedStepIds = new Set<string>();
  const addedStepKeys = new Set<string>();
  const modifiedStepIds = new Set<string>();
  const modifiedSteps = new Map<string, StoryStepDiff>();
  for (const scene of after?.scenes ?? []) {
    const key = storyProjectionStepKey(scene);
    const original = previous.get(key);
    previous.delete(key);
    if (!original) {
      addedStepIds.add(scene.stepId);
      addedStepKeys.add(key);
      continue;
    }
    const oldFields = fieldsOf(original);
    const newFields = fieldsOf(scene);
    const fieldDiffs = Object.fromEntries(
      [...new Set([...oldFields.keys(), ...newFields.keys()])].flatMap(
        (name) => {
          const left = oldFields.get(name);
          const right = newFields.get(name);
          return left === right
            ? []
            : [[name, { before: left ?? '', after: right ?? '' }]];
        },
      ),
    );
    const narrationChanged = !equalJsonData(
      original.narrative,
      scene.narrative,
    );
    if (
      Object.keys(fieldDiffs).length ||
      narrationChanged ||
      original.stepIndex !== scene.stepIndex ||
      original.stepHash !== scene.stepHash ||
      !equalJsonData(original.timing, scene.timing) ||
      !equalJsonData(original.activity, scene.activity)
    ) {
      modifiedStepIds.add(scene.stepId);
      modifiedSteps.set(key, { fieldDiffs, narrationChanged });
    }
  }
  const previousAssumptions = new Map(
    before?.assumptions?.map((item) => [item.id, item]),
  );
  const nextAssumptions = new Map(
    after?.assumptions?.map((item) => [item.id, item]),
  );
  const changedAssumptionIds = [
    ...new Set([...previousAssumptions.keys(), ...nextAssumptions.keys()]),
  ].filter(
    (id) =>
      !equalJsonData(previousAssumptions.get(id), nextAssumptions.get(id)),
  );
  const removedScenes = [...previous.values()];
  return {
    addedStepIds: [...addedStepIds],
    removedStepIds: [...new Set(removedScenes.map(({ stepId }) => stepId))],
    modifiedStepIds: [...modifiedStepIds],
    addedStepKeys,
    removedScenes,
    changedAssumptionIds,
    modifiedSteps,
  };
}
