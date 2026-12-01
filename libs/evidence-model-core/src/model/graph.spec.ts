import { describe, expect, it } from 'vitest';

import {
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  strictValidateDomainModel,
} from '@evidence-poc/evidence-schema';
import { link } from '../../tests/support/contractContexts.js';

import {
  identifySubjectMatterMutator,
  linkProposalToRfpMutator,
} from '../mutations/businessBindings.js';
import { recordBreachOutcomeMutator } from '../mutations/evidenceGrowth.js';
import { createDomainGraph } from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

const graph = () => createDomainGraph(createProcurementModel());

describe('graph fixture', () => {
  it('is a valid FM document', () => {
    expect(strictValidateDomainModel(createProcurementModel()).issues).toEqual(
      [],
    );
  });
});

describe('lookups', () => {
  it('resolves entities, rules and relationships', () => {
    const subject = graph();

    expect(subject.getEntity('request.payment')?.label).toBe('付款请求');
    expect(subject.getRule('rule.payment-completed')?.kind).toBe('completion');
    expect(
      subject.getRelationship('relation.confirmation-references-request')
        ?.sourceRef,
    ).toBe('confirmation.payment');
    expect(subject.getEntity('request.ghost')).toBeUndefined();
    expect(subject.getRule('rule.ghost')).toBeUndefined();
    expect(subject.getRelationship('relation.ghost')).toBeUndefined();
  });

  it('returns attributes by name', () => {
    const subject = graph();

    expect(subject.attributesOf('request.payment')).toHaveLength(3);
    expect(
      subject.attribute('request.payment', 'requested_minor_units')?.valueType,
    ).toBe('int');
    expect(subject.attribute('request.payment', 'Requested')).toBeUndefined();
    expect(subject.attributesOf('entity.ghost')).toEqual([]);
  });

  it('exposes raw collections', () => {
    const subject = graph();

    expect(subject.entities()).toHaveLength(12);
    expect(subject.relationships()).toHaveLength(5);
    expect(subject.rules()).toHaveLength(2);
  });
});

describe('relationship index', () => {
  it('indexes outgoing and incoming edges', () => {
    const subject = graph();

    expect(
      subject.outgoing('confirmation.payment').map((item) => item.id),
    ).toEqual(['relation.confirmation-references-request']);
    expect(subject.incoming('request.payment').map((item) => item.id)).toEqual([
      'relation.confirmation-references-request',
      'relation.slip-references-request',
    ]);
    expect(subject.outgoing('entity.ghost')).toEqual([]);
    expect(subject.incoming('entity.ghost')).toEqual([]);
  });

  it('computes one-hop neighbours without duplicates', () => {
    const subject = graph();

    expect([...subject.relatedIds('request.payment')].sort()).toEqual([
      'confirmation.payment',
      'contract.procurement',
      'evidence.bank-slip',
    ]);
    expect(subject.relatedIds('role.seller')).toEqual([]);
  });
});

