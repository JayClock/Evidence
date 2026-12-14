import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { describe, expect, it } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import {
  addAttributeMutator,
  removeAttributeMutator,
} from './attributeMutations.js';
import {
  deleteEntitiesMutator,
  updateEntityMutator,
} from './entityMutations.js';

enablePatches();

describe('draft mutations', () => {
  it('restores cascaded relationships, rules, derivation owners and array order with generated inverse patches', () => {
    const document = createProcurementModel();
    const snapshot = structuredClone(document);
    const [next, patches, inverse] = produceWithPatches(document, (draft) => {
      deleteEntitiesMutator(
        draft,
        [
          '186b3e07-8be8-5cea-ad93-f899c416d066',
          '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        ],
        {
          cascade: true,
        },
      );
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
        deleteEntitiesMutator(draft, ['49cf3b57-b5d5-5982-a5a6-dda759fc3da4'], {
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
        required: false,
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
});
