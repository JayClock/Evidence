import {
  sharedSigningChannelModel,
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import { strictValidateDomainModel } from '@evidence/model-core';
import type { EvidenceEntityAST, ParticipantEntityAST } from '@evidence/schema';

import {
  createContractMutator,
  renameEntityMutator,
  createEntityMutator,
  deleteEntitiesMutator,
  replaceContextRootsMutator,
  updateEntityMutator,
  entityReferences,
} from './entityMutations.js';
import { createModelSession, ModelMutationError } from '../index.js';
import { createRuleMutator } from './ruleMutations.js';

const base = () => createProcurementModel();

const expectCode = (work: () => unknown, code: string): ModelMutationError => {
  try {
    work();
  } catch (error) {
    expect(error).toBeInstanceOf(ModelMutationError);
    const mutationError = error as ModelMutationError;

    expect(mutationError.code).toBe(code);
    return mutationError;
  }

  throw new Error(`expected mutation to fail with ${code}`);
};

const newThing = (): ParticipantEntityAST => ({
  type: 'entity',
  id: '094c7bd8-de9c-515b-ada3-eb86de03238a',
  key: 'thing.service',
  category: 'participant',
  kind: 'thing',
  name: 'Service',
  label: '服务',
  contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
});

describe('createEntityMutator', () => {
  it('appends an entity without mutating the input document', () => {
    const document = base();
    const snapshot = structuredClone(document);
    const entity = newThing();

    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createEntityMutator(draft, entity),
    );

    expect(document).toEqual(snapshot);
    expect(outcome.document.entities.at(-1)).toEqual(entity);
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set(['094c7bd8-de9c-515b-ada3-eb86de03238a']),
    );
    expect(outcome.result).toEqual(entity);
  });

  it('rejects ids outside the grammar and duplicate ids', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, { ...newThing(), id: 'Thing.Service' }),
        ),
      'id.invalid',
    );
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            ...newThing(),
            id: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
          }),
        ),
      'id.duplicate',
    );
  });

  it('keeps participant kinds with their required context', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: '719a64dc-b5b6-5224-ae92-6e03c2f9020a',
            key: 'party.new-agent',
            category: 'participant',
            kind: 'party',
            name: 'New Agent',
            label: '新经办人',
            contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          }),
        ),
      'entity.participantParty.contextKind',
    );
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            ...newThing(),
            id: 'cd8940cb-c4f8-58c1-a73f-26764383a2f5',
            contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          }),
        ),
      'entity.evidenceContext.kind',
    );
  });

  it('binds roles to an existing context', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: '89f48eae-6dca-5d23-a96f-229fbd56c693',
            key: 'role.ghost',
            category: 'role',
            kind: 'party',
            name: 'External Agent',
            label: '外部角色',
            contextRef: 'acd2ee6c-2204-50f3-a963-f78059981f7e',
          }),
        ),
      'entity.contextRef.unresolved',
    );
  });

  it.each(['party', 'context', 'evidence', 'third_party', 'domain'] as const)(
    'checks the owner of an inserted %s Role',
    (kind) => {
      const document = base();
      createEntityMutator(document, {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: '1620437f-3b17-5792-a2c1-b37e26e6c2b7',
        key: 'context.pre',
        name: 'Pre-contract',
        label: '签约前协商',
      });
      const insert = (contextRef: string) =>
        createEntityMutator(document, {
          type: 'entity',
          category: 'role',
          kind,
          id: 'b0a9c2ec-b8f9-57e9-aa31-ea00c5fc2e75',
          key: 'role.new',
          name: 'Role',
          label: '经办人',
          contextRef,
        });
      if (kind === 'party') {
        expect(insert('2da449be-a588-5bae-a003-e992e75c00de')).toMatchObject({
          kind,
        });
        return;
      }
      expectCode(
        () => insert('2da449be-a588-5bae-a003-e992e75c00de'),
        'entity.roleContext.kind',
      );
      expect(insert('1620437f-3b17-5792-a2c1-b37e26e6c2b7')).toMatchObject({
        contextRef: '1620437f-3b17-5792-a2c1-b37e26e6c2b7',
      });
    },
  );

  it('rejects an evidence moment in the wrong context kind', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: 'f9f41bf8-f86a-5593-aeac-d8c16650fff5',
            key: 'request.refund',
            category: 'evidence',
            kind: 'fulfillment_request',
            name: 'Refund Request',
            label: '退款请求',
            contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
            responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          }),
        ),
      'entity.evidenceContext.kind',
    );
  });

  it('checks the kind of a supplied responsible role', () => {
    const document = base();
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: 'f9f41bf8-f86a-5593-aeac-d8c16650fff5',
            key: 'request.refund',
            category: 'evidence',
            kind: 'fulfillment_request',
            name: 'Refund Request',
            label: '退款请求',
            contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
            responsibleRoleRef: '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
          }),
        ),
      'entity.responsibleRole.notPartyRole',
    );
  });

  it('rejects a Contract with a non-Party Role', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: '19f37f52-8b5c-585f-ad6f-7c7adc6b3fcc',
            key: 'contract.other',
            category: 'evidence',
            kind: 'contract',
            name: 'Supplemental Agreement',
            label: '补充协议',
            contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
            roleRefs: [
              '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
              '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
            ],
          }),
        ),
      'entity.roleRefs.notPartyRole',
    );
  });

  it('is undone by its inverse', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createEntityMutator(draft, newThing()),
    );
    const restored = { document: outcome.undo() };

    expect(restored.document).toEqual(document);
  });
});

