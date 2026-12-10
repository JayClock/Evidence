import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type EntityAST,
} from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import { createModelSession } from '../session/createModelSession.js';

const fixture = (): EntityAST[] => [
  {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: '10532f4a-f1bf-519a-a378-462613b6b837',
    key: 'context.channel',
    name: 'Sales Channel',
    label: '渠道',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
    key: 'context.other',
    name: 'Alternative Channel',
    label: '其他渠道',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'domain',
    id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    key: 'context.catalog',
    name: 'Product Catalog',
    label: '商品目录',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'contract',
    id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
    key: 'context.sale',
    name: 'Trade',
    label: '买卖',
    rootRefs: ['d97680ab-dfe6-511d-a7cf-d2b9d0b21625'],
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'contract',
    id: 'd97680ab-dfe6-511d-a7cf-d2b9d0b21625',
    key: 'contract.sale',
    name: 'Sales Agreement',
    label: '买卖合同',
    contextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'rfp',
    id: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
    key: 'rfp.sale',
    name: 'Inquiry',
    label: '询价',
    contextRef: '10532f4a-f1bf-519a-a378-462613b6b837',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'proposal',
    id: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
    key: 'proposal.sale',
    name: 'Quotation',
    label: '报价',
    contextRef: '10532f4a-f1bf-519a-a378-462613b6b837',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'proposal',
    id: '4f59e126-a219-52d9-a089-8cfa5c9fbb5c',
    key: 'proposal.other',
    name: 'Alternative Quotation',
    label: '其他报价',
    contextRef: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_request',
    id: '56f272c4-3923-57fe-a3a8-63d6189daea8',
    key: 'request.delivery',
    name: 'Delivery Request',
    label: '请求交货',
    contextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_confirmation',
    id: 'f47d193f-141d-5413-adf7-cf08099cc721',
    key: 'confirmation.delivery',
    name: 'Delivery Confirmation',
    label: '交货确认',
    contextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
  },
  {
    type: 'entity',
    category: 'participant',
    kind: 'party',
    id: '6d883862-990a-5d25-a119-dd0e9f740605',
    key: 'party.buyer',
    contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    name: 'Purchaser',
    label: '采购商',
  },
  {
    type: 'entity',
    category: 'participant',
    kind: 'thing',
    id: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    key: 'thing.product',
    name: 'Product',
    label: '商品',
    contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
  },
];

const setup = () =>
  createModelSession({
    document: { ...createEmptyDomainModel(), entities: fixture() },
  });

const link = {
  responseRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
  predecessorRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
};

