import { expect, it } from 'vitest';
import { strictValidateDomainModel } from '@evidence-poc/evidence-schema';
import { createProcurementModel } from '../testing/modelFixture.js';
import { bindPartyRoleMutator } from './businessBindings.js';
import { createEntityMutator, updateEntityMutator } from './entityMutations.js';
import { createModelSession } from '../session/createModelSession.js';

it('checks existing relationships before applying an entity edit', () => {
  const model = createProcurementModel();
  const before = structuredClone(model);
  expect(() =>
    updateEntityMutator(model, '462c8452-5d3d-53b2-a9a6-e4450c3c83f1', {
      responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    }),
  ).toThrowError(
    expect.objectContaining({
      code: 'relationship.fulfillment.sameResponsibleRole',
    }),
  );
  expect(() =>
    updateEntityMutator(model, '8ead6d7f-c79a-5a54-ae0e-b14395796aeb', {
      contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
    }),
  ).toThrowError(expect.objectContaining({ code: 'entity.roleContext.kind' }));
  expect(model).toEqual(before);
  updateEntityMutator(model, '462c8452-5d3d-53b2-a9a6-e4450c3c83f1', {
    responsibleRoleRef: undefined,
  });
  expect(strictValidateDomainModel(model).issues).toEqual([]);
});

it('checks existing children when changing the kind of their parent', () => {
  const model = createProcurementModel();
  model.entities.push(
    {
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
      key: 'context.sale',
      name: 'Sale',
      label: '销售',
    },
    {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: 'ee7d2ab5-6d70-5088-ad06-8080ed5eca1a',
      key: 'context.quote',
      name: 'Quotation',
      label: '报价单',
      parentContextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
    },
  );
  expect(() =>
    updateEntityMutator(model, 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de', {
      kind: 'domain',
    }),
  ).toThrowError(
    expect.objectContaining({ code: 'entity.parentContextRef.kind' }),
  );
  expect(strictValidateDomainModel(model).issues).toEqual([]);
});

it('keeps pre-contract responsibility independent when the parent root roles change', () => {
  const model = createProcurementModel();
  updateEntityMutator(model, '186b3e07-8be8-5cea-ad93-f899c416d066', {
    responsibleRoleRef: undefined,
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: 'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    key: 'role.agent',
    name: 'Agent',
    label: '委托代理人',
    contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: 'a82dca0e-9c4f-5dff-a2b2-2ffd20cd1d54',
    key: 'context.inquiry',
    name: 'Inquiry',
    label: '询价上下文',
    parentContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
    key: 'role.inquirer',
    name: 'Inquirer',
    label: '询价方',
    contextRef: 'a82dca0e-9c4f-5dff-a2b2-2ffd20cd1d54',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'evidence',
    kind: 'rfp',
    id: '453022f2-8c60-5ac9-aec0-e31038c1d46d',
    key: 'rfp.inquiry',
    name: 'Inquiry',
    label: '询价',
    contextRef: 'a82dca0e-9c4f-5dff-a2b2-2ffd20cd1d54',
    responsibleRoleRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
  });
  const before = structuredClone(model);
  expect(() =>
    updateEntityMutator(model, '453022f2-8c60-5ac9-aec0-e31038c1d46d', {
      responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    }),
  ).toThrowError(
    expect.objectContaining({ code: 'entity.responsibleRole.foreign' }),
  );
  expect(model).toEqual(before);
  updateEntityMutator(model, 'bec92c11-2455-5e8f-a8c0-07e6e3759259', {
    roleRefs: [
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    ],
  });
  expect(
    model.entities.find(
      ({ id }) => id === '453022f2-8c60-5ac9-aec0-e31038c1d46d',
    ),
  ).toEqual(
    before.entities.find(
      ({ id }) => id === '453022f2-8c60-5ac9-aec0-e31038c1d46d',
    ),
  );
  expect(strictValidateDomainModel(model).issues).toEqual([]);
});

it('rechecks an existing confirmation when a callback role changes kind', () => {
  const model = createProcurementModel();
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: 'fc3f3ef8-0ae9-517f-ad40-15bbb38f156d',
    key: 'role.bank',
    name: 'Bank',
    label: '银行',
    contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  });
  updateEntityMutator(model, '462c8452-5d3d-53b2-a9a6-e4450c3c83f1', {
    callbackRoleRefs: ['fc3f3ef8-0ae9-517f-ad40-15bbb38f156d'],
  });
  const before = structuredClone(model);
  expect(() =>
    updateEntityMutator(model, 'fc3f3ef8-0ae9-517f-ad40-15bbb38f156d', {
      kind: 'domain',
    }),
  ).toThrowError(expect.objectContaining({ code: 'entity.shape' }));
  expect(model).toEqual(before);
});

it('rechecks an existing reference when its proof becomes a confirmation', () => {
  const model = createProcurementModel();
  updateEntityMutator(model, 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a', {
    responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  });
  const session = createModelSession({ document: model });
  expect(() =>
    session.dispatch({
      operator: 'split_evidence_to_pair',
      input: {
        evidenceRef: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
        request: { mode: 'reuse', ref: '186b3e07-8be8-5cea-ad93-f899c416d066' },
      },
    }),
  ).toThrowError(
    expect.objectContaining({
      code: 'relationship.fulfillment.sameResponsibleRole',
    }),
  );
  expect(session.getDocument()).toBe(model);
  expect(session.canUndo()).toBe(false);
});

it('checks the proposed responsibilities together before binding a role to multiple documents', () => {
  const model = createProcurementModel();
  const refs = [
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  ];
  for (const ref of refs)
    updateEntityMutator(model, ref, { responsibleRoleRef: undefined });
  const before = structuredClone(model);
  expect(() =>
    bindPartyRoleMutator(model, {
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      partyRole: { mode: 'reuse', ref: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' },
      responsibleEvidenceRefs: refs,
    }),
  ).toThrowError(
    expect.objectContaining({
      code: 'relationship.fulfillment.sameResponsibleRole',
    }),
  );
  expect(model).toEqual(before);
});
