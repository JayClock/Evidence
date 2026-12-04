import {
  decisionRequestRef,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '../model/graph.js';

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
