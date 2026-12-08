import {
  CapabilityOperationSchema,
  isCapabilityRole,
  type CapabilityOperationAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { DeliveryField } from './fieldOrigin.js';

export interface DeliveryCapabilityRequirement
  extends Omit<CapabilityOperationAST, 'name'> {
  roleRef: string;
  roleKey: string;
  roleKind: 'domain' | 'third_party';
  operation: string;
  bindings: { attribute: string; output: string; required: boolean }[];
}

export function capabilityRequirements(
  graph: DomainGraph,
  fields: readonly DeliveryField[],
) {
  const operations = new Map<string, DeliveryCapabilityRequirement>();
  for (const { capability, name: attribute, required } of fields) {
    if (!capability) continue;
    const { roleRef, operation, output } = capability;
    const key = `${roleRef}.${operation}`;
    let entry = operations.get(key);
    if (!entry) {
      const role = graph.getEntity(roleRef);
      if (!isCapabilityRole(role))
        throw new Error(`Unknown capability role '${roleRef}'.`);
      const { name, ...contract } = CapabilityOperationSchema.parse(
        role.capabilities?.find((op) => op.name === operation),
      );
      entry = {
        ...contract,
        operation: name,
        roleRef,
        roleKey: role.key,
        roleKind: role.kind,
        bindings: [],
      };
      operations.set(key, entry);
    }
    entry.bindings.push({ attribute, output, required });
  }
  return [...operations.values()];
}
