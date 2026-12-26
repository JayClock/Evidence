import { expect, it } from 'vitest';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/delivery-contracts';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDelivery } from '../projection/projector.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import { protectStoryRemovals } from './storyRemoval.js';

it('preserves released operations until the exact diff is confirmed or deprecated', async () => {
  const model = createAcceptanceModel();
  const previous = buildDelivery(model).openapi;
  model.readStories = [];
  model.stories = [];
  const next = buildDelivery(model).openapi;
  const policy = DEFAULT_WORKSPACE_CONFIG.delivery;
  expect(() => protectStoryRemovals(previous, next, policy)).toThrow(
    'API_CONTRACT_STORY_REMOVED',
  );
  let digest = '';
  protectStoryRemovals(previous, next, policy, {
    review: (operations, value) => {
      expect(operations).toContain('POST /agreements');
      digest = value;
    },
  });
  expect(() =>
    protectStoryRemovals(
      previous,
      { ...next, info: { ...next.info, version: '3' } },
      policy,
      { confirm: digest },
    ),
  ).toThrow('API_CONTRACT_STORY_REMOVED');
  expect(
    protectStoryRemovals(previous, next, policy, { confirm: digest }),
  ).toBe(next);
  expect(() =>
    protectStoryRemovals(previous, next, policy, {
      sunset: '2000-01-01T00:00:00Z',
    }),
  ).toThrow('Sunset must be an ISO date after deprecation');
  const kept = protectStoryRemovals(previous, next, policy, {
    sunset: '2099-01-01T00:00:00Z',
  });
  expect(kept.paths['/agreements']?.post).toMatchObject({
    deprecated: true,
    responses: {
      201: {
        headers: {
          Deprecation: expect.any(Object),
          Sunset: expect.any(Object),
        },
      },
    },
  });
  expect(protectStoryRemovals(kept, next, policy)).toEqual(kept);
  expect(next.paths['/agreements']).toBeUndefined();
  await assertOpenApiContract(kept);
});
