import { expect, it } from 'vitest';
import {
  buildRouteAddresses,
  type RouteAddress,
} from '@evidence-poc/evidence-fulfillment';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';

import { migrateStoryPathParameters } from './storyPathParameters.js';

it('migrates only agreed, lossless captures when a draft step has several possible routes', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories.push(story);
  const step = story.steps[1]!;
  const request = buildRouteAddresses(model).find(
    (route) => route.purpose === 'request',
  )!;
  const route = (
    id: string,
    parameters: Record<string, string>,
  ): RouteAddress => ({
    ...request,
    id,
    parameterEntityRefs: parameters,
    path:
      '/' +
      Object.keys(parameters)
        .map((name) => `{${name}}`)
        .join('/'),
  });
  const capture = (field: string) => ({
    stepRef: story.steps[0]!.id,
    jsonpath: `$.${field}`,
  });
  const original = {
    contractId: capture('contract'),
    parentId: capture('parent'),
    ownerId: capture('owner'),
    userId: capture('handwritten'),
    partyId: capture('party'),
  };
  step.pathParameters = original;
  const old = {
    contractId: 'contract',
    parentId: 'parent',
    ownerId: 'owner',
    partyId: 'party',
  };
  const next = { agreementId: 'contract', ownerId: 'parent', userId: 'owner' };
  migrateStoryPathParameters(
    model,
    [route('first', old), route('second', old)],
    [
      route('first', { ...next, buyerId: 'party' }),
      route('second', { ...next, sellerId: 'party' }),
    ],
  );
  expect(step.pathParameters).toEqual({
    agreementId: original.contractId,
    parentId: original.parentId,
    ownerId: original.ownerId,
    userId: original.userId,
    partyId: original.partyId,
  });
});