describe('createContractMutator', () => {
  const contract = (): EvidenceEntityAST => ({
    type: 'entity',
    id: '3277188e-978d-540b-a536-b24016afcca1',
    key: 'contract.service',
    category: 'evidence',
    kind: 'contract',
    name: 'Service Agreement',
    label: '服务协议',
    contextRef: 'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
    roleRefs: [
      '16a0e5e5-fc93-54b1-a501-3a914658d222',
      'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
    ],
  });

  const withEmptyContext = () => {
    const document = base();

    document.entities.push(
      {
        type: 'entity',
        id: 'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
        key: 'context.service',
        category: 'context',
        kind: 'contract',
        name: 'Service Engagement',
        label: '服务合同上下文',
      },
      {
        type: 'entity',
        id: '16a0e5e5-fc93-54b1-a501-3a914658d222',
        key: 'role.client',
        category: 'role',
        kind: 'party',
        name: 'Client',
        label: '委托方',
        contextRef: 'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
      },
      {
        type: 'entity',
        id: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
        key: 'role.provider',
        category: 'role',
        kind: 'party',
        name: 'Service Provider',
        label: '服务方',
        contextRef: 'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
      },
    );

    return document;
  };

  it('creates the contract and links it as the context root', () => {
    const document = withEmptyContext();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createContractMutator(draft, contract()),
    );
    const context = outcome.document.entities.find(
      (entity) => entity.id === 'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
    );

    expect(
      outcome.document.entities.some(
        (entity) => entity.id === '3277188e-978d-540b-a536-b24016afcca1',
      ),
    ).toBe(true);
    expect(context).toMatchObject({
      rootRefs: ['3277188e-978d-540b-a536-b24016afcca1'],
    });
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set([
        '3277188e-978d-540b-a536-b24016afcca1',
        'fdfe31ce-416b-50dc-a37b-4574c6e2a899',
      ]),
    );
  });

  it('refuses a context that already declares roots', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createContractMutator(draft, {
            ...contract(),
            id: '7be8e1cc-fa73-59c1-a7b0-19fd9bb7b39c',
            contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
            roleRefs: [
              '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
              '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
            ],
          }),
        ),
      'context.rootMissing',
    );
  });

  it('refuses non-contract evidence', () => {
    const document = withEmptyContext();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createContractMutator(draft, {
            ...contract(),
            kind: 'proposal',
          }),
        ),
      'context.responsibility',
    );
  });

  it('is undone by its inverse', () => {
    const document = withEmptyContext();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createContractMutator(draft, contract()),
    );

    expect(outcome.undo()).toEqual(document);
  });
});

