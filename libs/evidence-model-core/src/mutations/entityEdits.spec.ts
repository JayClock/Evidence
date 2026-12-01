import { expect, it } from 'vitest';
import { strictValidateDomainModel } from '@evidence-poc/evidence-schema';
import { createProcurementModel } from '../testing/modelFixture.js';
import { bindPartyRoleMutator } from './businessBindings.js';
import { updateEntityMutator } from './entityMutations.js';
import { splitEvidenceToPairMutator } from './evidenceGrowth.js';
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
    updateEntityMutator(model, 'thing.catalogue-checker', {
      domainRole: undefined,
    }),
  ).toThrowError(expect.objectContaining({ code: 'relationship.endpoint' }));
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

it('rechecks an existing reference when its proof becomes a confirmation', () => {
  const model = createProcurementModel();
  updateEntityMutator(model, 'evidence.bank-slip', {
    responsibleRoleRef: 'role.seller',
  });
  const session = createModelSession({ document: model });
  expect(() =>
    session.mutate((draft) =>
      splitEvidenceToPairMutator(draft, {
        evidenceRef: 'evidence.bank-slip',
        request: { mode: 'reuse', ref: 'request.payment' },
      }),
    ),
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
