import { expect, it } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import { strictValidateDomainModel } from '@evidence/model-core';
import { createModelSession } from '../session/createModelSession.js';

it('commits a request, confirmation and their references in one transaction', () => {
  const session = createModelSession({ document: createEmptyDomainModel() });
  session.dispatch({
    operator: 'grow_contract',
    input: {
      contracts: [
        {
          key: 'context.delivery',
          name: 'Delivery',
          label: '交付合同',
          roles: [
            { key: 'context.delivery' + '.party-a', label: '甲方' },
            { key: 'context.delivery' + '.party-b', label: '乙方' },
          ],
          contractEvidence: {
            key: 'context.delivery' + '.agreement',
            label: '交付合同',
            name: 'Delivery',
          },
        },
      ],
    },
  });
  const claimant = 'context.delivery.party-a';
  const fulfiller = 'context.delivery.party-b';
  const request = {
    key: 'request.delivery',
    name: 'Delivery Request',
    label: '交付请求',
    responsibleRoleRef: claimant,
    deadlineMeaning: '按合同约定日期交付',
  };
  const before = session.getDocument();
  const { responsibleRoleRef: _claimant, ...inferredRequest } = request;
  const confirmation = {
    kind: 'confirmation' as const,
    key: 'confirmation.delivery',
    name: 'Delivery Receipt',
    label: '交付确认',
    responsibleRoleRef: fulfiller,
    tracesTo: [{ targetRef: 'context.delivery.agreement' }],
  };
  expect(() =>
    session.dispatch({
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.delivery',
        fulfillmentPairs: [
          {
            result: confirmation,
            request: { ...request, responsibleRoleRef: fulfiller },
          },
        ],
      },
    }),
  ).toThrow('必须由合同双方分别负责');
  expect(session.getDocument()).toBe(before);
  expect(() =>
    session.dispatch({
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'context.delivery',
        fulfillmentPairs: [
          {
            request,
            result: { kind: 'proof_role', roleRef: fulfiller },
          },
        ],
      },
    }),
  ).toThrow('凭证角色');
  expect(session.getDocument()).toBe(before);

  const { document, result } = session.dispatch({
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.delivery',
      fulfillmentPairs: [{ result: confirmation, request: inferredRequest }],
    },
  });
  const [requestId, confirmationId] = result.createdIds;
  expect(strictValidateDomainModel(document).valid).toBe(true);
  expect(document.entities.find(({ id }) => id === requestId)).toMatchObject({
    responsibleRoleRef: document.entities.find(({ key }) => key === claimant)
      ?.id,
  });
  expect(document.relationships).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        sourceRef: requestId,
        targetRef: document.entities.find(
          ({ key }) => key === 'context.delivery.agreement',
        )?.id,
      }),
      expect.objectContaining({
        sourceRef: confirmationId,
        targetRef: requestId,
      }),
      expect.objectContaining({
        sourceRef: confirmationId,
        targetRef: document.entities.find(
          ({ key }) => key === 'context.delivery.agreement',
        )?.id,
      }),
    ]),
  );
  session.undo();
  expect(session.getDocument()).toBe(before);
});
