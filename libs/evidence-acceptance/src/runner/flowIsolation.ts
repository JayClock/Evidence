import type { SuiteFlow, SuiteStep } from '../compiler/types.js';

export function isolateIds(flow: SuiteFlow, prefix: string): SuiteFlow {
  const ids = new Map<string, string>();
  for (const step of flow.steps) {
    if (step.route.method !== 'POST' || step.status < 200 || step.status >= 300)
      continue;
    const id = Object.hasOwn(step.inputs, 'id') ? step.inputs.id : undefined;
    if (typeof id === 'string' && id) ids.set(id, `${prefix}-${id}`);
  }
  const rewrite = (value: unknown): unknown => {
    if (typeof value === 'string') return ids.get(value) ?? value;
    if (Array.isArray(value)) return value.map(rewrite);
    if (value !== null && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, rewrite(entry)]),
      );
    return value;
  };
  const data = (value: Record<string, unknown>) =>
    rewrite(value) as Record<string, unknown>;
  return {
    ...flow,
    steps: flow.steps.map((step) => ({
      ...step,
      inputs: data(step.inputs),
      assertions: data(step.assertions),
      ...(step.capabilityResults && {
        capabilityResults: Object.fromEntries(
          Object.entries(step.capabilityResults).map(([key, result]) => [
            key,
            result.ok
              ? { ...result, outputs: data({ ...result.outputs }) }
              : result,
          ]),
        ),
      }),
    })),
  };
}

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