describe('updateEntityMutator', () => {
  it('patches fields and restores them on undo', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        updateEntityMutator(draft, '186b3e07-8be8-5cea-ad93-f899c416d066', {
          label: '付款申请',
        }),
    );

    expect(
      outcome.document.entities.find(
        (entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
      )?.label,
    ).toBe('付款申请');
    expect(outcome.undo()).toEqual(document);
  });

  it('deletes a field when the patch value is undefined', () => {
    const document = base();

    document.entities[0]!.notes = '临时说明';

    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        updateEntityMutator(draft, 'e0d0675e-06b3-5915-af89-0107287723fe', {
          notes: undefined,
        }),
    );

    expect(
      'notes' in
        (outcome.document.entities[0] as unknown as Record<string, unknown>),
    ).toBe(false);
    expect(outcome.undo()).toEqual(document);
  });

  it('rejects immutable and unknown ids', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          updateEntityMutator(draft, '186b3e07-8be8-5cea-ad93-f899c416d066', {
            id: '79a88328-8cad-5e1a-a802-cf143b046813',
          } as never),
        ),
      'entity.immutableField',
    );
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          updateEntityMutator(draft, 'request.ghost', { label: 'x' }),
        ),
      'entity.notFound',
    );
  });
});

describe('structural entity edits', () => {
  it.each([
    [
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      { callbackRoleRefs: ['60db6e9d-fb72-5844-a565-ecfdfeabe61b'] },
      'entity.shape',
    ],
    [
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      { callbackRoleRefs: [] },
      'entity.shape',
    ],
    [
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      { asyncAcceptance: true },
      'entity.shape',
    ],
    [
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      { fulfillmentAction: 'Pay' },
      'entity.shape',
    ],
    [
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      { fulfillmentAction: '   ' },
      'entity.shape',
    ],
    [
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      {
        roleRefs: [
          '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        ],
      },
      'entity.roleRefs.count',
    ],
  ] satisfies [string, Partial<EvidenceEntityAST>, string][])(
    'rejects invalid %s fields %j before mutating the entity',
    (id, patch, code) => {
      const document = base();
      const before = structuredClone(document);
      expectCode(() => updateEntityMutator(document, id, patch), code);
      expect(document).toEqual(before);
    },
  );

  it('accepts valid request metadata and callback delegates', () => {
    const document = base();
    createEntityMutator(document, {
      type: 'entity',
      category: 'role',
      kind: 'third_party',
      id: 'fc3f3ef8-0ae9-517f-ad40-15bbb38f156d',
      key: 'role.bank',
      name: 'Bank',
      label: '银行',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    });
    const request = {
      asyncAcceptance: true,
      fulfillmentAction: 'Pay',
    } as const;
    const confirmation = {
      callbackRoleRefs: ['fc3f3ef8-0ae9-517f-ad40-15bbb38f156d'],
    };
    expect(
      updateEntityMutator(
        document,
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        request,
      ),
    ).toMatchObject(request);
    expect(
      updateEntityMutator(
        document,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        confirmation,
      ),
    ).toMatchObject(confirmation);
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('rejects clearing a party’s Domain Context while a story uses it as a seed', () => {
    const document = base();
    const id = '01000013-0000-5000-8000-000000000000';
    createEntityMutator(document, {
      ...newThing(),
      id,
      key: 'party.service',
      kind: 'party',
    });
    document.stories.push({
      type: 'story',
      id: 'service',
      title: '创建服务',
      kind: 'primary',
      primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      fixtures: [{ id: 'create', workObjectRef: id, values: {} }],
      steps: createPaymentStory().steps,
    });
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    const before = structuredClone(document);
    expectCode(
      () => updateEntityMutator(document, id, { contextRef: undefined }),
      'entity.contextRef.missing',
    );
    expect(document).toEqual(before);
  });
});

describe('deleteEntitiesMutator', () => {
  it('retains the shared channel and other signing edge when deleting one contract context and its members', () => {
    const model = sharedSigningChannelModel();
    const buyerRefs = model.entities
      .filter(
        (entity) =>
          entity.id === 'buyer' ||
          ('contextRef' in entity && entity.contextRef === 'buyer'),
      )
      .map(({ id }) => id);
    const { document } = runMutation(model, (draft) =>
      deleteEntitiesMutator(draft, buyerRefs, { cascade: true }),
    );
    expect(document.entities.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['channel', 'quote', 'seller.agreement']),
    );
    expect(document.relationships.map(({ id }) => id)).toEqual([
      'quote-seller.agreement',
    ]);
  });

  it('checks references outside a multi-selection and deletes the selected objects in either order', () => {
    const document = base();
    const ids = [
      '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    ];
    const remove = (ids: string[]) =>
      runMutation(document, (draft) =>
        deleteEntitiesMutator(draft, ids, { cascade: true }),
      );
    const blocked = expectCode(
      () => remove(ids.slice(0, 2)),
      'entity.referenced',
    );
    expect(blocked.details).toContain(
      "entity 'bec92c11-2455-5e8f-a8c0-07e6e3759259' roleRefs",
    );
    const forward = remove(ids);
    expect(
      forward.document.entities.filter((entity) => ids.includes(entity.id)),
    ).toEqual([]);
    expect(remove([...ids].reverse()).document).toEqual(forward.document);
    expect(forward.undo()).toEqual(document);
  });

  it('deletes an unreferenced entity and restores it on undo', () => {
    const document = base();

    document.entities.push(newThing());

    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        deleteEntitiesMutator(draft, ['094c7bd8-de9c-515b-ada3-eb86de03238a']),
    );

    expect(
      outcome.document.entities.some(
        (entity) => entity.id === '094c7bd8-de9c-515b-ada3-eb86de03238a',
      ),
    ).toBe(false);
    expect(outcome.undo()).toEqual(document);
  });

  it('refuses to delete a referenced object unless cascading', () => {
    const document = base();
    const error = expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntitiesMutator(draft, [
            '186b3e07-8be8-5cea-ad93-f899c416d066',
          ]),
        ),
      'entity.referenced',
    );

    expect(error.details.join(' ')).toContain(
      'relation.confirmation-references-request',
    );
    expect(
      entityReferences(document, '186b3e07-8be8-5cea-ad93-f899c416d066').length,
    ).toBeGreaterThan(0);
  });

  it('cascades removable references in one undo step', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        deleteEntitiesMutator(
          draft,
          [
            '186b3e07-8be8-5cea-ad93-f899c416d066',
            '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          ],
          {
            cascade: true,
          },
        ),
    );

    expect(
      outcome.document.relationships.some(
        (relationship) =>
          relationship.targetRef === '186b3e07-8be8-5cea-ad93-f899c416d066',
      ),
    ).toBe(false);
    expect(
      outcome.document.rules.some(
        (rule) => rule.id === 'rule.payment-completed',
      ),
    ).toBe(false);
    expect(outcome.undo()).toEqual(document);
  });

  it('cascades rules bound to deleted evidence even when their subject or target survives', () => {
    const document = base();
    const slip = document.entities.find(
      ({ key }) => key === 'evidence.bank-slip',
    )!;
    const confirmation = document.entities.find(
      ({ id }) => id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    )!;
    const rules = {
      type: 'rule',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: { slip: { ref: slip.id } },
    } as const;
    createRuleMutator(document, {
      ...rules,
      id: 'rule.bank-slip-required',
      kind: 'precondition',
      label: '检查银行回单',
      description: '付款确认前检查银行回单。',
      expression: 'has(slip.created_at)',
      trigger: { event: 'before_emit', subjectRef: confirmation.id },
      resultType: 'bool',
    });
    confirmation.attributes!.push({
      name: 'posted_at',
      label: '银行入账时间',
      meaning: '取自银行回单的形成时间。',
      valueType: 'timestamp',
      required: false,
    });
    createRuleMutator(document, {
      ...rules,
      id: 'rule.bank-slip-time',
      kind: 'derivation',
      label: '取银行入账时间',
      description: '从银行回单读取入账时间。',
      expression: 'slip.created_at',
      target: { entityRef: confirmation.id, attribute: 'posted_at' },
      resultType: 'timestamp',
    });
    expect(confirmation.attributes?.at(-1)?.derivedByRuleRef).toBe(
      'rule.bank-slip-time',
    );
    const session = createModelSession({ document });
    const outcome = session.dispatch({
      operator: 'delete_entities',
      input: { entityRefs: [slip.key], cascade: true },
    });
    expect(outcome.document.rules).toEqual(document.rules.slice(0, -2));
    expect(
      outcome.document.entities
        .find(({ id }) => id === confirmation.id)
        ?.attributes?.at(-1),
    ).not.toHaveProperty('derivedByRuleRef');
    expect(strictValidateDomainModel(outcome.document).issues).toEqual([]);
    session.undo();
    expect(session.getDocument()).toBe(document);
  });

  it('still refuses cascade when responsibility depends on the object', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntitiesMutator(
            draft,
            ['49cf3b57-b5d5-5982-a5a6-dda759fc3da4'],
            {
              cascade: true,
            },
          ),
        ),
      'entity.referenced',
    );
  });

  it('rejects unknown ids', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntitiesMutator(draft, ['entity.ghost']),
        ),
      'entity.notFound',
    );
  });
});