describe('business topology', () => {
  it('keeps channel responses, subject matters and fulfillment pairs distinct', () => {
    const model = createProcurementModel();
    model.entities.push(
      {
        type: 'entity',
        id: 'rfp.purchase',
        category: 'evidence',
        kind: 'rfp',
        name: 'Inquiry',
        label: '询价',
      },
      {
        type: 'entity',
        id: 'rfp.open',
        category: 'evidence',
        kind: 'rfp',
        name: 'Open Inquiry',
        label: '待答复询价',
      },
      ...['proposal.first', 'proposal.second'].map((id) => ({
        type: 'entity' as const,
        id,
        category: 'evidence' as const,
        kind: 'proposal' as const,
        name: 'Quotation',
        label: '报价',
      })),
      {
        type: 'entity',
        id: 'role.payment-capability',
        category: 'role',
        kind: 'evidence',
        name: 'Payment Processing',
        label: '付款能力',
        contextRef: 'context.procurement',
      },
    );
    for (const proposalRef of ['proposal.first', 'proposal.second']) {
      linkProposalToRfpMutator(model, { proposalRef, rfpRef: 'rfp.purchase' });
    }
    identifySubjectMatterMutator(model, {
      evidenceRefs: ['request.payment', 'proposal.first'],
      subjectMatter: { mode: 'reuse', ref: 'thing.product' },
    });
    expect(strictValidateDomainModel(model).issues).toEqual([]);
    const subject = createDomainGraph(model);
    expect(
      subject
        .preContractPairs()
        .map(({ rfp, proposals }) => [rfp.id, proposals.map(({ id }) => id)]),
    ).toEqual([['rfp.purchase', ['proposal.first', 'proposal.second']]]);
    expect(subject.fulfillmentPair('rfp.purchase')).toBeUndefined();
    expect(
      subject.subjectMattersOf('proposal.first').map(({ id }) => id),
    ).toEqual(['thing.product']);
    expect(
      subject.subjectMattersOf('request.payment').map(({ id }) => id),
    ).toEqual(['thing.product']);
    expect(
      subject.socketRolesInContext('context.procurement').map(({ id }) => id),
    ).toEqual(['role.payment-capability']);
  });

  it('walks compensation to an explicit terminal outcome without counting hand-off as proof', () => {
    const model = createProcurementModel();
    recordBreachOutcomeMutator(model, {
      requestRef: 'request.payment',
      condition: '未按期付款',
      outcome: {
        kind: 'compensation_pair',
        request: {
          id: 'request.fee',
          name: 'Late Fee Payment',
          label: '支付滞纳金',
        },
        confirmation: {
          id: 'confirmation.fee',
          name: 'Late Fee Receipt',
          label: '滞纳金到账',
        },
      },
    });
    recordBreachOutcomeMutator(model, {
      requestRef: 'request.fee',
      condition: '滞纳金逾期',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'lawsuit',
        handoff: {
          id: 'evidence.handoff',
          name: 'Litigation Referral',
          label: '移交诉讼',
        },
      },
    });
    expect(strictValidateDomainModel(model).issues).toEqual([]);
    const subject = createDomainGraph(model);
    expect(subject.breachChainsOf('request.payment')).toEqual([
      {
        requestId: 'request.payment',
        branches: [
          expect.objectContaining({
            kind: 'compensation_pair',
            compensation: expect.objectContaining({
              request: expect.objectContaining({ id: 'request.fee' }),
              confirmations: [
                expect.objectContaining({ id: 'confirmation.fee' }),
              ],
              proofs: [],
            }),
          }),
        ],
      },
      {
        requestId: 'request.fee',
        branches: [
          expect.objectContaining({
            kind: 'terminal_escalation',
            remedyKind: 'lawsuit',
            handoff: expect.objectContaining({ id: 'evidence.handoff' }),
          }),
        ],
      },
    ]);
    expect(subject.breachChainsOf('evidence.handoff')).toEqual([]);

    const cyclic = createDomainGraph({
      ...model,
      relationships: [
        ...model.relationships,
        {
          type: 'relationship',
          id: 'relation.cyclic-compensation',
          kind: 'references',
          flowKind: 'breach_compensation',
          sourceRef: 'request.payment',
          targetRef: 'request.fee',
          label: '循环补偿',
        },
      ],
    });
    expect(
      cyclic
        .breachChainsOf('request.payment')
        .map(({ requestId }) => requestId),
    ).toEqual(['request.payment', 'request.fee']);
  });
});

describe('context structure', () => {
  it('groups owned objects by context', () => {
    const subject = graph();

    expect(
      subject
        .entitiesInContext('context.procurement')
        .map((entity) => entity.id),
    ).toEqual([
      'contract.procurement',
      'role.buyer',
      'role.seller',
      'request.payment',
      'confirmation.payment',
      'evidence.bank-slip',
      'role.catalogue-item',
    ]);
    expect(subject.entitiesInContext('context.unknown')).toEqual([]);
  });

  it('keeps child contexts separate', () => {
    const subject = graph();

    expect(subject.childContexts('context.procurement')).toEqual([]);
    expect(subject.childContexts('context.catalogue')).toEqual([]);
  });

  it('builds a cycle-safe context path', () => {
    const model = createProcurementModel();

    (model.entities.find((entity) => entity.id === 'context.catalogue') as
      | { parentContextRef?: string }
      | undefined)!.parentContextRef = 'context.procurement';

    const subject = createDomainGraph(model);

    expect(
      subject.contextPath('context.catalogue').map((item) => item.id),
    ).toEqual(['context.procurement', 'context.catalogue']);
    expect(
      subject.childContexts('context.procurement').map((item) => item.id),
    ).toEqual(['context.catalogue']);
  });

  it('breaks parent cycles', () => {
    const model = createProcurementModel();
    const procurement = model.entities.find(
      (entity) => entity.id === 'context.procurement',
    ) as { parentContextRef?: string };
    const catalogue = model.entities.find(
      (entity) => entity.id === 'context.catalogue',
    ) as { parentContextRef?: string };

    procurement.parentContextRef = 'context.catalogue';
    catalogue.parentContextRef = 'context.procurement';

    expect(
      createDomainGraph(model).contextPath('context.procurement').length,
    ).toBeLessThanOrEqual(2);
  });

  it('resolves the root contract of a context', () => {
    const subject = graph();

    expect(subject.rootContractOf('context.procurement')?.id).toBe(
      'contract.procurement',
    );
    expect(subject.rootContractOf('context.catalogue')).toBeUndefined();
    expect(subject.rootContractOf('context.ghost')).toBeUndefined();
  });
});

