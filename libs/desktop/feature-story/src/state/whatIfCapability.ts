import {
  buildDeterministicFallbackChallenges,
  whatIfRulesForStep,
  type DomainGraph,
  type FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import {
  isEvidenceMoment,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { stepRef } from './storyForks';
import type {
  StoryScene,
  WhatIfChallenge,
  WhatIfResult,
} from '@evidence-poc/evidence-agent/browser';

export function hasWhatIfBreach(
  step: FlowStepTrace,
  result: WhatIfResult,
): boolean {
  if (step.entityKind !== 'fulfillment_request' || result.isSpeculative)
    return false;
  return (
    result.ruleOutcomes.some(
      ({ kind, result }) => kind === 'breach' && result,
    ) || result.completionGap?.requestId === step.entityId
  );
}

/** The projection lists direct prerequisites in causal order. */
export function blockedStoryScenes(
  scenes: readonly StoryScene[],
  breachedStep?: number,
) {
  const blocked = new Map<number, StoryScene>();
  if (breachedStep === undefined) return blocked;
  for (const scene of scenes) {
    if (
      scene.stepIndex > breachedStep &&
      scene.prerequisites.some(
        ({ previousStepIndex }) =>
          previousStepIndex === breachedStep || blocked.has(previousStepIndex),
      )
    ) {
      blocked.set(scene.stepIndex, scene);
    }
  }
  return blocked;
}

type WhatIfTarget = Pick<FlowStepTrace, 'sequence' | 'entityLabel'> & {
  readonly hasRules: boolean;
};

export type WhatIfCapability =
  | { readonly status: 'not_applicable'; readonly target?: WhatIfTarget }
  | { readonly status: 'missing_rules' }
  | {
      readonly status: 'eligible';
      readonly challenges: readonly WhatIfChallenge[];
    };

function requestTarget(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
  lookBack: boolean,
): WhatIfTarget | undefined {
  const requests = steps
    .filter(
      (candidate) =>
        (lookBack || candidate.sequence > step.sequence) &&
        isFulfillmentRequest(graph.getEntity(candidate.entityId)),
    )
    .sort(
      (a, b) =>
        Math.abs(a.sequence - step.sequence) -
        Math.abs(b.sequence - step.sequence),
    );
  const targetOf = ({ sequence, entityId, entityLabel }: FlowStepTrace) => ({
    sequence,
    entityLabel,
    hasRules: whatIfRulesForStep(graph, entityId).length > 0,
  });
  if (lookBack) {
    const ancestors = new Set(step.basedOn);
    // A proof can depend on its request through a confirmation or another proof.
    for (let i = steps.length - 1; i >= 0; i--) {
      const prior = steps[i]!;
      if (prior.sequence < step.sequence && ancestors.has(stepRef(prior)))
        for (const ref of prior.basedOn) ancestors.add(ref);
    }
    const priorRequests = requests
      .filter((candidate) => candidate.sequence < step.sequence)
      .sort((a, b) => Number(a.inherited) - Number(b.inherited));
    const isAncestor = (candidate: FlowStepTrace) =>
      ancestors.has(stepRef(candidate));
    const ownsEvidence = (candidate: FlowStepTrace) => {
      const pair = graph.fulfillmentPair(candidate.entityId)!;
      return [...pair.confirmations, ...pair.proofs].some(
        ({ id }) => id === step.entityId,
      );
    };
    const related =
      priorRequests.find(
        (candidate) => isAncestor(candidate) && ownsEvidence(candidate),
      ) ??
      priorRequests.find(isAncestor) ??
      priorRequests.find(ownsEvidence);
    if (related) return targetOf(related);
  } else {
    requests.sort((a, b) => Number(a.inherited) - Number(b.inherited));
  }
  let first: WhatIfTarget | undefined;
  for (const request of requests) {
    const target = targetOf(request);
    if (target.hasRules) return target;
    first ??= target;
  }
  return first;
}

export function evaluateWhatIfCapability(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
): WhatIfCapability {
  const entity = graph.getEntity(step.entityId);
  if (!isFulfillmentRequest(entity)) {
    const target = requestTarget(graph, steps, step, isEvidenceMoment(entity));
    return target
      ? { status: 'not_applicable', target }
      : { status: 'not_applicable' };
  }
  const rules = whatIfRulesForStep(graph, step.entityId);
  if (rules.length === 0) {
    return { status: 'missing_rules' };
  }
  return {
    status: 'eligible',
    challenges: buildDeterministicFallbackChallenges(graph, steps, step, rules),
  };
}
