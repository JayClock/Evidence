import { ruleRejectionContract } from '@evidence/schema';
import type { DomainGraph } from './graph.js';

export interface NegativeCoverageGap {
  id: string;
  code: 'negative_guard_uncovered';
  title: string;
  message: string;
  suggestion: string;
  targetNodeId: string;
  contextRef?: string;
  ruleRef?: string;
  capabilityOperation?: string;
}

/** CEL decision boundaries require examples; protocol and capability errors are derived. */
export function negativeCoverageGaps(
  graph: DomainGraph,
): NegativeCoverageGap[] {
  return graph
    .rules()
    .flatMap(({ id, kind, label, trigger, contextRef, counterexamples }) => {
      if (
        !trigger ||
        !ruleRejectionContract(kind) ||
        counterexamples?.length ||
        !graph.getEntity(trigger.subjectRef)
      )
        return [];
      const code = 'negative_guard_uncovered';
      return [
        {
          id: `${code}:${id}`,
          code,
          targetNodeId: trigger.subjectRef,
          contextRef,
          ruleRef: id,
          title: `规则「${label}」缺少拒收反例`,
          message:
            '可在规则的 counterexamples 中引用一条正向步骤，验证触发该规则时的拒收结果。',
          suggestion: '补充规则反例',
        },
      ];
    });
}
