import { canonicalStepRef, groupDefinedBy } from '@evidence/schema';
import type { FlowScenarioTrace, StoryStepLocation } from './types.js';

type StoryStep = {
  storyId: string;
  stepId: string;
  ref: string;
  origin: StoryStepLocation['sourceKind'];
};

export function storyStepLocation(
  snapshot: StoryStepLocation['snapshot'],
  flowId: string,
  step: StoryStep,
  journey?: boolean,
): StoryStepLocation {
  return {
    snapshot,
    flowId,
    stepKey: step.ref,
    storyId: step.storyId,
    authorStepRef: canonicalStepRef(step.storyId, step.stepId),
    ...(journey && { journeyId: flowId }),
    sourceKind: step.origin,
  };
}

export const storyLocationKey = (flowId: string, stepKey: string) =>
  JSON.stringify([flowId, stepKey]);

export function uniqueMatch<T>(items: readonly T[] | undefined): T | undefined {
  return items?.length === 1 ? items[0] : undefined;
}

/** Keep all candidates so duplicate expanded keys cannot resolve by insertion order. */
export function indexStorySteps<T extends { ref: string }>(
  steps: readonly T[],
) {
  return groupDefinedBy(steps, ({ ref }) => ref);
}

export function indexStoryEntitySteps<
  T extends { origin: StoryStepLocation['sourceKind'] },
  F extends { journey?: boolean; steps: readonly T[] },
>(flows: readonly F[], entityOf: (step: T) => string) {
  const entries: { flow: F; step: T }[] = [];
  for (const flow of flows) {
    for (const step of flow.steps) {
      if (flow.journey || step.origin === 'local') entries.push({ flow, step });
    }
  }
  return groupDefinedBy(entries, ({ step }) => entityOf(step));
}

export function matchesStoryLocation(
  actual: StoryStepLocation,
  expected: Pick<StoryStepLocation, 'flowId' | 'stepKey'> &
    Partial<StoryStepLocation>,
) {
  return (
    actual.flowId === expected.flowId &&
    actual.stepKey === expected.stepKey &&
    (expected.storyId === undefined || actual.storyId === expected.storyId) &&
    (expected.authorStepRef === undefined ||
      actual.authorStepRef === expected.authorStepRef) &&
    (expected.journeyId === undefined ||
      actual.journeyId === expected.journeyId) &&
    (expected.sourceKind === undefined ||
      actual.sourceKind === expected.sourceKind) &&
    (!expected.snapshot ||
      (actual.snapshot.modelId === expected.snapshot.modelId &&
        actual.snapshot.modelDigest === expected.snapshot.modelDigest))
  );
}

type ReadBinding = {
  ref: string;
  storyId: string;
  stepId: string;
  routeId: string;
};
export function readStoryRoute<T extends { method: string }>(
  binding: ReadBinding,
  routes: ReadonlyMap<string, T>,
) {
  if (canonicalStepRef(binding.storyId, binding.stepId) !== binding.ref) return;
  const route = routes.get(binding.routeId);
  return route?.method === 'GET' ? route : undefined;
}

/** Object relationships of a visible story occurrence, in reading order. */
export function* storyEntityOccurrences(flow: FlowScenarioTrace) {
  const facts = new Map<string, string>();
  for (const { ref, entityId } of flow.steps) facts.set(ref, entityId);
  for (const { ref, entityId } of flow.fixtures) facts.set(ref, entityId);
  let ordinal = 0;
  for (const step of flow.steps) {
    if (!flow.journey && step.origin !== 'local') continue;
    const related = [
      [step.entityId, 'receipt'],
      [step.actorRef, 'actor'],
      [step.targetActorRef, 'actor'],
      [step.responsibleRoleRef, 'responsible'],
      [step.contextRef, 'context'],
      ...step.basedOn.map((ref) => [facts.get(ref), 'basedOn'] as const),
    ] as const;
    yield { step, ordinal: ++ordinal, related };
  }
}

export function indexStoryFlowSteps<
  F extends { steps: readonly { ref: string }[] },
>(flows: readonly F[], flowIdOf: (flow: F) => string) {
  const byFlow = groupDefinedBy(flows, flowIdOf);
  const byStep = new Map<
    string,
    ReturnType<typeof indexStorySteps<F['steps'][number]>>
  >();
  for (const [id, matches] of byFlow) {
    const flow = uniqueMatch(matches);
    if (flow) byStep.set(id, indexStorySteps<F['steps'][number]>(flow.steps));
  }
  return { byFlow, byStep };
}
