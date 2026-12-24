import type { DeliveryRoute } from '@evidence/api/delivery';
import type { CapabilityCallResult } from '@evidence/fulfillment';
import type {
  DomainGraph,
  StoryStateChangeObservation,
} from '@evidence/model-core';
import { isCapabilityRole } from '@evidence/schema';

/** Capability effects are observed only through explicitly bound outputs of one invocation. */
export function collectCapabilityStateChanges(
  graph: DomainGraph,
  stepRef: string,
  capabilities: DeliveryRoute['capabilities'],
  results: Readonly<Record<string, CapabilityCallResult>>,
  changes: StoryStateChangeObservation[],
) {
  for (const { roleRef, roleKey, operation } of capabilities) {
    const role = graph.getEntity(roleRef);
    if (!isCapabilityRole(role)) continue;
    const contract = role.capabilities?.find(({ name }) => name === operation);
    const result = results[`${roleKey}.${operation}`];
    if (!contract?.storyStateChanges || !result?.ok) continue;
    for (const binding of contract.storyStateChanges) {
      const { entityRef, field, instanceIdOutput, beforeOutput, afterOutput } =
        binding;
      if (
        field === 'id' ||
        instanceIdOutput === beforeOutput ||
        instanceIdOutput === afterOutput ||
        beforeOutput === afterOutput ||
        !Object.hasOwn(result.outputs, instanceIdOutput) ||
        !Object.hasOwn(result.outputs, beforeOutput) ||
        !Object.hasOwn(result.outputs, afterOutput)
      )
        continue;
      const target = graph.attribute(entityRef, field);
      const identity = contract.outputs.find(
        ({ name }) => name === instanceIdOutput,
      );
      const before = contract.outputs.find(({ name }) => name === beforeOutput);
      const after = contract.outputs.find(({ name }) => name === afterOutput);
      if (
        !target ||
        identity?.valueType !== 'id' ||
        before?.valueType !== target.valueType ||
        after?.valueType !== target.valueType
      )
        continue;
      const instanceId = result.outputs[instanceIdOutput];
      if (typeof instanceId !== 'string' || !instanceId.trim()) continue;
      changes.push({
        entityRef,
        instanceId,
        field,
        before: result.outputs[beforeOutput],
        after: result.outputs[afterOutput],
        source: {
          kind: 'capability-observation',
          stepRef,
          roleRef,
          operation,
          instanceIdOutput,
          beforeOutput,
          afterOutput,
        },
      });
    }
  }
}
