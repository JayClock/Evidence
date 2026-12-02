import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph } from '../model/graph.js';
import { createModelSession } from '../session/createModelSession.js';
import { updateEntityMutator } from './entityMutations.js';
import { createRelationshipMutator } from './relationshipMutations.js';

const fixture = (): EntityAST[] => [
  {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: 'context.channel',
    name: 'Sales Channel',
    label: '渠道',
    parentContextRef: 'context.sale',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: 'context.other',
    name: 'Alternative Channel',
    label: '其他渠道',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'domain',
    id: 'context.catalog',
    name: 'Product Catalog',
    label: '商品目录',
  },
  {
    type: 'entity',
    category: 'context',
    kind: 'contract',
    id: 'context.sale',
    name: 'Trade',
    label: '买卖',
    rootRefs: ['contract.sale'],
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'contract',
    id: 'contract.sale',
    name: 'Sales Agreement',
    label: '买卖合同',
    contextRef: 'context.sale',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'rfp',
    id: 'rfp.sale',
    name: 'Inquiry',
    label: '询价',
    contextRef: 'context.channel',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'proposal',
    id: 'proposal.sale',
    name: 'Quotation',
    label: '报价',
    contextRef: 'context.channel',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'proposal',
    id: 'proposal.other',
    name: 'Alternative Quotation',
    label: '其他报价',
    contextRef: 'context.other',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_request',
    id: 'request.delivery',
    name: 'Delivery Request',
    label: '请求交货',
    contextRef: 'context.sale',
  },
  {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_confirmation',
    id: 'confirmation.delivery',
    name: 'Delivery Confirmation',
    label: '交货确认',
    contextRef: 'context.sale',
  },
  {
    type: 'entity',
    category: 'participant',
    kind: 'party',
    id: 'party.buyer',
    name: 'Purchaser',
    label: '采购商',
  },
  {
    type: 'entity',
    category: 'participant',
    kind: 'thing',
    id: 'thing.product',
    name: 'Product',
    label: '商品',
    contextRef: 'context.catalog',
  },
];

const setup = () =>
  createModelSession({
    document: { ...createEmptyDomainModel(), entities: fixture() },
  });

const link = { proposalRef: 'proposal.sale', rfpRef: 'rfp.sale' };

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
            proposalRef: 'proposal.other',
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
      anchorRef: 'thing.product',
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
        anchorRef: 'thing.product',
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
      id: 'thing.goods',
      name: 'Product',
      label: '商品',
      domainContextRef: 'context.catalog',
    };
    const before = session.getDocument();
    expect(() =>
      session.dispatch(
        {
          operator: 'identify_subject_matter',
          input: {
            evidenceRefs: ['proposal.sale'],
            subjectMatter: { ...create, domainContextRef: 'context.missing' },
          },
        },
        { rationale: 'unknown domain' },
      ),
    ).toThrow('context.missing');
    expect(session.getDocument()).toBe(before);
    session.dispatch(
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: ['proposal.sale', 'proposal.sale'],
          subjectMatter: create,
        },
      },
      { rationale: 'identify' },
    );
    session.dispatch(
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: ['proposal.sale', 'request.delivery'],
          subjectMatter: { mode: 'reuse', ref: create.id },
        },
      },
      { rationale: 'reuse' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(graph.getEntity(create.id)).toMatchObject({
      category: 'participant',
      kind: 'thing',
      contextRef: 'context.catalog',
    });
    expect(graph.incoming(create.id).map(({ sourceRef }) => sourceRef)).toEqual(
      ['proposal.sale', 'request.delivery'],
    );
  });

  it('appends contract parties and binds evidence without overwriting responsibility', () => {
    const session = setup();
    const contextRef = 'context.sale';
    const before = session.getDocument();
    session.dispatch(
      {
        operator: 'bind_party_role',
        input: {
          contextRef,
          partyRole: {
            mode: 'create',
            id: 'role.buyer',
            name: 'Buyer',
            label: '买方',
          },
          participantRef: 'party.buyer',
          responsibleEvidenceRefs: ['request.delivery'],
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
              id: 'role.seller',
              name: 'Seller',
              label: '卖方',
            },
            responsibleEvidenceRefs: [
              'confirmation.delivery',
              'request.delivery',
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
            id: 'role.seller',
            name: 'Seller',
            label: '卖方',
          },
          responsibleEvidenceRefs: ['confirmation.delivery'],
        },
      },
      { rationale: 'bind seller' },
    );
    const graph = createDomainGraph(session.getDocument());
    expect(graph.rootContractOf(contextRef)?.roleRefs).toEqual([
      'role.buyer',
      'role.seller',
    ]);
    expect(graph.getEntity('request.delivery')).toMatchObject({
      responsibleRoleRef: 'role.buyer',
    });
    expect(graph.getEntity('confirmation.delivery')).toMatchObject({
      responsibleRoleRef: 'role.seller',
    });
    expect(graph.outgoing('party.buyer')).toEqual([
      expect.objectContaining({ kind: 'plays_role', targetRef: 'role.buyer' }),
    ]);
    expect(() =>
      session.dispatch(
        {
          operator: 'bind_party_role',
          input: {
            contextRef,
            partyRole: {
              mode: 'create',
              id: 'role.third',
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

  it('binds and reassigns a channel role without changing the parent contract', () => {
    const session = setup();
    const contextRef = 'context.channel';
    const evidenceRef = 'rfp.sale';
    const contract = createDomainGraph(session.getDocument()).rootContractOf(
      'context.sale',
    );
    const input = {
      contextRef,
      partyRole: {
        mode: 'create' as const,
        id: 'role.inquirer',
        name: 'Inquirer',
        label: '询价方',
      },
      participantRef: 'party.buyer',
      responsibleEvidenceRefs: [evidenceRef],
    };
    session.dispatch({ operator: 'bind_party_role', input });
    const bound = session.getDocument();
    const graph = createDomainGraph(bound);
    expect(graph.getEntity(evidenceRef)).toMatchObject({
      responsibleRoleRef: input.partyRole.id,
    });
    expect(graph.incoming(input.partyRole.id)).toMatchObject([
      { kind: 'plays_role', sourceRef: 'party.buyer' },
    ]);
    expect(graph.rootContractOf('context.sale')).toEqual(contract);
    expect(strictValidateDomainModel(bound).issues).toEqual([]);

    expect(() =>
      session.dispatch({
        operator: 'bind_party_role',
        input: {
          contextRef: 'context.sale',
          partyRole: { mode: 'reuse', ref: input.partyRole.id },
        },
      }),
    ).toThrow('不属于上下文');
    expect(() =>
      session.dispatch({
        operator: 'rebind_responsible_role',
        input: {
          evidenceRef: 'request.delivery',
          responsibleRoleRef: input.partyRole.id,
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
      input: { evidenceRef, responsibleRoleRef: input.partyRole.id },
    });
    expect(session.getDocument()).toEqual(bound);
  });
});
