import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  strictValidateDomainModel,
  type EntityAST,
  type AttributeAST,
  type DomainModelDocument,
  canonicalTimeAttributeName,
  evidenceTimeRolesOf,
} from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import { selectionOperators } from '../selection/selectionContext.js';
import { createModelSession } from '../session/createModelSession.js';

const buyerRef = '68200043-0f73-48d1-9781-bb3b2901ba06';
const sellerRef = 'e65cfe3e-f0d6-46c5-a981-8e3df84d1040';
const defaultInquirer = 'fa859209-6b87-470a-a81e-657fe31dec50';
const alternativeInquirer = '7f12a9c6-02b7-4ee7-86a0-caa1bd804439';
const fixture = (): DomainModelDocument => {
  const model = createEmptyDomainModel();
  const entities: EntityAST[] = [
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
      rootRefs: ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337'],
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
  for (const [id, key, contextRef] of [
    [buyerRef, 'role.buyer', 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de'],
    [sellerRef, 'role.seller', 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de'],
    [
      defaultInquirer,
      'role.existing-inquirer',
      '10532f4a-f1bf-519a-a378-462613b6b837',
    ],
    [
      alternativeInquirer,
      'role.alternate-inquirer',
      '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
    ],
  ] as const)
    entities.push({
      type: 'entity',
      category: 'role',
      kind: 'party',
      id,
      key,
      contextRef,
      name: 'Party',
      label: '业务当事方',
    });
  for (const entity of entities) {
    if (entity.category !== 'evidence') continue;
    entity.attributes = evidenceTimeRolesOf(entity).map(
      (timeRole): AttributeAST => {
        const name = canonicalTimeAttributeName(entity.kind, timeRole)!;
        return {
          name,
          label: name,
          meaning: name,
          timeRole,
          valueType: 'timestamp',
          required: true,
          keyData: true,
        };
      },
    );
    switch (entity.kind) {
      case 'contract':
        entity.roleRefs = [buyerRef, sellerRef];
        break;
      case 'fulfillment_request':
        entity.responsibleRoleRef = buyerRef;
        break;
      case 'fulfillment_confirmation':
        entity.responsibleRoleRef = sellerRef;
        break;
      case 'rfp':
      case 'proposal':
        entity.responsibleRoleRef =
          entity.key === 'proposal.other'
            ? alternativeInquirer
            : defaultInquirer;
        entity.subjectMatter = 'service';
    }
  }
  model.entities = entities;
  for (const [id, sourceRef, targetRef] of [
    [
      'relation.request-basis',
      '56f272c4-3923-57fe-a3a8-63d6189daea8',
      'd97680ab-dfe6-511d-a7cf-d2b9d0b21625',
    ],
    [
      'relation.request-result',
      'f47d193f-141d-5413-adf7-cf08099cc721',
      '56f272c4-3923-57fe-a3a8-63d6189daea8',
    ],
  ])
    model.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: id!,
      sourceRef: sourceRef!,
      targetRef: targetRef!,
      label: '履约关系',
    });
  return model;
};

const setup = () => createModelSession({ document: fixture() });

const link = {
  responseRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
  predecessorRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
};

describe('business bindings', () => {
  it('suggests a terminal signing once, supports cardinalities and locks the signed round', () => {
    const session = setup();
    const contract = 'd97680ab-dfe6-511d-a7cf-d2b9d0b21625';
    const selection = () => {
      const graph = createDomainGraph(session.getDocument());
      return selectionOperators(graph, [
        graph.getEntity(contract)!,
        graph.getEntity(link.responseRef)!,
      ]);
    };
    const input = { proposalRef: link.responseRef, contractRef: contract };
    const command = { operator: 'sign_contract' as const, input };
    expect(selection()).toEqual([
      {
        operator: 'upsert_relationships',
        input: {
          relationships: [
            {
              kind: 'signs',
              sourceRef: input.proposalRef,
              targetRef: input.contractRef,
              label: '签约创建',
            },
          ],
        },
      },
    ]);
    expect(() =>
      session.dispatch({
        ...command,
        input: { ...input, proposalRef: link.predecessorRef },
      }),
    ).toThrowError(
      expect.objectContaining({ code: 'relationship.signs.endpoints' }),
    );
    session.dispatch(command);
    expect(selection()).toEqual([]);
    const signing = session
      .getDocument()
      .relationships.find(({ kind }) => kind === 'signs')!;
    expect(signing).toMatchObject({
      sourceRef: input.proposalRef,
      targetRef: input.contractRef,
      label: '签约创建',
    });
    const graph = createDomainGraph(session.getDocument());
    expect(graph.classifyRelationshipSemantic(signing)).toBe('signing');
    expect(
      graph
        .negotiationRounds('10532f4a-f1bf-519a-a378-462613b6b837')
        .find(({ evidence }) => evidence.id === link.responseRef)
        ?.signingContracts.map(({ id }) => id),
    ).toEqual([contract]);
    session.dispatch({
      operator: 'update_relationship_cardinality',
      input: {
        relationshipId: signing.id,
        end: 'target',
        cardinality: { min: 0, max: 1 },
      },
    });
    expect(() => session.dispatch(command)).toThrowError(
      expect.objectContaining({ code: 'relationship.signs.duplicate' }),
    );
    const response = {
      operator: 'link_channel_response' as const,
      input: {
        responseRef: link.predecessorRef,
        predecessorRef: link.responseRef,
      },
    };
    expect(() => session.dispatch(response)).toThrowError(
      expect.objectContaining({ code: 'relationship.signing.nonTerminal' }),
    );
    session.dispatch({
      operator: 'delete_relationship',
      input: { relationshipId: signing.id },
    });
    session.dispatch(response);
    expect(selection()).toEqual([]);
    expect(() => session.dispatch(command)).toThrow(
      '只有终局方案可以签约创建合同',
    );
  });

  it('explains a conflicting fulfillment role before mutating the model', () => {
    const session = setup();
    const before = session.getDocument();
    const buyer = before.entities.find(({ id }) => id === buyerRef)!;
    const seller = before.entities.find(({ id }) => id === sellerRef)!;
    expect(() =>
      session.dispatch({
        operator: 'rebind_responsible_role',
        input: {
          evidenceRef: 'f47d193f-141d-5413-adf7-cf08099cc721',
          responsibleRoleRef: buyerRef,
        },
      }),
    ).toThrow(
      `配对端「请求交货」已由「${buyer.label}」负责。可选角色：${seller.label}。若需表达该方核对或内部留痕，请单列普通凭证。`,
    );
    expect(session.getDocument()).toEqual(before);
  });

  it('links a proposal to its RFP only once, without creating a fulfillment item', () => {
    const session = setup();
    const before = session.getDocument();
    session.dispatch(
      { operator: 'link_channel_response', input: link },
      { rationale: 'link' },
    );
    const after = session.getDocument();
    expect(after.relationships.slice(before.relationships.length)).toEqual([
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
    const model = fixture();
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

  it('binds a contract party to a participant without overwriting responsibility', () => {
    const session = setup();
    const contextRef = 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de';
    const before = session.getDocument();
    const bind = {
      contextRef,
      partyRole: { mode: 'reuse' as const, ref: buyerRef },
      participantRef: '6d883862-990a-5d25-a119-dd0e9f740605',
    };
    session.dispatch({
      operator: 'bind_party_role',
      input: {
        ...bind,
        responsibleEvidenceRefs: ['56f272c4-3923-57fe-a3a8-63d6189daea8'],
      },
    });
    const after = session.getDocument();
    expect(createDomainGraph(after).outgoing(bind.participantRef)).toEqual([
      expect.objectContaining({ kind: 'plays_role', targetRef: buyerRef }),
    ]);
    expect(() =>
      session.dispatch({
        operator: 'bind_party_role',
        input: {
          ...bind,
          responsibleEvidenceRefs: ['f47d193f-141d-5413-adf7-cf08099cc721'],
        },
      }),
    ).toThrow('已有责任角色');
    expect(() =>
      session.dispatch({
        operator: 'bind_party_role',
        input: {
          contextRef,
          partyRole: {
            mode: 'create',
            key: 'role.third',
            name: 'Third Party',
            label: '第三方',
          },
        },
      }),
    ).toThrow('已有双方');
    expect(session.getDocument()).toBe(after);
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
    };
    session.dispatch({ operator: 'bind_party_role', input });
    const withNewRole = session.getDocument();
    const boundRoleId = withNewRole.entities.find(
      ({ key }) => key === input.partyRole.key,
    )!.id;
    session.dispatch({
      operator: 'rebind_responsible_role',
      input: { evidenceRef, responsibleRoleRef: boundRoleId },
    });
    const bound = session.getDocument();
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

    expect(() =>
      session.dispatch({
        operator: 'rebind_responsible_role',
        input: { evidenceRef },
      }),
    ).toThrow('责任角色');
    session.dispatch({
      operator: 'rebind_responsible_role',
      input: { evidenceRef, responsibleRoleRef: boundRoleId },
    });
    expect(session.getDocument()).toEqual(bound);
  });
});
