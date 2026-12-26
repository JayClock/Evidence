import { describe, expect, it } from 'vitest';

import {
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EvidenceEntityAST,
} from '@evidence/schema';
import { strictValidateDomainModel } from '../validation/strictValidate.js';
import {
  link,
  sharedSigningChannelModel,
} from '../testing/contractContexts.js';

import { createDomainGraph, responsibleRoleOptions } from '../index.js';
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
        contextRef: undefined as never,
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
      graph.evidenceStageOf({ ...attachment, contextRef: undefined as never }),
    ).toBeUndefined();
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
    const rule = model.rules.find(({ id }) => id === 'rule.contract-total');
    if (rule?.kind !== 'derivation') throw new Error('Expected derivation');
    const contract = rule.target.entityRef;
    const confirmation = '462c8452-5d3d-53b2-a9a6-e4450c3c83f1';
    const redirected = {
      ...rule,
      bindings: {},
      target: { ...rule.target, entityRef: confirmation },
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
  it('offers only roles distinct from the responsible party at the paired endpoint', () => {
    const subject = graph();
    const {
      request,
      confirmations: [receipt],
    } = subject.fulfillmentPairs()[0]!;
    for (const evidence of [request, receipt!]) {
      expect(
        responsibleRoleOptions(subject, evidence).map((role) => role.id),
      ).toEqual([evidence.responsibleRoleRef]);
    }
  });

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
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const)(
    'traces shared cyclic results and proofs with reversed entities %s and edges %s',
    (reverseEntities, reverseEdges) => {
      const model = createProcurementModel();
      const payment = model.entities.find(isFulfillmentRequest)!;
      const receipt = model.entities.find(isFulfillmentConfirmation)!;
      const balance = {
        ...payment,
        id: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
      };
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
      if (reverseEntities) model.entities.reverse();
      if (reverseEdges) model.relationships.reverse();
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
        graph
          .fulfillmentConfirmations()
          .find(({ entity }) => entity.id === id)!;
      for (const [id, topologyKind] of [
        [shared.id, 'shared'],
        [receipt.id, 'exclusive_singleton'],
      ] as const) {
        const classification = classified(id);
        expect(classification.topologyKind).toBe(topologyKind);
        expect(
          classification.incomingRequests.map(({ id }) => id).sort(),
        ).toEqual([payment.id, balance.id].sort());
      }
      expect(classified(foreign.id).incomingRequests).toEqual([]);
      expect(classified(exception.id).incomingRequests).toEqual([]);
    },
  );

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