describe('rules', () => {
  it('lists rules per context', () => {
    const subject = graph();

    expect(
      subject.rulesInContext('context.procurement').map((rule) => rule.id),
    ).toEqual(['rule.payment-completed', 'rule.contract-total']);
    expect(subject.rulesInContext('context.catalogue')).toEqual([]);
  });

  it('finds rules that bind an object', () => {
    const subject = graph();

    expect(
      subject.rulesReferencing('request.payment').map((rule) => rule.id),
    ).toEqual(['rule.payment-completed']);
    expect(subject.rulesReferencing('party.seller-sales')).toEqual([]);
  });

  it('resolves the derivation rule of an attribute', () => {
    const subject = graph();

    expect(
      subject.derivationRule('contract.procurement', 'total_minor_units')?.id,
    ).toBe('rule.contract-total');
    expect(
      subject.derivationRule('contract.procurement', 'quantity'),
    ).toBeUndefined();
    expect(
      subject.derivationRule('contract.procurement', 'missing'),
    ).toBeUndefined();
  });
});

describe('fulfillment pairs', () => {
  it('derives request, confirmation, proof and rules', () => {
    const subject = graph();
    const pair = subject.fulfillmentPair('request.payment');

    expect(pair?.request.id).toBe('request.payment');
    expect(pair?.contract?.id).toBe('contract.procurement');
    expect(pair?.confirmations.map((item) => item.id)).toEqual([
      'confirmation.payment',
    ]);
    expect(pair?.proofs.map((item) => item.id)).toEqual(['evidence.bank-slip']);
    expect(pair?.completionRules.map((rule) => rule.id)).toEqual([
      'rule.payment-completed',
    ]);
    expect(pair?.breachRules).toEqual([]);
  });

  it('degrades to empty results for a request without results', () => {
    const model = createProcurementModel();

    model.relationships = model.relationships.filter(
      (relationship) => relationship.targetRef !== 'request.payment',
    );
    model.rules = model.rules.filter((rule) => rule.kind !== 'completion');

    const pair = createDomainGraph(model).fulfillmentPair('request.payment');

    expect(pair?.confirmations).toEqual([]);
    expect(pair?.proofs).toEqual([]);
    expect(pair?.completionRules).toEqual([]);
    expect(pair?.contract?.id).toBe('contract.procurement');
  });

  it('only models requests as pairs', () => {
    const subject = graph();

    expect(subject.fulfillmentPair('confirmation.payment')).toBeUndefined();
    expect(subject.fulfillmentPairs().map((pair) => pair.request.id)).toEqual([
      'request.payment',
    ]);
  });

  it('returns the same memoized list', () => {
    const subject = graph();

    expect(subject.fulfillmentPairs()).toBe(subject.fulfillmentPairs());
  });
});

