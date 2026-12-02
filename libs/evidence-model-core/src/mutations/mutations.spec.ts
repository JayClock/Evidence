import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { describe, expect, it } from 'vitest';
import { createProcurementModel } from '../testing/modelFixture.js';
import {
  addAttributeMutator,
  removeAttributeMutator,
} from './attributeMutations.js';
import { deleteEntityMutator, updateEntityMutator } from './entityMutations.js';
import { introduceFulfillmentPairMutator } from './operators.js';

enablePatches();

describe('draft mutations', () => {
  it('restores cascaded relationships, rules, derivation owners and array order with generated inverse patches', () => {
    const document = createProcurementModel();
    const snapshot = structuredClone(document);
    const [next, patches, inverse] = produceWithPatches(document, (draft) => {
      deleteEntityMutator(draft, '186b3e07-8be8-5cea-ad93-f899c416d066', {
        cascade: true,
      });
    });
    expect(patches.length).toBeGreaterThan(0);
    expect(
      next.entities.some(
        (entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
      ),
    ).toBe(false);
    expect(applyPatches(next, inverse)).toStrictEqual(snapshot);
    expect(document).toStrictEqual(snapshot);
  });

  it('preserves responsibility and immutable identity guards', () => {
    const document = createProcurementModel();
    expect(() =>
      produceWithPatches(document, (draft) => {
        deleteEntityMutator(draft, '49cf3b57-b5d5-5982-a5a6-dda759fc3da4', {
          cascade: true,
        });
      }),
    ).toThrow(/referenced/);
    expect(() =>
      produceWithPatches(document, (draft) => {
        updateEntityMutator(draft, '186b3e07-8be8-5cea-ad93-f899c416d066', {
          id: '79a88328-8cad-5e1a-a802-cf143b046813',
        });
      }),
    ).toThrow(/immutable/);
  });

  it('removes optional keys and round-trips an attribute added to an absent list', () => {
    const document = createProcurementModel();
    const [next, , inverse] = produceWithPatches(document, (draft) => {
      updateEntityMutator(draft, '186b3e07-8be8-5cea-ad93-f899c416d066', {
        notes: undefined,
      });
      addAttributeMutator(draft, 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337', {
        name: 'memo',
        label: '备注',
        meaning: '供应方填写',
        valueType: 'string',
      });
    });
    expect(
      next.entities.find(
        (entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
      ),
    ).not.toHaveProperty('notes');
    expect(applyPatches(next, inverse)).toStrictEqual(document);
  });

  it('refuses a derived attribute removal unless its owning rule cascades', () => {
    const document = createProcurementModel();
    expect(() =>
      produceWithPatches(document, (draft) => {
        removeAttributeMutator(
          draft,
          'bec92c11-2455-5e8f-a8c0-07e6e3759259',
          'total_minor_units',
        );
      }),
    ).toThrow(/written by rule/);
    const [next, , inverse] = produceWithPatches(document, (draft) => {
      removeAttributeMutator(
        draft,
        'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        'total_minor_units',
        { cascade: true },
      );
    });
    expect(next.rules.some((rule) => rule.id === 'rule.contract-total')).toBe(
      false,
    );
    expect(applyPatches(next, inverse)).toStrictEqual(document);
  });

  it('composes a fulfillment operator directly on the draft in one transaction', () => {
    const document = createProcurementModel();
    const [next, , inverse] = produceWithPatches(document, (draft) => {
      const result = introduceFulfillmentPairMutator(draft, {
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        request: {
          key: 'request.refund',
          name: 'Refund Request',
          label: '退款请求',
          responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        },
        confirmation: {
          key: 'confirmation.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
          responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        },
      });
      expect(result.createdIds).toEqual([
        draft.entities.find(({ key }) => key === 'request.refund')!.id,
        draft.entities.find(({ key }) => key === 'confirmation.refund')!.id,
      ]);
    });
    expect(
      next.rules.some((rule) => rule.id === 'rule.request.refund-completed'),
    ).toBe(true);
    expect(applyPatches(next, inverse)).toStrictEqual(document);
  });
});