describe('replaceContextRootsMutator', () => {
  it('replaces roots and restores them on undo', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        replaceContextRootsMutator(
          draft,
          '2da449be-a588-5bae-a003-e992e75c00de',
          ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337'],
        ),
    );

    expect(
      outcome.document.entities.find(
        (entity) => entity.id === '2da449be-a588-5bae-a003-e992e75c00de',
      ),
    ).toMatchObject({ rootRefs: ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337'] });
    expect(outcome.undo()).toEqual(document);
  });

  it('rejects unknown roots', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          replaceContextRootsMutator(
            draft,
            '2da449be-a588-5bae-a003-e992e75c00de',
            ['thing.ghost'],
          ),
        ),
      'entity.notFound',
    );
  });
});

describe('renameEntityMutator', () => {
  it('keeps names and key in one reversible transaction and preserves redo on identical input', () => {
    const document = base();
    const entity = document.entities[0]!;
    const session = createModelSession({ document });
    const input = {
      entityId: entity.id,
      name: 'Purchasing',
      label: '采购',
      key: 'context.purchasing',
    };
    const { transaction } = session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: input.entityId,
            label: input.label,
            name: input.name,
            key: input.key,
          },
        ],
      },
    });
    expect(transaction?.patches).toHaveLength(3);
    expect(session.getGraph().getEntity(entity.id)).toMatchObject({
      name: input.name,
      label: input.label,
      key: input.key,
    });
    expect(session.undo()).toBe(true);
    const graph = session.getGraph();
    const noop = session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: entity.id,
            key: entity.key,
            label: entity.label,
            name: entity.name,
          },
        ],
      },
    });
    expect(noop.transaction).toBeNull();
    expect(session.getGraph()).toBe(graph);
    expect(session.canUndo()).toBe(false);
    expect(session.redo()).toBe(true);
  });

  it('validates all fields before writing and keeps generic updates key-locked', () => {
    const document = base();
    const original = structuredClone(document);
    const entityId = document.entities[0]!.id;
    const key = document.entities[1]!.key;
    for (const invalid of [
      { name: '  ' },
      { label: ' ' },
      { key: 'Party.User' },
      { field: 'label', value: '旧签名' },
    ])
      expect(() =>
        renameEntityMutator(document, { entityId, ...invalid }),
      ).toThrow();
    expectCode(
      () => renameEntityMutator(document, { entityId }),
      'entity.shape',
    );
    expectCode(
      () => renameEntityMutator(document, { entityId, key, name: 'New' }),
      'key.duplicate',
    );
    expectCode(
      () => updateEntityMutator(document, entityId, { key }),
      'entity.immutableField',
    );
    expect(document).toEqual(original);
  });

  it('retains the root contract capture after a business key rename', () => {
    const model = base();
    const story = createPaymentStory();
    const [signed, requested] = story.steps;
    const contract = { stepRef: signed!.id, jsonpath: '$.id' };
    requested!.pathParameters = { contractId: contract };
    model.stories.push(story);
    renameEntityMutator(model, {
      entityId: signed!.workObjectRef,
      key: 'contract.membership',
    });
    expect(requested!.pathParameters).toEqual({ contractId: contract });
  });
});