describe('business bindings', () => {
  it('links a proposal to its RFP only once, without creating a fulfillment item', () => {
    const session = setup();
    const before = session.getDocument();
    session.dispatch(
      { operator: 'link_channel_response', input: link },
      { rationale: 'link' },
    );
    const after = session.getDocument();
    expect(after.relationships).toEqual([
      expect.objectContaining({
        kind: 'references',
        sourceRef: link.responseRef,
        targetRef: link.predecessorRef,
      }),
    ]);
    expect(after.entities).toEqual(before.entities);
    expect(after.rules).toEqual([]);
    session.dispatch(
      { operator: 'link_channel_response', input: link },
      { rationale: 'repeat' },
    );
    expect(session.getDocument()).toBe(after);
    expect(() =>
      session.dispatch(
        {
          operator: 'link_channel_response',
          input: {
            ...link,
            responseRef: '4f59e126-a219-52d9-a089-8cfa5c9fbb5c',
          },
        },
        { rationale: 'cross channel' },
      ),
    ).toThrow('前期上下文');
    expect(session.getDocument()).toBe(after);
  });

  it('links a counter-inquiry to a quote, but does not allow a cycle', () => {
    const model = { ...createEmptyDomainModel(), entities: fixture() };
    const original = model.entities.find(
      ({ id }) => id === link.predecessorRef,
    )!;
    const counter = 'db42d2b2-6942-5761-8c9f-6592d2a2b44b';
    model.entities.push({ ...original, id: counter, key: 'rfp.counter' });
    const session = createModelSession({ document: model });
    session.dispatch({ operator: 'link_channel_response', input: link });
    session.dispatch({
      operator: 'link_channel_response',
      input: { responseRef: counter, predecessorRef: link.responseRef },
    });
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        sourceRef: counter,
        targetRef: link.responseRef,
      }),
    );
    const before = session.getDocument();
    expect(() =>
      session.dispatch({
        operator: 'link_channel_response',
        input: {
          responseRef: link.predecessorRef,
          predecessorRef: link.responseRef,
        },
      }),
    ).toThrowError(
      expect.objectContaining({ code: 'relationship.negotiation.cycle' }),
    );
    expect(session.getDocument()).toBe(before);
  });

  it('records a subject cardinality and explicit channel entry placement', () => {
    const session = setup();
    session.dispatch({
      operator: 'identify_subject_matter',
      input: {
        evidenceRefs: [link.predecessorRef],
        subjectMatter: {
          mode: 'reuse',
          ref: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        },
        cardinality: { min: 1, max: 'many' },
        entryPlacement: 'top_level',
      },
    });
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        sourceRef: link.predecessorRef,
        targetCardinality: { min: 1, max: 'many' },
      }),
    );
    expect(
      session
        .getDocument()
        .entities.find(({ id }) => id === link.predecessorRef),
    ).toMatchObject({ entryPlacement: 'top_level' });
  });

  it('requires an existing domain and shares a thing across evidence from different contexts', () => {
    const session = setup();
    const create = {
      mode: 'create' as const,
      key: 'thing.goods',
      name: 'Product',
      label: '商品',
      domainContextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    };
    const before = session.getDocument();
    expect(() =>
      session.dispatch(
        {
          operator: 'identify_subject_matter',
          input: {
            evidenceRefs: ['f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc'],
            subjectMatter: {
              ...create,
              domainContextRef: 'ed58c726-317a-593b-a779-8271b19edba4',
            },
          },
        },
        { rationale: 'unknown domain' },
      ),
    ).toThrow('ed58c726-317a-593b-a779-8271b19edba4');
    expect(session.getDocument()).toBe(before);
    session.dispatch(
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: [
            'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
            'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
          ],
          subjectMatter: create,
        },
      },
      { rationale: 'identify' },
    );
    const subjectRef = session
      .getDocument()
      .entities.find(({ key }) => key === create.key)!.id;
    session.dispatch(
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: [
            'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
            '56f272c4-3923-57fe-a3a8-63d6189daea8',
          ],
          subjectMatter: { mode: 'reuse', ref: subjectRef },
        },
      },
      { rationale: 'reuse' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(graph.getEntity(subjectRef)).toMatchObject({
      category: 'participant',
      kind: 'thing',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    });
    expect(
      graph.incoming(subjectRef).map(({ sourceRef }) => sourceRef),
    ).toEqual([
      'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      '56f272c4-3923-57fe-a3a8-63d6189daea8',
    ]);
  });

  it('appends contract parties and binds evidence without overwriting responsibility', () => {
    const session = setup();
    const contextRef = 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de';
    const before = session.getDocument();
    session.dispatch(
      {
        operator: 'bind_party_role',
        input: {
          contextRef,
          partyRole: {
            mode: 'create',
            key: 'role.buyer',
            name: 'Buyer',
            label: '买方',
          },
          participantRef: '6d883862-990a-5d25-a119-dd0e9f740605',
          responsibleEvidenceRefs: ['56f272c4-3923-57fe-a3a8-63d6189daea8'],
        },
      },
      { rationale: 'bind buyer' },
    );
    const buyer = session.getDocument();
    expect(() =>
      session.dispatch(
        {
          operator: 'bind_party_role',
          input: {
            contextRef,
            partyRole: {
              mode: 'create',
              key: 'role.seller',
              name: 'Seller',
              label: '卖方',
            },
            responsibleEvidenceRefs: [
              'f47d193f-141d-5413-adf7-cf08099cc721',
              '56f272c4-3923-57fe-a3a8-63d6189daea8',
            ],
          },
        },
        { rationale: 'conflicting responsibility' },
      ),
    ).toThrow('已有责任角色');
    expect(session.getDocument()).toBe(buyer);
    session.dispatch(
      {
        operator: 'bind_party_role',
        input: {
          contextRef,
          partyRole: {
            mode: 'create',
            key: 'role.seller',
            name: 'Seller',
            label: '卖方',
          },
          responsibleEvidenceRefs: ['f47d193f-141d-5413-adf7-cf08099cc721'],
        },
      },
      { rationale: 'bind seller' },
    );
    const after = session.getDocument();
    const [buyerRef, sellerRef] = ['role.buyer', 'role.seller'].map(
      (name) => after.entities.find(({ key }) => key === name)!.id,
    );
    const graph = createDomainGraph(after);
    expect(graph.rootContractOf(contextRef)?.roleRefs).toEqual([
      buyerRef,
      sellerRef,
    ]);
    expect(
      graph.getEntity('56f272c4-3923-57fe-a3a8-63d6189daea8'),
    ).toMatchObject({
      responsibleRoleRef: buyerRef,
    });
    expect(
      graph.getEntity('f47d193f-141d-5413-adf7-cf08099cc721'),
    ).toMatchObject({
      responsibleRoleRef: sellerRef,
    });
    expect(graph.outgoing('6d883862-990a-5d25-a119-dd0e9f740605')).toEqual([
      expect.objectContaining({ kind: 'plays_role', targetRef: buyerRef }),
    ]);
    expect(() =>
      session.dispatch(
        {
          operator: 'bind_party_role',
          input: {
            contextRef,
            partyRole: {
              mode: 'create',
              key: 'role.third',
              name: 'Intermediary',
              label: '第三方',
            },
          },
        },
        { rationale: 'third party' },
      ),
    ).toThrow('已有双方');
    session.undo();
    expect(session.getDocument()).toEqual(buyer);
    session.undo();
    expect(session.getDocument()).toEqual(before);
  });

  it('binds and reassigns a channel role without changing the signing contract', () => {
    const session = setup();
    const contextRef = '10532f4a-f1bf-519a-a378-462613b6b837';
    const evidenceRef = '21028d3e-6700-5dec-a2eb-d50e7d7383d0';
    const contract = createDomainGraph(session.getDocument()).rootContractOf(
      'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
    );
    const input = {
      contextRef,
      partyRole: {
        mode: 'create' as const,
        key: 'role.inquirer',
        name: 'Inquirer',
        label: '询价方',
      },
      participantRef: '6d883862-990a-5d25-a119-dd0e9f740605',
      responsibleEvidenceRefs: [evidenceRef],
    };
    session.dispatch({ operator: 'bind_party_role', input });
    const bound = session.getDocument();
    const boundRoleId = bound.entities.find(
      ({ key }) => key === input.partyRole.key,
    )!.id;
    const graph = createDomainGraph(bound);
    expect(graph.getEntity(evidenceRef)).toMatchObject({
      responsibleRoleRef: boundRoleId,
    });
    expect(graph.incoming(boundRoleId)).toMatchObject([
      { kind: 'plays_role', sourceRef: '6d883862-990a-5d25-a119-dd0e9f740605' },
    ]);
    expect(
      graph.rootContractOf('ff25865e-e1a6-5c54-a4cc-c05b7753a3de'),
    ).toEqual(contract);
    expect(strictValidateDomainModel(bound).issues).toEqual([]);

    expect(() =>
      session.dispatch({
        operator: 'bind_party_role',
        input: {
          contextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
          partyRole: { mode: 'reuse', ref: boundRoleId },
        },
      }),
    ).toThrow('不属于上下文');
    expect(() =>
      session.dispatch({
        operator: 'rebind_responsible_role',
        input: {
          evidenceRef: '56f272c4-3923-57fe-a3a8-63d6189daea8',
          responsibleRoleRef: boundRoleId,
        },
      }),
    ).toThrow('请选择凭证所属上下文');
    expect(session.getDocument()).toBe(bound);

    session.dispatch({
      operator: 'rebind_responsible_role',
      input: { evidenceRef },
    });
    session.dispatch({
      operator: 'rebind_responsible_role',
      input: { evidenceRef, responsibleRoleRef: boundRoleId },
    });
    expect(session.getDocument()).toEqual(bound);
  });
});
