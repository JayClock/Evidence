import { assert, describe, expect, it, vi } from 'vitest';
import * as keyDataLedger from '../keyData/keyDataLedger.js';
import { createDomainGraph } from '../model/graph.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import { analyzeEntityFocusFacts } from './entityFocusFacts.js';

describe('evidence focus facts', () => {
  it('returns contract, participating roles, fulfillment and missing responsibility for a confirmation', () => {
    const document = createProcurementModel();
    const request = document.entities.find(
      ({ key }) => key === 'request.payment',
    );
    const confirmation = document.entities.find(
      ({ key }) => key === 'confirmation.payment',
    );
    assert(request?.category === 'evidence' && confirmation);
    delete request.responsibleRoleRef;
    const graph = createDomainGraph(document);

    expect(analyzeEntityFocusFacts(graph, confirmation.id)).toMatchObject({
      stage: 'fulfillment',
      context: { id: request.contextRef, kind: 'contract' },
      contract: { id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' },
      parties: [
        {
          id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          participantRefs: ['b6bc06b8-5048-5f7f-ab34-71835b442704'],
        },
        { id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4', participantRefs: [] },
      ],
      fulfillments: [
        {
          request: { id: request.id },
          deadline: { name: 'expired_at' },
          confirmations: [{ id: confirmation.id }],
        },
      ],
      hasMissingFulfillmentResponsibility: true,
      hasRelatedNegotiationRound: false,
      isTerminalHandoff: false,
    });
    expect(analyzeEntityFocusFacts(graph, request.contextRef)).toBeNull();
    expect(analyzeEntityFocusFacts(graph, 'no-such-id')).toBeNull();
  });

  it('uses supplied key data and builds the fallback only when needed for lineage', () => {
    const document = createProcurementModel();
    const confirmation = document.entities.find(
      ({ key }) => key === 'confirmation.payment',
    );
    assert(confirmation);
    confirmation.attributes = [
      {
        name: 'tracking_code',
        label: '跟踪号',
        meaning: '可以核对的跟踪号',
        valueType: 'string',
        required: true,
        keyData: true,
      },
    ];
    const graph = createDomainGraph(document);
    const ledger = vi.spyOn(keyDataLedger, 'buildKeyDataLedger');
    try {
      const supplied = analyzeEntityFocusFacts(graph, confirmation.id, []);
      expect(supplied?.hasUnresolvedKeyDataLineage).toBe(false);
      const fallback = analyzeEntityFocusFacts(graph, confirmation.id);
      expect(fallback?.stage).toBe('fulfillment');
      expect(ledger).not.toHaveBeenCalled();
      expect(fallback?.hasUnresolvedKeyDataLineage).toBe(true);
      expect(ledger).toHaveBeenCalledExactlyOnceWith(document);

      ledger.mockClear();
      const request = document.entities.find(
        ({ key }) => key === 'request.payment',
      );
      assert(request);
      expect(
        analyzeEntityFocusFacts(graph, request.id)?.hasUnresolvedKeyDataLineage,
      ).toBe(true);
      expect(ledger).not.toHaveBeenCalled();
    } finally {
      ledger.mockRestore();
    }
  });
});
