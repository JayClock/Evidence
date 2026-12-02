import { readModelRoot } from '@evidence-poc/evidence-model-io';

import { API_FIXTURES } from './fixtures.js';

export const balanceRef = '01000012-0000-5000-8000-000000000000';

/** Two payment requests in the same contract can share one confirmation. */
export const sharedConfirmationModel = async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const payment = document.relationships.find(
    ({ id }) => id === 'relation.payment-request-precedes-confirmation',
  )!;
  const paymentRequest = document.relationships.find(
    ({ id }) => id === 'relation.contract-precedes-payment-request',
  )!;
  paymentRequest.sourceCardinality = { min: 0, max: 'many' };
  document.entities.push({
    ...document.entities.find(
      ({ id }) => id === '05d382d1-d743-5da3-8985-3f8277790a2c',
    )!,
    id: balanceRef,
    key: 'request.payment-balance',
    label: '尾款请求',
  });
  document.relationships.push(
    {
      ...paymentRequest,
      id: 'relation.contract-precedes-payment-balance',
      sourceRef: balanceRef,
      sourceCardinality: { min: 0, max: 1 },
    },
    {
      ...payment,
      id: 'relation.shared-payment',
      targetRef: balanceRef,
    },
  );
  return document;
};
