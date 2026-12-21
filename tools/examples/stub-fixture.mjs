import assert from 'node:assert/strict';
import { acceptanceInputs } from '../../libs/evidence-runtime/dist/acceptanceInputs.js';
import { consumeSuitePlan } from '../../libs/evidence-acceptance/dist/suite/schema.js';
import { preparePlaywrightSuite } from '../../libs/evidence-acceptance/dist/runner/playwright/runSuite.js';

// These tests add synthetic journeys to a verified example, entirely in memory.
export async function stubFixture(root) {
  const inputs = await acceptanceInputs(root);
  const { plan, openApi, stubSource } = inputs.current;
  const { suite } = consumeSuitePlan(plan);
  assert.ok(stubSource, 'Example requires a published contract');
  return {
    suite,
    contract: (contextIds) => ({ ...stubSource, contextIds }),
    async run(projection, options) {
      const execute = await preparePlaywrightSuite(projection, {
        ...options,
        openApi,
      });
      await inputs.verify();
      return execute();
    },
  };
}
