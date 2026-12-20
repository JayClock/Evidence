import type { DerivedRule, SkippedDerivation } from './types.js';

const sourceKey = (flowId: string, stepRef: string) =>
  JSON.stringify([flowId, stepRef]);

export function createSkippedDerivationRecorder(
  skipped: SkippedDerivation[],
  rule: DerivedRule,
  reason: string,
) {
  const sources = new Set<string>();
  for (const skip of skipped)
    if (skip.rule === rule)
      sources.add(sourceKey(skip.sourceFlowId, skip.sourceStepRef));
  return (sourceFlowId: string, sourceStepRef: string) => {
    const key = sourceKey(sourceFlowId, sourceStepRef);
    if (sources.has(key)) return;
    sources.add(key);
    skipped.push({ rule, sourceFlowId, sourceStepRef, reason });
  };
}
