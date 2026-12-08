import {
  hypermediaActionPointer,
  routeOpensRequest,
  withOpenRequestStateSample,
} from './format.js';

it('formats pointers from the relation and exact template key independently', () => {
  const affordance = { rel: 'ev:start', templateKey: 'submit"order' } as const;

  expect(hypermediaActionPointer(affordance, 'hal')).toBe(
    '_links["ev:start"].href',
  );
  expect(hypermediaActionPointer(affordance, 'hal-forms')).toBe(
    String.raw`_templates["submit\"order"]`,
  );
});

it('adds the initial state only to successful request and compensation samples', () => {
  expect(routeOpensRequest({ purpose: 'request' }, 202)).toBe(true);
  expect(routeOpensRequest({ purpose: 'compensate' }, 201)).toBe(true);
  expect(routeOpensRequest({ purpose: 'request' }, 409)).toBe(false);
  expect(routeOpensRequest({ purpose: 'confirm' }, 201)).toBe(false);

  const body = { id: 'request-1' };
  expect(withOpenRequestStateSample(body)).toEqual({
    ...body,
    requestState: 'open',
  });
  expect(body).not.toHaveProperty('requestState');
  expect(withOpenRequestStateSample(undefined)).toBeUndefined();
  const collection = [body];
  expect(withOpenRequestStateSample(collection)).toBe(collection);
});
