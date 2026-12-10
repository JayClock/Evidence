import { expect, it } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import { buildRouteAddresses } from './routeAddressing.js';

it('allocates independent payment details and keeps the creation cardinality', () => {
  const document = createProcurementModel();
  const routes = buildRouteAddresses(document);
  const request = routes.find(({ purpose }) => purpose === 'request')!;
  const confirmation = routes.find(({ purpose }) => purpose === 'confirm')!;
  const contract = routes.find(({ purpose }) => purpose === 'sign')!;
  const uniquenessScope = {
    parentEntityRefs: [contract.entityRef],
    conflictStatus: 409,
    conflictCode: 'state.conflict',
  };
  expect(contract.uniquenessScope).toBeUndefined();
  expect(request).toMatchObject({
    shape: 'singleton',
    path: '/procurements/{contractId}/payment',
    itemPath: '/payment-requests/{paymentRequestId}',
    uniquenessScope: { ...uniquenessScope, entityRef: request.entityRef },
    lineageRefs: [contract.entityRef],
    causalPredecessors: [contract.entityRef],
  });
  expect(confirmation).toMatchObject({
    shape: 'singleton',
    path: '/procurements/{contractId}/payment/confirmation',
    itemPath: '/payment-confirmations/{paymentConfirmationId}',
    uniquenessScope: { ...uniquenessScope, entityRef: confirmation.entityRef },
    // The request is the implicit parent even though its ID is absent from this URI.
    lineageRefs: [request.entityRef, contract.entityRef],
    causalPredecessors: [request.entityRef, contract.entityRef],
  });
  for (const [parent, write] of [
    [contract, request],
    [request, confirmation],
  ] as const) {
    expect(routes).toContainEqual(
      expect.objectContaining({
        method: 'GET',
        entityRef: write.entityRef,
        shape: 'collection',
        responseShape: 'item',
        path: write.itemPath,
        itemPath: write.itemPath,
      }),
    );
    expect(routes).toContainEqual(
      expect.objectContaining({
        id: `route.read-from-${parent.entityRef}.${write.entityRef}`,
        method: 'GET',
        path: write.path,
        responseShape: 'item',
      }),
    );
  }
});

it('disambiguates remaining root collisions by business key independent of entity order', () => {
  const document = createProcurementModel();
  const confirmation = document.entities.find(
    ({ key }) => key === 'confirmation.payment',
  )!;
  document.entities.push({
    ...confirmation,
    id: 'fc6ea92b-f1b5-4bf1-b032-255ce84d3cee',
    key: 'confirmation.gateway.payment',
  });
  const details = () =>
    buildRouteAddresses(document)
      .filter(
        ({ id, entityRef, entityKey }) =>
          id === `route.read.${entityRef}` &&
          entityKey.startsWith('confirmation.'),
      )
      .map(({ entityKey, path }) => [entityKey, path])
      .sort();
  const original = details();
  expect(original).toHaveLength(2);
  expect(original[0]![1]).not.toBe(original[1]![1]);
  for (const [, path] of original)
    expect(path).toMatch(
      /^\/payment-confirmations-\w+\/\{paymentConfirmationId\}$/,
    );
  document.entities.reverse();
  expect(details()).toEqual(original);
});
