import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';

type ChainStep = ChainSnapshot['steps'][number];

export function stepsThrough(steps: readonly ChainStep[], targetRef: string) {
  const required = new Set([targetRef]);
  // Walk the compiled topological order backwards to collect only ancestors.
  for (const step of [...steps].reverse()) {
    if (!required.has(step.ref)) continue;
    for (const ref of step.dependencies) required.add(ref);
    if (step.navigation.kind !== 'entry')
      required.add(step.navigation.fromStepRef);
  }
  // Domain seeds may be dependencies, but are not invocable steps.
  return steps.filter((step) => required.has(step.ref));
}
