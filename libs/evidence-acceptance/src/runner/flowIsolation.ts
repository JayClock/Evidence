import type {
  SuiteFlow,
  SuiteStep,
} from '@evidence-poc/evidence-acceptance-compiler';

export function sliceFlow(
  flow: SuiteFlow,
  scope: string | ((step: SuiteStep) => boolean),
): SuiteFlow {
  const includes =
    typeof scope === 'string'
      ? (step: SuiteStep) => step.contextRef === scope
      : scope;
  const steps = new Set<string>();
  const captures = new Map<string, string>();
  for (const step of flow.steps)
    for (const variable of Object.keys(step.captures))
      captures.set(variable, step.ref);
  for (const step of [...flow.steps].reverse()) {
    if (!includes(step) && !steps.has(step.ref)) continue;
    steps.add(step.ref);
    step.dependencies.forEach((ref) => steps.add(ref));
    if (step.navigation.kind !== 'entry')
      steps.add(step.navigation.fromStepRef);
    for (const variable of Object.values(step.parameters)) {
      const ref = captures.get(variable);
      if (ref) steps.add(ref);
    }
  }
  return {
    ...flow,
    steps: flow.steps
      .filter(({ ref }) => steps.has(ref))
      .map((step) => {
        if (!step.asyncPoll) return step;
        return {
          ...step,
          asyncPoll: {
            ...step.asyncPoll,
            results: step.asyncPoll.results.filter(({ afterStepRef }) =>
              steps.has(afterStepRef),
            ),
          },
        };
      }),
  };
}
