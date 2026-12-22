import { expect, it } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import { componentName } from '../shared/primitives.js';
import { fixtureContract } from '../testing/contract.js';
import { validateDeliveryExamples } from './modelDelivery.js';

it('keys example validation by schema content and keeps cached schemas detached', () => {
  const { openapi, routes } = fixtureContract(createProcurementModel());
  const route = routes[0]!;
  const key = componentName(route.entityKey);
  const payload = { count: 1 };
  openapi.components.schemas[key] = {
    type: 'object',
    required: ['record'],
    properties: { record: { const: payload } },
  };
  const original = structuredClone(openapi);
  const check = (contract: typeof openapi, count: number) =>
    validateDeliveryExamples(contract, [
      {
        ...route,
        examples: [200, 422].map((expectedStatus) => ({
          flowId: 'example',
          occurrenceId: 'example#example',
          storyId: 'example',
          stepId: 'example',
          storyKind: 'primary',
          label: `example-${expectedStatus}`,
          expectedStatus,
          value: { record: { count: expectedStatus === 200 ? count : -1 } },
        })),
      },
    ]);

  expect(check(openapi, 1)).toEqual([]);
  for (let count = 2; count < 10; count++) {
    payload.count = count;
    expect(check(openapi, count)).toEqual([]);
    expect(check(openapi, 1)).toMatchObject([{ code: 'API_EXAMPLE_INVALID' }]);
    expect(check(original, 1)).toEqual([]);
  }
});
