import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import {
  strictValidateDomainModel,
  type EvidenceEntityAST,
  type ParticipantEntityAST,
} from '@evidence-poc/evidence-schema';

import {
  createContractMutator,
  createEntityMutator,
  deleteEntityMutator,
  deleteEntitiesMutator,
  replaceContextRootsMutator,
  updateEntityMutator,
  entityReferences,
} from './entityMutations.js';
import { ModelMutationError } from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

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
  id: 'thing.service',
  category: 'participant',
  kind: 'thing',
  name: 'Service',
  label: '服务',
  contextRef: 'context.catalogue',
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
    expect(new Set(outcome.affectedIds)).toEqual(new Set(['thing.service']));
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
          createEntityMutator(draft, { ...newThing(), id: 'thing.product' }),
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
            id: 'party.new-agent',
            category: 'participant',
            kind: 'party',
            name: 'New Agent',
            label: '新经办人',
            contextRef: 'context.procurement',
          }),
        ),
      'entity.participantParty.contextKind',
    );
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            ...newThing(),
            id: 'thing.raw',
            contextRef: 'context.procurement',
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
            id: 'role.ghost',
            category: 'role',
            kind: 'party',
            name: 'External Agent',
            label: '外部角色',
            contextRef: 'context.ghost',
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
        id: 'context.pre',
        name: 'Pre-contract',
        label: '签约前协商',
        parentContextRef: 'context.procurement',
      });
      const insert = (contextRef: string) =>
        createEntityMutator(document, {
          type: 'entity',
          category: 'role',
          kind,
          id: 'role.new',
          name: 'Role',
          label: '经办人',
          contextRef,
        });
      expectCode(() => insert('context.catalogue'), 'entity.roleContext.kind');
      if (kind === 'party' || kind === 'domain')
        expect(insert('context.pre')).toMatchObject({
          contextRef: 'context.pre',
        });
      else expectCode(() => insert('context.pre'), 'entity.roleContext.kind');
    },
  );

  it.each([
    ['contract', 'context.procurement'],
    ['domain', 'context.procurement'],
    ['pre_contract', 'context.catalogue'],
    ['pre_contract', 'role.buyer'],
  ] as const)(
    'refuses a %s Context with parent %s',
    (kind, parentContextRef) => {
      expectCode(
        () =>
          createEntityMutator(base(), {
            type: 'entity',
            category: 'context',
            kind,
            id: 'context.new',
            name: 'Context',
            label: '新业务',
            parentContextRef,
          }),
        'entity.parentContextRef.kind',
      );
    },
  );

  it('rejects an evidence moment in the wrong context kind', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: 'request.refund',
            category: 'evidence',
            kind: 'fulfillment_request',
            name: 'Refund Request',
            label: '退款请求',
            contextRef: 'context.catalogue',
            responsibleRoleRef: 'role.buyer',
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
            id: 'request.refund',
            category: 'evidence',
            kind: 'fulfillment_request',
            name: 'Refund Request',
            label: '退款请求',
            contextRef: 'context.procurement',
            responsibleRoleRef: 'role.catalogue-item',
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
            id: 'contract.other',
            category: 'evidence',
            kind: 'contract',
            name: 'Supplemental Agreement',
            label: '补充协议',
            contextRef: 'context.procurement',
            roleRefs: ['role.catalogue-item'],
          }),
        ),
      'entity.roleRefs.notPartyRole',
    );
  });

  it('requires parent contexts to exist', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createEntityMutator(draft, {
            type: 'entity',
            id: 'context.channel',
            category: 'context',
            kind: 'pre_contract',
            name: 'Missing Agreement',
            label: '幽灵上下文',
            parentContextRef: 'context.ghost',
          }),
        ),
      'entity.contextRef.unresolved',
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
    id: 'contract.service',
    category: 'evidence',
    kind: 'contract',
    name: 'Service Agreement',
    label: '服务协议',
    contextRef: 'context.service',
    roleRefs: ['role.client', 'role.provider'],
  });

  const withEmptyContext = () => {
    const document = base();

    document.entities.push(
      {
        type: 'entity',
        id: 'context.service',
        category: 'context',
        kind: 'contract',
        name: 'Service Engagement',
        label: '服务合同上下文',
      },
      {
        type: 'entity',
        id: 'role.client',
        category: 'role',
        kind: 'party',
        name: 'Client',
        label: '委托方',
        contextRef: 'context.service',
      },
      {
        type: 'entity',
        id: 'role.provider',
        category: 'role',
        kind: 'party',
        name: 'Service Provider',
        label: '服务方',
        contextRef: 'context.service',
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
      (entity) => entity.id === 'context.service',
    );

    expect(
      outcome.document.entities.some(
        (entity) => entity.id === 'contract.service',
      ),
    ).toBe(true);
    expect(context).toMatchObject({ rootRefs: ['contract.service'] });
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set(['contract.service', 'context.service']),
    );
  });

  it('refuses a context that already declares roots', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createContractMutator(draft, {
            ...contract(),
            id: 'contract.second',
            contextRef: 'context.procurement',
            roleRefs: ['role.buyer', 'role.seller'],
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
        updateEntityMutator(draft, 'request.payment', {
          label: '付款申请',
        }),
    );

    expect(
      outcome.document.entities.find(
        (entity) => entity.id === 'request.payment',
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
        updateEntityMutator(draft, 'context.procurement', {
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
          updateEntityMutator(draft, 'request.payment', {
            id: 'request.other',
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
      'confirmation.payment',
      { callbackRoleRefs: ['role.buyer'] },
      'entity.shape',
    ],
    ['confirmation.payment', { callbackRoleRefs: [] }, 'entity.shape'],
    ['confirmation.payment', { asyncAcceptance: true }, 'entity.shape'],
    ['confirmation.payment', { fulfillmentAction: 'Pay' }, 'entity.shape'],
    ['request.payment', { fulfillmentAction: '   ' }, 'entity.shape'],
    [
      'contract.procurement',
      { roleRefs: ['role.buyer', 'role.buyer'] },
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
      id: 'role.bank',
      name: 'Bank',
      label: '银行',
      contextRef: 'context.procurement',
    });
    const request = {
      asyncAcceptance: true,
      fulfillmentAction: 'Pay',
    } as const;
    const confirmation = { callbackRoleRefs: ['role.bank'] };
    expect(
      updateEntityMutator(document, 'request.payment', request),
    ).toMatchObject(request);
    expect(
      updateEntityMutator(document, 'confirmation.payment', confirmation),
    ).toMatchObject(confirmation);
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it.each([
    ['thing', { lifecycle: 'readonly' }],
    ['party', { lifecycle: undefined, contextRef: undefined }],
  ] satisfies [ParticipantEntityAST['kind'], Partial<ParticipantEntityAST>][])(
    'keeps a %s eligible while a story uses it as a work object',
    (kind, patch) => {
      const document = base();
      const id = `${kind}.service`;
      createEntityMutator(document, {
        ...newThing(),
        id,
        kind,
        lifecycle: 'creatable',
      });
      document.stories.push({
        type: 'story',
        id: 'service',
        title: '创建服务',
        kind: 'primary',
        steps: [
          {
            id: 'create',
            sequence: 1,
            actorRef: 'role.seller',
            activity: '创建',
            workObjectRef: id,
            asOf: '2026-01-01T00:00:00Z',
            basedOn: [],
            values: {},
          },
        ],
      });
      expect(strictValidateDomainModel(document).issues).toEqual([]);
      const before = structuredClone(document);
      const error = expectCode(
        () => updateEntityMutator(document, id, patch),
        'entity.referenced',
      );
      expect(error.message).toContain('service#create');
      expect(document).toEqual(before);
    },
  );
});

describe('deleteEntityMutator', () => {
  it('checks references outside a multi-selection and deletes the selected objects in either order', () => {
    const document = base();
    const ids = ['role.seller', 'request.payment', 'contract.procurement'];
    const remove = (ids: string[]) =>
      runMutation(document, (draft) =>
        deleteEntitiesMutator(draft, ids, { cascade: true }),
      );
    const blocked = expectCode(
      () => remove(ids.slice(0, 2)),
      'entity.referenced',
    );
    expect(blocked.details).toContain("entity 'contract.procurement' roleRefs");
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
        deleteEntityMutator(draft, 'thing.service'),
    );

    expect(
      outcome.document.entities.some((entity) => entity.id === 'thing.service'),
    ).toBe(false);
    expect(outcome.undo()).toEqual(document);
  });

  it('refuses to delete a referenced object unless cascading', () => {
    const document = base();
    const error = expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntityMutator(draft, 'request.payment'),
        ),
      'entity.referenced',
    );

    expect(error.details.join(' ')).toContain(
      'relation.confirmation-references-request',
    );
    expect(
      entityReferences(document, 'request.payment').length,
    ).toBeGreaterThan(0);
  });

  it('cascades removable references in one undo step', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        deleteEntityMutator(draft, 'request.payment', {
          cascade: true,
        }),
    );

    expect(
      outcome.document.relationships.some(
        (relationship) => relationship.targetRef === 'request.payment',
      ),
    ).toBe(false);
    expect(
      outcome.document.rules.some(
        (rule) => rule.id === 'rule.payment-completed',
      ),
    ).toBe(false);
    expect(outcome.undo()).toEqual(document);
  });

  it('still refuses cascade when responsibility depends on the object', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntityMutator(draft, 'role.seller', { cascade: true }),
        ),
      'entity.referenced',
    );
  });

  it('rejects unknown ids', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          deleteEntityMutator(draft, 'entity.ghost'),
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
        replaceContextRootsMutator(draft, 'context.catalogue', [
          'thing.product',
        ]),
    );

    expect(
      outcome.document.entities.find(
        (entity) => entity.id === 'context.catalogue',
      ),
    ).toMatchObject({ rootRefs: ['thing.product'] });
    expect(outcome.undo()).toEqual(document);
  });

  it('rejects unknown roots', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          replaceContextRootsMutator(draft, 'context.catalogue', [
            'thing.ghost',
          ]),
        ),
      'entity.notFound',
    );
  });
});
