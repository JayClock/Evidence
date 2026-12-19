import type { DomainModelDocument } from '@evidence/schema';
import type { BusinessStoryProjection, StoryScene } from '../story/types.js';
import type { FlowScenarioTrace } from '../trace/types.js';

export interface VariationAlignmentRow {
  readonly kind: 'shared_core' | 'variation_fork';
  readonly base?: StoryScene;
  readonly variant?: StoryScene;
}

/** A maximum-weight common subsequence preserves the actual order of each example. */
export function alignStoryVariations(
  base: BusinessStoryProjection,
  variant: BusinessStoryProjection,
): VariationAlignmentRow[] {
  const left = base.scenes;
  const right = variant.scenes;
  const authoredKey = (scene: StoryScene) =>
    JSON.stringify([scene.storyId, scene.stepId]);
  const operationKey = (scene: StoryScene) =>
    JSON.stringify([
      scene.activity.workObject.entityId,
      scene.activity.actor.roleId,
      scene.activity.verb,
      scene.activity.fulfillment?.phase,
    ]);
  const count = (
    scenes: readonly StoryScene[],
    keyOf: (scene: StoryScene) => string,
  ) => {
    const counts = new Map<string, number>();
    for (const scene of scenes) {
      const key = keyOf(scene);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  };
  const leftAuthored = count(left, authoredKey);
  const rightAuthored = count(right, authoredKey);
  const leftOperations = count(left, operationKey);
  const rightOperations = count(right, operationKey);
  const match = (a: StoryScene, b: StoryScene) => {
    const authored = authoredKey(a);
    if (a.stepRef && a.stepRef === b.stepRef && authored === authoredKey(b))
      return 4;
    if (
      authored === authoredKey(b) &&
      leftAuthored.get(authored) === 1 &&
      rightAuthored.get(authored) === 1
    )
      return 3;
    const operation = operationKey(a);
    if (
      operation === operationKey(b) &&
      leftOperations.get(operation) === 1 &&
      rightOperations.get(operation) === 1
    )
      return 2;
    return 0;
  };
  const scores = Array.from(
    { length: left.length + 1 },
    () => new Uint32Array(right.length + 1),
  );
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      const weight = match(left[i], right[j]);
      scores[i][j] = Math.max(
        scores[i + 1][j],
        scores[i][j + 1],
        weight ? weight + scores[i + 1][j + 1] : 0,
      );
    }
  }
  const rows: VariationAlignmentRow[] = [];
  let i = 0;
  let j = 0;
  let startLeft = 0;
  let startRight = 0;
  const emitFork = () => {
    for (const base of left.slice(startLeft, i))
      rows.push({ kind: 'variation_fork', base });
    for (const variant of right.slice(startRight, j))
      rows.push({ kind: 'variation_fork', variant });
  };
  while (i < left.length && j < right.length) {
    const weight = match(left[i], right[j]);
    if (weight && scores[i][j] === weight + scores[i + 1][j + 1]) {
      emitFork();
      rows.push({ kind: 'shared_core', base: left[i++], variant: right[j++] });
      startLeft = i;
      startRight = j;
    } else if (scores[i + 1][j] >= scores[i][j + 1]) i++;
    else j++;
  }
  i = left.length;
  j = right.length;
  emitFork();
  return rows;
}

export function variationExamples(
  document: DomainModelDocument,
  flows: readonly FlowScenarioTrace[],
  baseFlowId: string,
) {
  const base = flows.find(({ flowId }) => flowId === baseFlowId);
  const baseStoryId =
    document.journeys.find(({ id }) => id === baseFlowId)?.rootStoryId ??
    baseFlowId;
  if (
    base?.source !== 'authored' ||
    !document.stories.some(({ id }) => id === baseStoryId)
  )
    return [];
  const related = new Set(
    document.stories
      .filter(({ tags }) => tags?.includes(`variation:${baseStoryId}`))
      .map(({ id }) => id),
  );
  const journeyUses = (flow: FlowScenarioTrace, storyId: string) =>
    flow.steps.some((step) => step.storyId === storyId);
  const journeys = flows.filter(
    (flow) =>
      flow.journey &&
      flow.flowId !== baseFlowId &&
      (journeyUses(flow, baseStoryId) ||
        document.journeys.find(({ id }) => id === flow.flowId)?.rootStoryId ===
          baseStoryId),
  );
  const canCompare = (flow: FlowScenarioTrace) => {
    if (
      flow.flowId === baseFlowId ||
      flow.flowId === baseStoryId ||
      flow.source !== 'authored' ||
      flow.kind === 'breach_branch'
    )
      return false;
    return related.has(flow.flowId)
      ? !journeys.some((item) => journeyUses(item, flow.flowId))
      : journeys.includes(flow) ||
          (flow.primaryContextRef === base.primaryContextRef &&
            base.steps.some(({ entityId }) =>
              flow.steps.some((step) => step.entityId === entityId),
            ));
  };
  return flows
    .filter(canCompare)
    .map(({ flowId, flowTitle }) => ({ id: flowId, title: flowTitle }));
}
