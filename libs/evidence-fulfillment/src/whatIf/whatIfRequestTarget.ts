import {
  isEvidenceMoment,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import {
  whatIfRulesForStep,
  type DomainGraph,
  type FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import { buildDeterministicWhatIfTriggers } from './whatIfTriggers.js';
import type { WhatIfTraceInput } from './whatIfScenario.js';

type WhatIfTarget = Pick<FlowStepTrace, 'sequence' | 'entityLabel'> & {
  readonly hasTriggers: boolean;
};

export function resolveWhatIfRequestTarget(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
): WhatIfTarget | undefined {
  const entity = graph.getEntity(step.entityId);
  if (isFulfillmentRequest(entity)) return undefined;
  const lookBack = isEvidenceMoment(entity) && entity.kind !== 'contract';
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
      if (prior.sequence < step.sequence && ancestors.has(prior.ref))
        for (const ref of prior.basedOn) ancestors.add(ref);
    }
    const priorRequests = requests
      .filter((candidate) => candidate.sequence < step.sequence)
      .sort(
        (a, b) => Number(a.origin !== 'local') - Number(b.origin !== 'local'),
      );
    const isAncestor = (candidate: FlowStepTrace) =>
      ancestors.has(candidate.ref);
    const ownsEvidence = (candidate: FlowStepTrace) => {
      const pair = graph.fulfillmentPair(candidate.entityId);
      if (!pair) return false;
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
