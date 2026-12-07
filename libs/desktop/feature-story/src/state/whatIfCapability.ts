import {
  buildDeterministicWhatIfTriggers,
  whatIfRulesForStep,
  type WhatIfTrigger,
  type WhatIfTriggerEvaluation,
  type DomainGraph,
  type FlowStepTrace,
  type WhatIfTraceInput,
} from '@evidence-poc/evidence-model-core';
import {
  isEvidenceMoment,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { stepRef } from './storyForks';
import type { StoryScene } from '@evidence-poc/evidence-agent/browser';

export const hasWhatIfBreach = (evaluation?: WhatIfTriggerEvaluation) =>
  evaluation?.breached === true;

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
  readonly hasTriggers: boolean;
};

export type WhatIfCapability =
  | { readonly status: 'not_applicable'; readonly target?: WhatIfTarget }
  | { readonly status: 'story_only' }
  | {
      readonly status: 'eligible';
      readonly triggers: readonly WhatIfTrigger[];
    };

function requestTarget(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
  lookBack: boolean,
): WhatIfTarget | undefined {
  const { steps } = flow;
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
  const targetOf = (request: FlowStepTrace): WhatIfTarget => {
    const rules = whatIfRulesForStep(graph, request.entityId);
    return {
      sequence: request.sequence,
      entityLabel: request.entityLabel,
      hasTriggers:
        rules.length > 0 ||
        buildDeterministicWhatIfTriggers(graph, flow, request, rules).length >
          0,
    };
  };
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
      .sort(
        (a, b) => Number(a.origin !== 'local') - Number(b.origin !== 'local'),
      );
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
    requests.sort(
      (a, b) => Number(a.origin !== 'local') - Number(b.origin !== 'local'),
    );
  }
  let first: WhatIfTarget | undefined;
  for (const request of requests) {
    const target = targetOf(request);
    if (target.hasTriggers) return target;
    first ??= target;
  }
  return first;
}

export function evaluateWhatIfCapability(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
): WhatIfCapability {
  const entity = graph.getEntity(step.entityId);
  const lookBack = isEvidenceMoment(entity) && entity.kind !== 'contract';
  if (!isFulfillmentRequest(entity)) {
    const target = requestTarget(graph, flow, step, lookBack);
    return target
      ? { status: 'not_applicable', target }
      : { status: 'not_applicable' };
  }
  const triggers = buildDeterministicWhatIfTriggers(graph, flow, step);
  return triggers.length
    ? { status: 'eligible', triggers }
    : { status: 'story_only' };
}
