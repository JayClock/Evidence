import { describe, expect, it } from 'vitest';

import {
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  strictValidateDomainModel,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  link,
  sharedSigningChannelModel,
} from '../../tests/support/contractContexts.js';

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

    expect(
      subject.getEntity('186b3e07-8be8-5cea-ad93-f899c416d066')?.label,
    ).toBe('付款请求');
    expect(subject.getRule('rule.payment-completed')?.kind).toBe('completion');
    expect(
      subject.getRelationship('relation.confirmation-references-request')
        ?.sourceRef,
    ).toBe('462c8452-5d3d-53b2-a9a6-e4450c3c83f1');
    expect(subject.getEntity('request.ghost')).toBeUndefined();
    expect(subject.getRule('rule.ghost')).toBeUndefined();
    expect(subject.getRelationship('relation.ghost')).toBeUndefined();
  });

  it('returns attributes by name', () => {
    const subject = graph();

    expect(
      subject.attributesOf('186b3e07-8be8-5cea-ad93-f899c416d066'),
    ).toHaveLength(3);
    expect(
      subject.attribute(
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        'requested_minor_units',
      )?.valueType,
    ).toBe('int');
    expect(
      subject.attribute('186b3e07-8be8-5cea-ad93-f899c416d066', 'Requested'),
    ).toBeUndefined();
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
      subject
        .outgoing('462c8452-5d3d-53b2-a9a6-e4450c3c83f1')
        .map((item) => item.id),
    ).toEqual(['relation.confirmation-references-request']);
    expect(
      subject
        .incoming('186b3e07-8be8-5cea-ad93-f899c416d066')
        .map((item) => item.id),
    ).toEqual([
      'relation.confirmation-references-request',
      'relation.slip-references-request',
    ]);
    expect(subject.outgoing('entity.ghost')).toEqual([]);
    expect(subject.incoming('entity.ghost')).toEqual([]);
  });

  it('computes one-hop neighbours without duplicates', () => {
    const subject = graph();

    expect(
      [...subject.relatedIds('186b3e07-8be8-5cea-ad93-f899c416d066')].sort(),
    ).toEqual([
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
    ]);
    expect(subject.relatedIds('49cf3b57-b5d5-5982-a5a6-dda759fc3da4')).toEqual(
      [],
    );
  });
});

