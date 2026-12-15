import { createDomainGraph } from '@evidence/model-core';
import {
  createEmptyDomainModel,
  type CapabilityOperationAST,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import { capabilityRequirements } from './capabilities.js';

it('fills upstream failure and idempotency defaults without changing the authored operation', () => {
  const model = createEmptyDomainModel();
  const roleRef = '01000005-0000-5000-8000-000000000000';
  const operation: CapabilityOperationAST = {
    name: 'quote',
    label: 'Quote',
    description: 'Get an external quote.',
    inputs: [],
    outputs: [
      {
        name: 'amount',
        label: 'Amount',
        required: true,
        meaning: 'Quoted amount.',
        valueType: 'double',
      },
    ],
    errors: [
      {
        code: 'QUOTES_DOWN',
        label: 'Quotes offline',
        httpStatus: 503,
        retryable: false,
      },
    ],
  };
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: roleRef,
    key: 'role.gateway',
    contextRef: '02000005-0000-5000-8000-000000000000',
    name: 'Gateway',
    label: 'Gateway',
    capabilities: [operation],
  });
  const project = () =>
    capabilityRequirements(createDomainGraph(model), [
      {
        ...operation.outputs[0]!,
        reason: 'service-value',
        capability: { roleRef, operation: operation.name, output: 'amount' },
      },
    ])[0]!;
  const fallback = project();
  expect(fallback.idempotency).toBe('idempotency-key');
  expect(fallback.errors).toEqual([
    operation.errors[0],
    expect.objectContaining({ httpStatus: 502, retryable: true }),
  ]);
  expect(operation.idempotency).toBeUndefined();
  expect(operation.errors).toHaveLength(1);
  operation.idempotency = 'none';
  operation.errors = [];
  const explicitNone = project();
  expect(explicitNone.idempotency).toBe('idempotency-key');
  expect(explicitNone.errors).toEqual([
    expect.objectContaining({ httpStatus: 502, retryable: true }),
    expect.objectContaining({ httpStatus: 503, retryable: true }),
  ]);
  expect(operation.idempotency).toBe('none');
  operation.idempotency = 'natural-key';
  expect(project().idempotency).toBe('natural-key');
});
