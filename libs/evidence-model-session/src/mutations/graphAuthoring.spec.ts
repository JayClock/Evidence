import { describe, expect, it } from 'vitest';
import { strictValidateDomainModel } from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

import {
  identifySubjectMatterMutator,
  linkProposalToRfpMutator,
} from './businessBindings.js';
import { recordBreachOutcomeMutator } from './evidenceGrowth.js';

describe('graph queries after editing', () => {
  it('keeps channel responses, subject matters and fulfillment pairs distinct', () => {
    const model = createProcurementModel();
    model.entities.push(
      {
        type: 'entity',
        id: 'a5c727c8-3bcf-540a-ae11-385f72d6d3d6',
        key: 'rfp.purchase',
        category: 'evidence',
        kind: 'rfp',
        name: 'Inquiry',
        label: '询价',
      },
      {
        type: 'entity',
        id: '1faa906c-0ea5-5f51-ad87-0f0bcb4c5d82',
        key: 'rfp.open',
        category: 'evidence',
        kind: 'rfp',
        name: 'Open Inquiry',
        label: '待答复询价',
      },
      ...[
        ['proposal.first', '01000001-0000-5000-8000-000000000000'],
        ['proposal.second', '01000002-0000-5000-8000-000000000000'],
      ].map(([key, id]) => ({
        type: 'entity' as const,
        id,
        key,
        category: 'evidence' as const,
        kind: 'proposal' as const,
        name: 'Quotation',
        label: '报价',
      })),
      {
        type: 'entity',
        id: '852fe2aa-0e98-5a2f-a322-4ef416c7e542',
        key: 'role.payment-capability',
        category: 'role',
        kind: 'evidence',
        name: 'Payment Processing',
        label: '付款能力',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
    );
    for (const proposalRef of [
      '01000001-0000-5000-8000-000000000000',
      '01000002-0000-5000-8000-000000000000',
    ]) {
      linkProposalToRfpMutator(model, {
        proposalRef,
        rfpRef: 'a5c727c8-3bcf-540a-ae11-385f72d6d3d6',
      });
    }
    identifySubjectMatterMutator(model, {
      evidenceRefs: [
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        '01000001-0000-5000-8000-000000000000',
      ],
      subjectMatter: {
        mode: 'reuse',
        ref: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      },
    });
    expect(strictValidateDomainModel(model).issues).toEqual([]);
    const subject = createDomainGraph(model);
    expect(
      subject
        .preContractPairs()
        .map(({ rfp, proposals }) => [rfp.id, proposals.map(({ id }) => id)]),
    ).toEqual([
      [
        'a5c727c8-3bcf-540a-ae11-385f72d6d3d6',
        [
          '01000001-0000-5000-8000-000000000000',
          '01000002-0000-5000-8000-000000000000',
        ],
      ],
    ]);
    expect(
      subject.fulfillmentPair('a5c727c8-3bcf-540a-ae11-385f72d6d3d6'),
    ).toBeUndefined();
    expect(
      subject
        .subjectMattersOf('01000001-0000-5000-8000-000000000000')
        .map(({ id }) => id),
    ).toEqual(['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337']);
    expect(
      subject
        .subjectMattersOf('186b3e07-8be8-5cea-ad93-f899c416d066')
        .map(({ id }) => id),
    ).toEqual(['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337']);
    expect(
      subject
        .socketRolesInContext('e0d0675e-06b3-5915-af89-0107287723fe')
        .map(({ id }) => id),
    ).toEqual(['852fe2aa-0e98-5a2f-a322-4ef416c7e542']);
  });

  it('walks compensation to an explicit terminal outcome without counting hand-off as proof', () => {
    const model = createProcurementModel();
    recordBreachOutcomeMutator(model, {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '未按期付款',
      outcome: {
        kind: 'compensation_pair',
        request: {
          key: 'request.fee',
          name: 'Late Fee Payment',
          label: '支付滞纳金',
        },
        confirmation: {
          key: 'confirmation.fee',
          name: 'Late Fee Receipt',
          label: '滞纳金到账',
        },
      },
    });
    const ref = (entityKey: string) =>
      model.entities.find(({ key }) => key === entityKey)!.id;
    recordBreachOutcomeMutator(model, {
      requestRef: ref('request.fee'),
      condition: '滞纳金逾期',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'lawsuit',
        handoff: {
          key: 'evidence.handoff',
          name: 'Litigation Referral',
          label: '移交诉讼',
        },
      },
    });
    expect(strictValidateDomainModel(model).issues).toEqual([]);
    const subject = createDomainGraph(model);
    expect(
      subject.breachChainsOf('186b3e07-8be8-5cea-ad93-f899c416d066'),
    ).toEqual([
      {
        requestId: '186b3e07-8be8-5cea-ad93-f899c416d066',
        branches: [
          expect.objectContaining({
            kind: 'compensation_pair',
            compensation: expect.objectContaining({
              request: expect.objectContaining({
                id: ref('request.fee'),
              }),
              confirmations: [
                expect.objectContaining({
                  id: ref('confirmation.fee'),
                }),
              ],
              proofs: [],
            }),
          }),
        ],
      },
      {
        requestId: ref('request.fee'),
        branches: [
          expect.objectContaining({
            kind: 'terminal_escalation',
            remedyKind: 'lawsuit',
            handoff: expect.objectContaining({
              id: ref('evidence.handoff'),
            }),
          }),
        ],
      },
    ]);
    expect(subject.breachChainsOf(ref('evidence.handoff'))).toEqual([]);

    const cyclic = createDomainGraph({
      ...model,
      relationships: [
        ...model.relationships,
        {
          type: 'relationship',
          id: 'relation.cyclic-compensation',
          kind: 'references',
          flowKind: 'breach_compensation',
          sourceRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
          targetRef: ref('request.fee'),
          label: '循环补偿',
        },
      ],
    });
    expect(
      cyclic
        .breachChainsOf('186b3e07-8be8-5cea-ad93-f899c416d066')
        .map(({ requestId }) => requestId),
    ).toEqual(['186b3e07-8be8-5cea-ad93-f899c416d066', ref('request.fee')]);
  });
});