describe('business topology', () => {
  it('returns only confirmation providers, deduplicated and sorted by ID', () => {
    const model = createProcurementModel();
    const confirmation = model.entities.find(isFulfillmentConfirmation)!;
    const request = model.entities.find(isFulfillmentRequest)!;
    const socket = 'confirmation-socket';
    model.entities.push({ ...confirmation, id: 'z-provider' });
    model.relationships.push(
      link('z-provider', socket, 'plays_role'),
      link(confirmation.id, socket, 'plays_role'),
      { ...link(confirmation.id, socket, 'plays_role'), id: 'duplicate-edge' },
      link(request.id, socket, 'plays_role'),
      link('missing', socket, 'plays_role'),
      link('not-a-player', socket),
    );
    const subject = createDomainGraph(model);
    expect(subject.confirmationProvidersOf(socket).map(({ id }) => id)).toEqual(
      [confirmation.id, 'z-provider'],
    );
    expect(subject.confirmationProvidersOf('missing')).toEqual([]);
  });

  it('resolves supporting evidence from local references before the channel stage', () => {
    const model = sharedSigningChannelModel();
    const attachment: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: 'attachment',
      key: 'attachment',
      name: 'Specification',
      label: '技术规范',
      contextRef: 'channel',
    };
    model.entities.push(
      attachment,
      { ...attachment, id: 'rfp', key: 'rfp', kind: 'rfp' },
      {
        ...attachment,
        id: 'foreign-quote',
        key: 'foreign-quote',
        kind: 'proposal',
        contextRef: undefined,
      },
    );
    const stage = () => createDomainGraph(model).evidenceStageOf(attachment);
    expect(stage()).toBe('proposal');
    model.relationships.push(
      link(attachment.id, 'rfp'),
      link(attachment.id, 'foreign-quote'),
      link(attachment.id, 'quote', 'plays_role'),
    );
    expect(stage()).toBe('rfp');
    model.relationships.push(link(attachment.id, 'quote'));
    expect(stage()).toBe('proposal');
    const graph = createDomainGraph(model);
    expect(graph.evidenceStageOf({ ...attachment, contextRef: 'buyer' })).toBe(
      'fulfillment',
    );
    expect(
      graph.evidenceStageOf({ ...attachment, contextRef: undefined }),
    ).toBeUndefined();
  });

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

describe('context structure', () => {
  it('groups owned objects by context', () => {
    const subject = graph();

    expect(
      subject
        .entitiesInContext('e0d0675e-06b3-5915-af89-0107287723fe')
        .map((entity) => entity.id),
    ).toEqual([
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
      '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
    ]);
    expect(subject.entitiesInContext('context.unknown')).toEqual([]);
  });

  it('resolves the root contract of a context', () => {
    const subject = graph();

    expect(
      subject.rootContractOf('e0d0675e-06b3-5915-af89-0107287723fe')?.id,
    ).toBe('bec92c11-2455-5e8f-a8c0-07e6e3759259');
    expect(
      subject.rootContractOf('2da449be-a588-5bae-a003-e992e75c00de'),
    ).toBeUndefined();
    expect(subject.rootContractOf('context.ghost')).toBeUndefined();
  });
});

describe('rules', () => {
  it('lists rules per context', () => {
    const subject = graph();

    expect(
      subject
        .rulesInContext('e0d0675e-06b3-5915-af89-0107287723fe')
        .map((rule) => rule.id),
    ).toEqual(['rule.payment-completed', 'rule.contract-total']);
    expect(
      subject.rulesInContext('2da449be-a588-5bae-a003-e992e75c00de'),
    ).toEqual([]);
  });

  it('finds rules that bind an object', () => {
    const subject = graph();

    expect(
      subject
        .rulesReferencing('186b3e07-8be8-5cea-ad93-f899c416d066')
        .map((rule) => rule.id),
    ).toEqual(['rule.payment-completed']);
    expect(
      subject.rulesReferencing('3c0e5263-42ec-5f9e-aeb0-40fcae87db65'),
    ).toEqual([]);
  });

  it('indexes rule targets and attribute derivations even when there are no bindings', () => {
    const model = createProcurementModel();
    const rule = model.rules.find(({ id }) => id === 'rule.contract-total')!;
    const contract = rule.target!.entityRef;
    const confirmation = '462c8452-5d3d-53b2-a9a6-e4450c3c83f1';
    const redirected = {
      ...rule,
      bindings: {},
      target: { ...rule.target!, entityRef: confirmation },
    };
    const subject = createDomainGraph({ ...model, rules: [redirected] });
    expect(subject.rulesReferencing(contract)).toEqual([]);
    expect(subject.rulesAffecting(contract)).toEqual([redirected]);
    expect(subject.rulesAffecting(confirmation)).toEqual([redirected]);
  });

  it('resolves the derivation rule of an attribute', () => {
    const subject = graph();

    expect(
      subject.derivationRule(
        'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        'total_minor_units',
      )?.id,
    ).toBe('rule.contract-total');
    expect(
      subject.derivationRule(
        'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        'quantity',
      ),
    ).toBeUndefined();
    expect(
      subject.derivationRule('bec92c11-2455-5e8f-a8c0-07e6e3759259', 'missing'),
    ).toBeUndefined();
  });
});

describe('fulfillment pairs', () => {
  it('derives request, confirmation, proof and rules', () => {
    const subject = graph();
    const pair = subject.fulfillmentPair(
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );

    expect(pair?.request.id).toBe('186b3e07-8be8-5cea-ad93-f899c416d066');
    expect(pair?.contract?.id).toBe('bec92c11-2455-5e8f-a8c0-07e6e3759259');
    expect(pair?.confirmations.map((item) => item.id)).toEqual([
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    ]);
    expect(pair?.proofs.map((item) => item.id)).toEqual([
      'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
    ]);
    expect(pair?.completionRules.map((rule) => rule.id)).toEqual([
      'rule.payment-completed',
    ]);
    expect(pair?.breachRules).toEqual([]);
  });

  it('degrades to empty results for a request without results', () => {
    const model = createProcurementModel();

    model.relationships = model.relationships.filter(
      (relationship) =>
        relationship.targetRef !== '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    model.rules = model.rules.filter((rule) => rule.kind !== 'completion');

    const pair = createDomainGraph(model).fulfillmentPair(
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );

    expect(pair?.confirmations).toEqual([]);
    expect(pair?.proofs).toEqual([]);
    expect(pair?.completionRules).toEqual([]);
    expect(pair?.contract?.id).toBe('bec92c11-2455-5e8f-a8c0-07e6e3759259');
  });

  it('only models requests as pairs', () => {
    const subject = graph();

    expect(
      subject.fulfillmentPair('462c8452-5d3d-53b2-a9a6-e4450c3c83f1'),
    ).toBeUndefined();
    expect(subject.fulfillmentPairs().map((pair) => pair.request.id)).toEqual([
      '186b3e07-8be8-5cea-ad93-f899c416d066',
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
    const balance = { ...payment, id: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8' };
    const otherReceipt = {
      ...receipt,
      id: 'c64bb05e-1a77-52b2-ae50-f71360180270',
    };
    const shared = { ...receipt, id: 'ccc27bf1-719b-5649-a106-b4000f5f7cb9' };
    const foreign = {
      ...receipt,
      id: '45437ec2-ab14-5fbe-ae72-9e9a3c284e7d',
      contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
    };
    const exception = {
      ...receipt,
      id: '66b7d037-dbde-5406-afdf-83a5815ae157',
    };
    model.entities.push(balance, otherReceipt, shared, foreign, exception);
    model.relationships = model.relationships.filter(
      ({ sourceRef }) => sourceRef !== 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
    );
    model.relationships.push(
      link(otherReceipt.id, balance.id),
      link(shared.id, receipt.id),
      link(shared.id, otherReceipt.id),
      link(receipt.id, shared.id),
      link(foreign.id, shared.id),
      { ...link(exception.id, shared.id), flowKind: 'escalation' },
      link('bf5e7bcd-5fd6-53e1-af74-aacade851f6a', shared.id),
    );
    const graph = createDomainGraph(model);
    const pair = graph.fulfillmentPair(payment.id)!;
    expect(pair.confirmations.map(({ id }) => id)).toEqual([
      receipt.id,
      shared.id,
    ]);
    expect(pair.proofs.map(({ id }) => id)).toEqual([
      'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
    ]);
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
      const child = { ...receipt, id: '0101e689-7df0-5038-ab52-27de37347c8b' };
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
        incomingRequests: [{ id: '186b3e07-8be8-5cea-ad93-f899c416d066' }],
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
        ({ sourceRef }) => sourceRef === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      )!;
      edge.sourceCardinality =
        confirmationMax === undefined
          ? undefined
          : { min: 1, max: confirmationMax };
      edge.targetCardinality = { min: 1, max: requestMax };
      const subject = createDomainGraph(document);

      expect(subject.fulfillmentConfirmations()).toEqual([
        expect.objectContaining({
          entity: expect.objectContaining({
            id: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          }),
          incomingRequests: [
            expect.objectContaining({
              id: '186b3e07-8be8-5cea-ad93-f899c416d066',
            }),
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
      ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    )!;
    const edge = document.relationships.find(
      ({ sourceRef }) => sourceRef === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    )!;
    document.entities.push({
      ...payment,
      id: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
    });
    document.relationships.push(
      { ...edge, id: 'relation.payment-duplicate' },
      {
        ...edge,
        id: 'relation.confirmation-references-balance',
        targetRef: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
      },
    );
    const subject = createDomainGraph(document);

    const [confirmation] = subject.fulfillmentConfirmations();
    expect(confirmation?.topologyKind).toBe('shared');
    expect(confirmation?.incomingRequests.map(({ id }) => id)).toEqual([
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
    ]);
    expect(
      subject.fulfillmentPair('186b3e07-8be8-5cea-ad93-f899c416d066')
        ?.confirmations,
    ).toHaveLength(1);
  });
});
