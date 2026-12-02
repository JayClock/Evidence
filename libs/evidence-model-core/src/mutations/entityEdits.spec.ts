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
    updateEntityMutator(model, 'confirmation.payment', {
      responsibleRoleRef: 'role.seller',
    }),
  ).toThrowError(
    expect.objectContaining({
      code: 'relationship.fulfillment.sameResponsibleRole',
    }),
  );
  expect(() =>
    updateEntityMutator(model, 'role.catalogue-item', {
      contextRef: 'context.catalogue',
    }),
  ).toThrowError(expect.objectContaining({ code: 'entity.roleContext.kind' }));
  expect(model).toEqual(before);
  updateEntityMutator(model, 'confirmation.payment', {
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
      id: 'context.sale',
      name: 'Sale',
      label: '销售',
    },
    {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: 'context.quote',
      name: 'Quotation',
      label: '报价单',
      parentContextRef: 'context.sale',
    },
  );
  expect(() =>
    updateEntityMutator(model, 'context.sale', { kind: 'domain' }),
  ).toThrowError(
    expect.objectContaining({ code: 'entity.parentContextRef.kind' }),
  );
  expect(strictValidateDomainModel(model).issues).toEqual([]);
});

it('keeps pre-contract responsibility independent when the parent root roles change', () => {
  const model = createProcurementModel();
  updateEntityMutator(model, 'request.payment', {
    responsibleRoleRef: undefined,
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: 'role.agent',
    name: 'Agent',
    label: '委托代理人',
    contextRef: 'context.procurement',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'context',
    kind: 'pre_contract',
    id: 'context.inquiry',
    name: 'Inquiry',
    label: '询价上下文',
    parentContextRef: 'context.procurement',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: 'role.inquirer',
    name: 'Inquirer',
    label: '询价方',
    contextRef: 'context.inquiry',
  });
  createEntityMutator(model, {
    type: 'entity',
    category: 'evidence',
    kind: 'rfp',
    id: 'rfp.inquiry',
    name: 'Inquiry',
    label: '询价',
    contextRef: 'context.inquiry',
    responsibleRoleRef: 'role.inquirer',
  });
  const before = structuredClone(model);
  expect(() =>
    updateEntityMutator(model, 'rfp.inquiry', {
      responsibleRoleRef: 'role.seller',
    }),
  ).toThrowError(
    expect.objectContaining({ code: 'entity.responsibleRole.foreign' }),
  );
  expect(model).toEqual(before);
  updateEntityMutator(model, 'contract.procurement', {
    roleRefs: ['role.buyer', 'role.agent'],
  });
  expect(model.entities.find(({ id }) => id === 'rfp.inquiry')).toEqual(
    before.entities.find(({ id }) => id === 'rfp.inquiry'),
  );
  expect(strictValidateDomainModel(model).issues).toEqual([]);
});

it('rechecks an existing confirmation when a callback role changes kind', () => {
  const model = createProcurementModel();
  createEntityMutator(model, {
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: 'role.bank',
    name: 'Bank',
    label: '银行',
    contextRef: 'context.procurement',
  });
  updateEntityMutator(model, 'confirmation.payment', {
    callbackRoleRefs: ['role.bank'],
  });
  const before = structuredClone(model);
  expect(() =>
    updateEntityMutator(model, 'role.bank', { kind: 'domain' }),
  ).toThrowError(expect.objectContaining({ code: 'entity.shape' }));
  expect(model).toEqual(before);
});

it('rechecks an existing reference when its proof becomes a confirmation', () => {
  const model = createProcurementModel();
  updateEntityMutator(model, 'evidence.bank-slip', {
    responsibleRoleRef: 'role.seller',
  });
  const session = createModelSession({ document: model });
  expect(() =>
    session.dispatch({
      operator: 'split_evidence_to_pair',
      input: {
        evidenceRef: 'evidence.bank-slip',
        request: { mode: 'reuse', ref: 'request.payment' },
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
  const refs = ['request.payment', 'confirmation.payment'];
  for (const ref of refs)
    updateEntityMutator(model, ref, { responsibleRoleRef: undefined });
  const before = structuredClone(model);
  expect(() =>
    bindPartyRoleMutator(model, {
      contextRef: 'context.procurement',
      partyRole: { mode: 'reuse', ref: 'role.seller' },
      responsibleEvidenceRefs: refs,
    }),
  ).toThrowError(
    expect.objectContaining({
      code: 'relationship.fulfillment.sameResponsibleRole',
    }),
  );
  expect(model).toEqual(before);
});
