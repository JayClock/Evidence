import {
  canonicalStepRef,
  decisionRequestRef,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '../model/graph.js';

import type { FlowStepTrace } from './types.js';

type DecisionRule = RuleAST & { kind: 'completion' | 'breach' };

/** A shared confirmation may decide different requests through distinct rules. */
export function whatIfDecisionRules(
  graph: DomainGraph,
  requestId: string,
  candidates: readonly RuleAST[] = graph.rules(),
): readonly DecisionRule[] {
  if (!graph.fulfillmentPair(requestId)) return [];
  return candidates
    .filter(
      (rule): rule is DecisionRule => decisionRequestRef(rule) === requestId,
    )
    .sort((a, b) => a.id.localeCompare(b.id));
}

export { whatIfDecisionRules as whatIfRulesForStep };

/** Collect causal dependents in replay order, not all later story steps. */
export function collectBlockedStorySteps(
  steps: readonly FlowStepTrace[],
  breachedStep: FlowStepTrace,
): readonly FlowStepTrace[] {
  const blocked = new Set([
    canonicalStepRef(breachedStep.storyId, breachedStep.stepId),
  ]);
  return steps
    .filter(({ sequence }) => sequence > breachedStep.sequence)
    .sort((a, b) => a.sequence - b.sequence)
    .filter((step) => {
      if (!step.basedOn.some((ref) => blocked.has(ref))) return false;
      blocked.add(canonicalStepRef(step.storyId, step.stepId));
      return true;
    });
}