describe('confirmation topology', () => {
  it('traces shared results and proofs once without crossing contracts or exception edges', () => {
    const model = createProcurementModel();
    const payment = model.entities.find(isFulfillmentRequest)!;
    const receipt = model.entities.find(isFulfillmentConfirmation)!;
    const balance = { ...payment, id: 'request.balance' };
    const otherReceipt = { ...receipt, id: 'confirmation.balance' };
    const shared = { ...receipt, id: 'confirmation.posting' };
    const foreign = {
      ...receipt,
      id: 'confirmation.external',
      contextRef: 'context.external',
    };
    const exception = { ...receipt, id: 'confirmation.exception' };
    model.entities.push(balance, otherReceipt, shared, foreign, exception);
    model.relationships = model.relationships.filter(
      ({ sourceRef }) => sourceRef !== 'evidence.bank-slip',
    );
    model.relationships.push(
      link(otherReceipt.id, balance.id),
      link(shared.id, receipt.id),
      link(shared.id, otherReceipt.id),
      link(receipt.id, shared.id),
      link(foreign.id, shared.id),
      { ...link(exception.id, shared.id), flowKind: 'escalation' },
      link('evidence.bank-slip', shared.id),
    );
    const graph = createDomainGraph(model);
    const pair = graph.fulfillmentPair(payment.id)!;
    expect(pair.confirmations.map(({ id }) => id)).toEqual([
      receipt.id,
      shared.id,
    ]);
    expect(pair.proofs.map(({ id }) => id)).toEqual(['evidence.bank-slip']);
    const classified = (id: string) =>
      graph.fulfillmentConfirmations().find(({ entity }) => entity.id === id)!;
    expect(classified(shared.id)).toMatchObject({
      incomingRequests: [payment, balance],
      topologyKind: 'shared',
    });
    expect(classified(receipt.id)).toMatchObject({
      incomingRequests: [payment, balance],
      topologyKind: 'exclusive_singleton',
    });
    expect(classified(foreign.id).incomingRequests).toEqual([]);
    expect(classified(exception.id).incomingRequests).toEqual([]);
  });

  it.each([
    [1, 1, 'exclusive_singleton'],
    ['many', 1, 'exclusive_collection'],
    [1, 'many', 'shared'],
    [1, undefined, 'shared'],
  ] as const)(
    'classifies an indirect confirmation with maxima %s and %s as %s',
    (source, target, topologyKind) => {
      const model = createProcurementModel();
      const receipt = model.entities.find(isFulfillmentConfirmation)!;
      const child = { ...receipt, id: 'confirmation.item' };
      model.entities.push(child);
      model.relationships.push({
        ...link(child.id, receipt.id),
        sourceCardinality: { min: 0, max: source },
        targetCardinality: target && { min: 1, max: target },
      });
      const graph = createDomainGraph(model);
      expect(
        graph
          .fulfillmentConfirmations()
          .find(({ entity }) => entity.id === child.id),
      ).toMatchObject({
        topologyKind,
        incomingRequests: [{ id: 'request.payment' }],
      });
    },
  );

  it.each([
    [1, 1, 'exclusive_singleton'],
    [3, 1, 'exclusive_collection'],
    [undefined, 1, 'exclusive_collection'],
    [1, 'many', 'shared'],
  ] as const)(
    'classifies confirmation maximum %s and request maximum %s as %s',
    (confirmationMax, requestMax, topologyKind) => {
      const document = createProcurementModel();
      const edge = document.relationships.find(
        ({ sourceRef }) => sourceRef === 'confirmation.payment',
      )!;
      edge.sourceCardinality =
        confirmationMax === undefined
          ? undefined
          : { min: 1, max: confirmationMax };
      edge.targetCardinality = { min: 1, max: requestMax };
      const subject = createDomainGraph(document);

      expect(subject.fulfillmentConfirmations()).toEqual([
        expect.objectContaining({
          entity: expect.objectContaining({ id: 'confirmation.payment' }),
          incomingRequests: [
            expect.objectContaining({ id: 'request.payment' }),
          ],
          topologyKind,
        }),
      ]);
      expect(subject.fulfillmentConfirmations()).toBe(
        subject.fulfillmentConfirmations(),
      );
    },
  );

  it('groups distinct requests and ignores duplicate references', () => {
    const document = createProcurementModel();
    const payment = document.entities.find(
      ({ id }) => id === 'request.payment',
    )!;
    const edge = document.relationships.find(
      ({ sourceRef }) => sourceRef === 'confirmation.payment',
    )!;
    document.entities.push({ ...payment, id: 'request.balance' });
    document.relationships.push(
      { ...edge, id: 'relation.payment-duplicate' },
      {
        ...edge,
        id: 'relation.confirmation-references-balance',
        targetRef: 'request.balance',
      },
    );
    const subject = createDomainGraph(document);

    const [confirmation] = subject.fulfillmentConfirmations();
    expect(confirmation?.topologyKind).toBe('shared');
    expect(confirmation?.incomingRequests.map(({ id }) => id)).toEqual([
      'request.payment',
      'request.balance',
    ]);
    expect(
      subject.fulfillmentPair('request.payment')?.confirmations,
    ).toHaveLength(1);
  });
});
