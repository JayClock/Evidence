import { decisionRequestRef, type RuleAST } from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';

import type { FlowScenarioTrace, FlowStepTrace } from './types.js';

type DecisionRule = RuleAST & { kind: 'completion' | 'breach' };

/** A shared confirmation may decide different requests through distinct rules. */
export function whatIfRulesForStep(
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

interface StoryInterruption {
  readonly blockedEntityIds?: readonly string[];
  readonly adjudication?: {
    readonly stepRef: string;
    /** Exact successful occurrences, including the review itself. */
    readonly acceptedStepRefs: readonly string[];
  };
}

/** Collect causal dependents in replay order, not all later story steps. */
export function collectBlockedStorySteps(
  flow: Pick<FlowScenarioTrace, 'steps' | 'source'>,
  breachedStep: FlowStepTrace,
  { blockedEntityIds, adjudication }: StoryInterruption = {},
): readonly FlowStepTrace[] {
  const following = flow.steps
    .filter(({ sequence }) => sequence > breachedStep.sequence)
    .sort((a, b) => a.sequence - b.sequence);
  // A synthesized flow projects one step per entity. An authored flow can
  // replay a contract multiple times, each with its own dependencies.
  if (flow.source === 'structural' && blockedEntityIds) {
    const blocked = new Set(blockedEntityIds);
    return following.filter(({ entityId }) => blocked.has(entityId));
  }
  const blocked = new Set([breachedStep.ref]);
  const accepted = adjudication && new Set(adjudication.acceptedStepRefs);
  // The review was successfully issued, but its verdict cannot satisfy the
  // obligation. Propagate to its consumers without blocking the review itself.
  if (adjudication) blocked.add(adjudication.stepRef);
  return following.filter((step) => {
    if (accepted?.has(step.ref)) return false;
    if (!step.basedOn.some((ref) => blocked.has(ref))) return false;
    blocked.add(step.ref);
    return true;
  });
}
