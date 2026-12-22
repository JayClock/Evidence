import type { DeliveryExample } from '@evidence/api/delivery';
import { digestOf } from '@evidence/model-core';
import { equalJsonData } from '@evidence/schema';
import type {
  AcceptanceProjection,
  AcceptanceStep,
  CompiledExample,
} from './types.js';

export function bindCompiledExample(
  examples: Map<string, CompiledExample>,
  step: AcceptanceStep,
  value: Record<string, unknown>,
) {
  const origin = step.provenance;
  if (!origin) throw new Error(`Missing example origin for ${step.ref}`);
  const fact = { origin, value };
  const ref = digestOf(fact);
  if (!examples.has(ref)) examples.set(ref, fact);
  step.exampleRef = ref;
}

/** Public examples belong to the exact authored call selected by the API projection. */
export function projectCompiledExample({
  flows,
  examples,
}: Pick<AcceptanceProjection, 'flows' | 'examples'>) {
  const authored = new Map<string, Map<string, AcceptanceStep>>();
  for (const flow of flows) {
    if (flow.origin !== 'authored') continue;
    if (authored.has(flow.id)) throw new Error(`Duplicate flow ${flow.id}`);
    const steps = new Map<string, AcceptanceStep>();
    for (const step of flow.steps) {
      if (steps.has(step.ref))
        throw new Error(`Duplicate occurrence ${flow.id}/${step.ref}`);
      steps.set(step.ref, step);
    }
    authored.set(flow.id, steps);
  }
  return (example: DeliveryExample): DeliveryExample | false => {
    const step = authored.get(example.flowId)?.get(example.occurrenceId);
    if (!step?.exampleRef) return false;
    const fact = examples.get(step.exampleRef);
    if (!fact || !equalJsonData(fact.origin, step.provenance))
      throw new Error(
        `Invalid example binding ${example.flowId}/${example.occurrenceId}`,
      );
    const { origin } = fact;
    if (
      origin.storyId !== example.storyId ||
      origin.stepRef !== example.stepId ||
      (origin.kind === 'fixture'
        ? origin.purpose !== 'preflight'
        : origin.purpose !== undefined)
    )
      return false;
    // The request lifecycle belongs to the scenario. Public resource samples
    // retain the declared business fields, independent of the replay clock.
    let value = fact.value;
    if (
      step.route.requestRef === step.route.entityRef &&
      'requestState' in value
    ) {
      const { requestState: _state, ...fields } = value;
      value = fields;
    }
    return {
      ...example,
      ...(example.inputs && { inputs: step.inputs }),
      value,
    };
  };
}
