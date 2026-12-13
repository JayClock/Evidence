import {
  buildDeterministicWhatIfTriggers,
  type WhatIfTrigger,
  type WhatIfTriggerEvaluation,
  type WhatIfTraceInput,
} from '@evidence/fulfillment';
import type { DomainGraph, FlowStepTrace } from '@evidence/model-core';
import { isFulfillmentRequest } from '@evidence/schema';

export const hasWhatIfBreach = (evaluation?: WhatIfTriggerEvaluation) =>
  evaluation?.breached === true;

export type WhatIfCapability =
  | { readonly status: 'not_applicable' }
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
  if (!isFulfillmentRequest(entity)) return { status: 'not_applicable' };
  const triggers = buildDeterministicWhatIfTriggers(graph, flow, step);
  return triggers.length
    ? { status: 'eligible', triggers }
    : { status: 'story_only' };
}
