import {
  CapabilityOperationSchema,
  isCapabilityRole,
  type CapabilityOperationAST,
} from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import type { DeliveryField } from './fieldOrigin.js';

export interface DeliveryCapabilityRequirement
  extends Omit<
    CapabilityOperationAST,
    'name' | 'idempotency' | 'storyStateChanges'
  > {
  idempotency: NonNullable<CapabilityOperationAST['idempotency']>;
  roleRef: string;
  roleKey: string;
  roleKind: 'domain' | 'third_party';
  operation: string;
  bindings: { attribute: string; output: string; required: boolean }[];
}

const upstreamErrors = [
  {
    code: 'UPSTREAM_BAD_GATEWAY',
    label: '上游响应异常',
    httpStatus: 502,
    retryable: true,
  },
  {
    code: 'UPSTREAM_UNAVAILABLE',
    label: '上游暂不可用',
    httpStatus: 503,
    retryable: true,
  },
] as const;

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
      const {
        name,
        storyStateChanges: _storyStateChanges,
        ...contract
      } = CapabilityOperationSchema.parse(
        role.capabilities?.find((op) => op.name === operation),
      );
      entry = {
        ...contract,
        idempotency:
          role.kind === 'third_party' &&
          (contract.idempotency === undefined ||
            contract.idempotency === 'none')
            ? 'idempotency-key'
            : (contract.idempotency ?? 'none'),
        errors:
          role.kind === 'third_party'
            ? [
                ...contract.errors,
                ...upstreamErrors.filter(
                  (fallback) =>
                    !contract.errors.some(
                      ({ httpStatus, code }) =>
                        httpStatus === fallback.httpStatus ||
                        code === fallback.code,
                    ),
                ),
              ]
            : contract.errors,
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
