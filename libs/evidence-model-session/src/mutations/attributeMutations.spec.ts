import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import type { DomainModelDocument } from '@evidence/schema';

import {
  addAttributeMutator,
  removeAttributeMutator,
  updateAttributeMutator,
} from './attributeMutations.js';
import { bindDerivedRuleMutator } from './derivationMutations.js';
import { ModelMutationError } from './errors.js';

const baseDocument = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'attribute-commands',
    name: '属性命令夹具（Attribute Commands Fixture）',
    ruleLanguage: 'CEL',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  },
  entities: [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '商品采购',
      rootRefs: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
    },
    {
      type: 'entity',
      id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      key: 'evidence.contract',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      ],
      attributes: [
        {
          name: 'signed_at',
          timeRole: 'occurrence',
          label: '签署时间（Signed At）',
          meaning: '双方签署时登记。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
        {
          name: 'total_amount',
          label: '合同总额（Total Amount）',
          meaning: '按数量与单价派生。',
          valueType: 'money',
          required: false,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '采购方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
    {
      type: 'entity',
      id: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      key: 'role.supplier',
      category: 'role',
      kind: 'party',
      name: 'Supplier',
      label: '供应方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
  ],
  stories: [],
  readStories: [],
  journeys: [],
  relationships: [],
  rules: [],
});

const attributeNames = (document: DomainModelDocument): string[] =>
  document.entities
    .find((entity) => entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!
    .attributes!.map((attribute) => attribute.name);

describe('addAttributeMutator', () => {
  it('appends an attribute and undoes it', () => {
    const command = (draft: Parameters<MutationRecipe>[0]) =>
      addAttributeMutator(draft, '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', {
        name: 'delivery_days',
        label: '交付天数（Delivery Days）',
        meaning: '合同约定交付期限。',
        valueType: 'duration',
        required: false,
        keyData: true,
      });
    const outcome = runMutation(baseDocument(), command);

    expect(attributeNames(outcome.document)).toContain('delivery_days');
    expect(attributeNames(outcome.undo())).toEqual([
      'signed_at',
      'total_amount',
    ]);
  });

  it('inserts at the requested position', () => {
    const outcome = runMutation(
      baseDocument(),
      (draft: Parameters<MutationRecipe>[0]) =>
        addAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          {
            name: 'currency',
            label: '币种（Currency）',
            meaning: '合同约定结算币种。',
            valueType: 'string',
            required: false,
          },
          1,
        ),
    );

    expect(attributeNames(outcome.document)).toEqual([
      'signed_at',
      'currency',
      'total_amount',
    ]);
  });

  it('rejects a duplicate name and an empty meaning', () => {
    expect(() =>
      runMutation(baseDocument(), (draft: Parameters<MutationRecipe>[0]) =>
        addAttributeMutator(draft, '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', {
          name: 'signed_at',
          label: '签署时间（Signed At）',
          meaning: '重复定义。',
          valueType: 'timestamp',
          required: true,
        }),
      ),
    ).toThrowError(ModelMutationError);

    expect(() =>
      runMutation(baseDocument(), (draft: Parameters<MutationRecipe>[0]) =>
        addAttributeMutator(draft, '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', {
          name: 'empty_meaning',
          label: '空含义（Empty Meaning）',
          meaning: '   ',
          valueType: 'string',
          required: false,
        }),
      ),
    ).toThrowError(/must state who provides the value/);
  });
});

describe('removeAttributeMutator', () => {
  it('drops a plain attribute', () => {
    const outcome = runMutation(
      baseDocument(),
      (draft: Parameters<MutationRecipe>[0]) =>
        removeAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          'total_amount',
        ),
    );

    expect(attributeNames(outcome.document)).toEqual(['signed_at']);
  });

  it('refuses to remove a derived attribute without cascade', () => {
    const bound = runMutation(
      baseDocument(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindDerivedRuleMutator(draft, {
          entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          attribute: 'total_amount',
          rule: {
            id: 'rule.contract-total',
            label: '合同总额派生',
            description: '按合同参数派生。',
            bindings: {
              contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
            },
            expression: '{"minorUnits": 100, "currency": "CNY"}',
            resultType: 'money',
          },
        }),
    );

    expect(() =>
      runMutation(bound.document, (draft: Parameters<MutationRecipe>[0]) =>
        removeAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          'total_amount',
        ),
      ),
    ).toThrowError(/is written by rule/);

    const removed = runMutation(
      bound.document,
      (draft: Parameters<MutationRecipe>[0]) =>
        removeAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          'total_amount',
          {
            cascade: true,
          },
        ),
    );

    expect(attributeNames(removed.document)).toEqual(['signed_at']);
    expect(removed.document.rules).toHaveLength(0);
    expect(attributeNames(removed.undo())).toEqual([
      'signed_at',
      'total_amount',
    ]);
  });
});

describe('updateAttributeMutator', () => {
  it('patches one field and restores it on undo', () => {
    const outcome = runMutation(
      baseDocument(),
      (draft: Parameters<MutationRecipe>[0]) =>
        updateAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          'total_amount',
          {
            keyData: false,
            label: '协议总额（Agreed Total）',
          },
        ),
    );
    const updated = outcome.document.entities.find(
      (entity) => entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;

    expect(updated.attributes?.[1]).toMatchObject({
      name: 'total_amount',
      keyData: false,
      label: '协议总额（Agreed Total）',
    });

    const restored = outcome.undo();
    const original = restored.entities.find(
      (entity) => entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;

    expect(original.attributes?.[1]).toMatchObject({
      keyData: true,
      label: '合同总额（Total Amount）',
    });
  });

  it('rejects a rename while a derivation rule writes the attribute', () => {
    const bound = runMutation(
      baseDocument(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindDerivedRuleMutator(draft, {
          entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          attribute: 'total_amount',
          rule: {
            id: 'rule.contract-total',
            label: '合同总额派生',
            description: '按合同参数派生。',
            bindings: {
              contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
            },
            expression: '{"minorUnits": 100, "currency": "CNY"}',
            resultType: 'money',
          },
        }),
    );

    expect(() =>
      runMutation(bound.document, (draft: Parameters<MutationRecipe>[0]) =>
        updateAttributeMutator(
          draft,
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          'total_amount',
          {
            name: 'agreed_total',
          },
        ),
      ),
    ).toThrowError(/cannot be renamed/);
  });
});
