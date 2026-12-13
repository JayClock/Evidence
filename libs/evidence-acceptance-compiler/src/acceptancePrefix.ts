import type { AcceptanceStep } from './types.js';

export function copyAcceptancePrefix(
  steps: readonly AcceptanceStep[],
  length: number,
): AcceptanceStep[] {
  const prefix = structuredClone(steps.slice(0, length));
  let refs: Set<string> | undefined;
  for (const step of prefix) {
    if (!step.asyncPoll) continue;
    const kept = (refs ??= new Set(prefix.map(({ ref }) => ref)));
    step.asyncPoll = {
      ...step.asyncPoll,
      results: step.asyncPoll.results.filter(({ afterStepRef }) =>
        kept.has(afterStepRef),
      ),
    };
  }
  return prefix;
}
