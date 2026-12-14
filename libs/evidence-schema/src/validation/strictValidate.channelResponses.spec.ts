import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel } from '../model/document.js';
import type { RelationshipFlowKind } from '../model/relationship.js';
import { standardTimes } from '../../tests/support/strictValidation.js';
import { DomainModelDocumentSchema } from './strictValidate.js';

const channelModel = (
  proposalContext = '3267f59a-addf-5fef-a647-8083660159dc',
  rfpContext = '3267f59a-addf-5fef-a647-8083660159dc',
  flowKind?: RelationshipFlowKind,
) => {
  const model = createEmptyDomainModel();
  for (const [id, key, name, label] of [
    [
      '3267f59a-addf-5fef-a647-8083660159dc',
      'context.web',
      'Online Sales',
      '线上销售',
    ],
    [
      'abf6b963-3a5b-5fc4-aff0-048a4113a407',
      'context.store',
      'Store Sales',
      '门店销售',
    ],
  ] as const) {
    model.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id,
      key,
      name,
      label,
    });
  }
  const seller = 'de8fb5ab-ca85-489c-8178-65a06c5e53b3';
  const buyer = 'b05ce842-ee10-4c41-a897-c52da166eee7';
  model.entities.push(
    {
      type: 'entity',
      category: 'evidence',
      kind: 'rfp',
      id: 'db749851-5da7-5600-a1b8-ba6e47068da8',
      key: 'rfp.order',
      name: 'Inquiry',
      label: '询价',
      contextRef: rfpContext,
      responsibleRoleRef: buyer,
      subjectMatter: 'service',
      attributes: standardTimes('rfp'),
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'proposal',
      id: '6633057a-c0ed-59d5-ada0-bcabd2e9e8da',
      key: 'proposal.order',
      name: 'Quotation',
      label: '报价',
      contextRef: proposalContext,
      responsibleRoleRef: seller,
      subjectMatter: 'service',
      attributes: standardTimes('proposal'),
    },
  );
  model.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'relation.quote',
    sourceRef: '6633057a-c0ed-59d5-ada0-bcabd2e9e8da',
    targetRef: 'db749851-5da7-5600-a1b8-ba6e47068da8',
    label: '回应询价',
    flowKind,
  });
  for (const [id, contextRef, key] of [
    [seller, proposalContext, 'seller'],
    [buyer, rfpContext, 'buyer'],
  ] as const)
    model.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'party',
      id,
      contextRef,
      key,
      name: key,
      label: key,
    });
  return model;
};

describe('channel responses', () => {
  it('allows only a terminal proposal to sign after a counter-inquiry and rejects cycles', () => {
    const channel = '3267f59a-addf-5fef-a647-8083660159dc';
    const model = channelModel(channel, channel);
    const reply = model.relationships[0]!;
    const counter = 'db42d2b2-6942-5761-8c9f-6592d2a2b44b';
    const contract = '579e6f5c-ec8a-5687-80c4-7ae1159c9420';
    const contractContext = 'c93f9eb4-5762-5659-9539-03b2a9b83b3c';
    model.entities.push(
      { ...model.entities[2]!, id: counter, key: 'rfp.counter' },
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: contractContext,
        key: 'context.order',
        name: 'Orders',
        label: '订单上下文',
        rootRefs: [contract],
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'contract',
        id: contract,
        key: 'contract.order',
        name: 'Order',
        label: '订单',
        contextRef: contractContext,
        attributes: standardTimes('contract'),
        roleRefs: [
          '663a4bd1-9c90-4e4a-b4e9-8d11a2be7f3f',
          '68528c2f-3ecd-4b85-bd58-b37634db55dc',
        ],
      },
    );
    for (const [i, id] of [
      '663a4bd1-9c90-4e4a-b4e9-8d11a2be7f3f',
      '68528c2f-3ecd-4b85-bd58-b37634db55dc',
    ].entries())
      model.entities.push({
        type: 'entity',
        category: 'role',
        kind: 'party',
        id,
        contextRef: contractContext,
        key: `contract.party-${i}`,
        name: 'Party',
        label: '签约方',
      });
    const final = '452a40d3-d899-5f0e-a9cd-a3695ffa395f';
    const signing = {
      ...reply,
      id: 'relation.sign',
      kind: 'signs' as const,
      sourceRef: counter,
      targetRef: contract,
    };
    model.relationships.push(
      {
        ...reply,
        id: 'relation.counter',
        sourceRef: counter,
        targetRef: reply.sourceRef,
      },
      signing,
    );
    for (const rfp of [reply.targetRef, counter]) {
      signing.sourceRef = rfp;
      expect(() => DomainModelDocumentSchema.parse(model)).toThrow(
        'Only a Proposal can sign a Contract',
      );
    }
    signing.sourceRef = reply.sourceRef;
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow(
      'terminal Proposal',
    );
    model.entities.push({
      ...model.entities[3]!,
      id: final,
      key: 'proposal.final',
    });
    model.relationships.push({
      ...reply,
      id: 'relation.final',
      sourceRef: final,
      targetRef: counter,
    });
    signing.sourceRef = final;
    expect(DomainModelDocumentSchema.parse(model).rules).toEqual([]);
    model.relationships.push({
      ...reply,
      id: 'relation.cycle',
      sourceRef: reply.targetRef,
      targetRef: reply.sourceRef,
    });
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow(
      'must be acyclic',
    );
  });
  it('accepts a quote answering an inquiry without a signed contract', () => {
    const model = channelModel(
      '3267f59a-addf-5fef-a647-8083660159dc',
      '3267f59a-addf-5fef-a647-8083660159dc',
    );
    expect(DomainModelDocumentSchema.parse(model).rules).toEqual([]);
  });

  it('rejects a round without a context', () => {
    const model = channelModel();
    Reflect.deleteProperty(model.entities[2]!, 'contextRef');
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(false);
  });

  it.each(['abf6b963-3a5b-5fc4-aff0-048a4113a407'])(
    'rejects a response with a different context (%s)',
    (context) => {
      expect(() =>
        DomainModelDocumentSchema.parse(
          channelModel(context, '3267f59a-addf-5fef-a647-8083660159dc'),
        ),
      ).toThrow('must share one Pre-contract Context');
    },
  );

  it.each(['breach_compensation', 'escalation'] as const)(
    'rejects treating a quote as %s',
    (flowKind) => {
      expect(() =>
        DomainModelDocumentSchema.parse(
          channelModel(
            '3267f59a-addf-5fef-a647-8083660159dc',
            '3267f59a-addf-5fef-a647-8083660159dc',
            flowKind,
          ),
        ),
      ).toThrow('not a breach response');
    },
  );
});
