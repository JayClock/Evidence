import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createModelSession } from '../session/createModelSession.js';
import { updateEntityMutator } from './entityMutations.js';
import { createRelationshipMutator } from './relationshipMutations.js';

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
  proposalRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
  rfpRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
};

describe('business bindings', () => {
  it('links a proposal to its RFP only once, without creating a fulfillment item', () => {
    const session = setup();
    const before = session.getDocument();
    session.dispatch(
      { operator: 'link_proposal_to_rfp', input: link },
      { rationale: 'link' },
    );
    const after = session.getDocument();
    expect(after.relationships).toEqual([
      expect.objectContaining({
        kind: 'references',
        sourceRef: link.proposalRef,
        targetRef: link.rfpRef,
      }),
    ]);
    expect(after.entities).toEqual(before.entities);
    expect(after.rules).toEqual([]);
    session.dispatch(
      { operator: 'link_proposal_to_rfp', input: link },
      { rationale: 'repeat' },
    );
    expect(session.getDocument()).toBe(after);
    expect(() =>
      session.dispatch(
        {
          operator: 'link_proposal_to_rfp',
          input: {
            ...link,
            proposalRef: '4f59e126-a219-52d9-a089-8cfa5c9fbb5c',
          },
        },
        { rationale: 'cross channel' },
      ),
    ).toThrow('前期上下文');
    expect(session.getDocument()).toBe(after);
  });

  it('rejects an RFP response link from an anchored Proposal', () => {
    const model = { ...createEmptyDomainModel(), entities: fixture() };
    updateEntityMutator(model, link.proposalRef, {
      anchorRef: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    });
    const conflict = expect.objectContaining({
      code: 'entity.proposal.anchorRef.conflictWithRfp',
    });
    expect(() =>
      createRelationshipMutator(model, {
        type: 'relationship',
        id: 'relation.proposal-answers-rfp',
        label: '报价响应询价',
        kind: 'references',
        sourceRef: link.proposalRef,
        targetRef: link.rfpRef,
      }),
    ).toThrowError(conflict);
    expect(model.relationships).toEqual([]);
    expect(strictValidateDomainModel(model).issues).toEqual([]);

    const session = createModelSession({ document: model });
    expect(() =>
      session.dispatch({ operator: 'link_proposal_to_rfp', input: link }),
    ).toThrowError(conflict);
    expect(session.getDocument()).toBe(model);
    expect(session.canUndo()).toBe(false);
  });

  it('rejects adding an anchor to a Proposal that already answers an RFP', () => {
    const session = setup();
    session.dispatch({ operator: 'link_proposal_to_rfp', input: link });
    const before = session.getDocument();
    const model = structuredClone(before);

    expect(() =>
      updateEntityMutator(model, link.proposalRef, {
        anchorRef: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'entity.proposal.anchorRef.conflictWithRfp',
      }),
    );
    expect(model).toEqual(before);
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
