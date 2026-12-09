import {
  halLinkPointer,
  routeOpensRequest,
  withOpenRequestStateSample,
} from './format.js';

it('formats pointers from the exact relation', () => {
  expect(halLinkPointer('ev:start')).toBe('_links["ev:start"].href');
  expect(halLinkPointer('ev:submit"order')).toBe(
    String.raw`_links["ev:submit\"order"].href`,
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
