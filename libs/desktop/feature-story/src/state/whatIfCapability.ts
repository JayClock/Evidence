import {
  buildDeterministicWhatIfTriggers,
  resolveWhatIfRequestTarget,
  type WhatIfTrigger,
  type WhatIfTriggerEvaluation,
  type WhatIfTraceInput,
} from '@evidence-poc/evidence-fulfillment';
import type {
  DomainGraph,
  FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import { isFulfillmentRequest } from '@evidence-poc/evidence-schema';

export const hasWhatIfBreach = (evaluation?: WhatIfTriggerEvaluation) =>
  evaluation?.breached === true;

export type WhatIfCapability =
  | {
      readonly status: 'not_applicable';
      readonly target?: NonNullable<
        ReturnType<typeof resolveWhatIfRequestTarget>
      >;
    }
  | { readonly status: 'story_only' }
  | {
      readonly status: 'eligible';
      readonly triggers: readonly WhatIfTrigger[];
    };

export function evaluateWhatIfCapability(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
): WhatIfCapability {
  const entity = graph.getEntity(step.entityId);
  if (!isFulfillmentRequest(entity)) {
    const target = resolveWhatIfRequestTarget(graph, flow, step);
    return target
      ? { status: 'not_applicable', target }
      : { status: 'not_applicable' };
  }
  const triggers = buildDeterministicWhatIfTriggers(graph, flow, step);
  return triggers.length
    ? { status: 'eligible', triggers }
    : { status: 'story_only' };
}
