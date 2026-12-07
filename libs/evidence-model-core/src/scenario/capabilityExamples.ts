import type { DeliveryCapabilityRequirement } from '../delivery/capabilities.js';
import type { CapabilityCallResult } from '../runtime/types.js';

/** Each observed output belongs to the operation that produced it, including output aliases. */
export function exampleCapabilityResults(
  contracts: readonly DeliveryCapabilityRequirement[],
  values: Readonly<Record<string, unknown>>,
) {
  const results: Record<string, CapabilityCallResult> = {};
  for (const { roleKey, operation, bindings } of contracts) {
    results[`${roleKey}.${operation}`] = {
      ok: true,
      outputs: Object.fromEntries(
        bindings
          .filter((b) => Object.hasOwn(values, b.attribute))
          .map((b) => [b.output, values[b.attribute]]),
      ),
    };
  }
  return results;
}
