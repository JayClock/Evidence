import { expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
} from '@evidence/schema';
import { createModelSession } from '../session/createModelSession.js';

it('commits a request, confirmation and their references in one transaction', () => {
  const session = createModelSession({ document: createEmptyDomainModel() });
  const { result: contract } = session.dispatch({
    operator: 'create_contract_context',
    input: {
      contextKey: 'context.delivery',
      name: 'Delivery',
      label: '交付合同',
    },
  });
  const [claimant, fulfiller] = contract.partyRoleIds;
  const request = {
    key: 'request.delivery',
    name: 'Delivery Request',
    label: '交付请求',
    responsibleRoleRef: claimant,
    deadlineMeaning: '按合同约定日期交付',
  };
  const before = session.getDocument();
  expect(() =>
    session.dispatch({
      operator: 'batch_add_evidence_stubs',
      input: {
        fulfillmentPairs: [
          {
            contextRef: contract.contextId,
            request,
            result: { kind: 'proof_role', roleRef: fulfiller },
          },
        ],
      },
    }),
  ).toThrow('凭证角色');
  expect(session.getDocument()).toBe(before);

  const { document, result } = session.dispatch({
    operator: 'batch_add_evidence_stubs',
    input: {
      fulfillmentPairs: [
        {
          contextRef: contract.contextId,
          request,
          result: {
            kind: 'confirmation',
            key: 'confirmation.delivery',
            name: 'Delivery Receipt',
            label: '交付确认',
            responsibleRoleRef: fulfiller,
          },
        },
      ],
    },
  });
  const [requestId, confirmationId] = result.createdIds;
  expect(strictValidateDomainModel(document).valid).toBe(true);
  expect(document.relationships).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        sourceRef: requestId,
        targetRef: contract.contractId,
      }),
      expect.objectContaining({
        sourceRef: confirmationId,
        targetRef: requestId,
      }),
    ]),
  );
  session.undo();
  expect(session.getDocument()).toBe(before);
});
