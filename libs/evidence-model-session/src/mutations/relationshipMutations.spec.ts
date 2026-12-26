import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import { strictValidateDomainModel } from '@evidence/model-core';
import {
  CapabilityOperationSchema,
  isContractEntity,
  type RelationshipAST,
} from '@evidence/schema';

import {
  createRelationshipMutator,
  deleteRelationshipMutator,
  setRelationshipFlowMutator,
} from './relationshipMutations.js';
import { ModelMutationError } from '../index.js';
import { createProcurementModel } from '@evidence/model-core/testing';

const base = () => createProcurementModel();

const expectCode = (work: () => unknown, code: string): void => {
  try {
    work();
  } catch (error) {
    expect(error).toBeInstanceOf(ModelMutationError);
    expect((error as ModelMutationError).code).toBe(code);
    return;
  }

  throw new Error(`expected mutation to fail with ${code}`);
};

const relation = (
  overrides: Partial<RelationshipAST> = {},
): RelationshipAST => ({
  type: 'relationship',
  id: 'relation.seller-plays-seller',
  kind: 'plays_role',
  sourceRef: '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
  targetRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  label: '卖方销售扮演卖方',
  ...overrides,
});

describe('createRelationshipMutator', () => {
  it('appends a relationship and exposes both endpoints', () => {
    const document = base();
    const snapshot = structuredClone(document);
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createRelationshipMutator(draft, relation()),
    );

    expect(document).toEqual(snapshot);
    expect(outcome.document.relationships).toHaveLength(6);
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set([
        'relation.seller-plays-seller',
        '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ]),
    );
  });

  const withExternalContract = () => {
    const document = base();
    const contextRef = '24beecf4-e24d-5406-ad02-f2ba6cfb70b4';
    const root = 'c27dd4a1-0b6d-4ed7-9eae-3085486cbd45';
    const roles = [
      '1cff8d95-70e5-4dd7-8c36-8a606a4ffd94',
      '8087b8e3-5cbd-4d16-9d0c-ecb9a6ba4946',
    ];
    const previous = document.entities.find(isContractEntity)!;
    document.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: contextRef,
      key: 'context.external',
      name: 'External',
      label: '外部业务',
      rootRefs: [root],
    });
    document.entities.push({
      ...previous,
      id: root,
      key: 'contract.external',
      contextRef,
      roleRefs: roles,
      attributes: previous.attributes?.filter(({ timeRole }) => timeRole),
    });
    for (const [index, id] of roles.entries())
      document.entities.push({
        type: 'entity',
        category: 'role',
        kind: 'party',
        id,
        contextRef,
        key: `role.external-${index}`,
        name: 'External Party',
        label: '外部当事人',
      });
    for (const [kind, id, name, label] of [
      [
        'context',
        '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
        'Payment Service',
        '支付服务',
      ],
      [
        'evidence',
        '6ef9a49d-4165-5160-a93a-ed633ab6861b',
        'Payment Receipt',
        '付款回执',
      ],
      [
        'domain',
        'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
        'Price Assessment',
        '价格评估',
      ],
      [
        'third_party',
        '52190296-b9b6-5036-a1cb-35c869bc98ef',
        'Auditor',
        '审计员',
      ],
    ] as const) {
      document.entities.push({
        type: 'entity',
        category: 'role',
        kind,
        ...((kind === 'domain' || kind === 'third_party') && {
          capabilities: [
            CapabilityOperationSchema.parse({
              name: 'assess',
              label,
              description: name,
              inputs: [],
              outputs: [
                { name: 'result', label, meaning: name, valueType: 'string' },
              ],
            }),
          ],
        }),
        id,
        key: `role.${kind.replace('_', '-')}`,
        name,
        label,
        contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
      });
    }
    return document;
  };

  it.each([
    [
      '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    ],
    [
      'e0d0675e-06b3-5915-af89-0107287723fe',
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    ],
    [
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      '6ef9a49d-4165-5160-a93a-ed633ab6861b',
    ],
    [
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
      '6ef9a49d-4165-5160-a93a-ed633ab6861b',
    ],
  ])('creates a valid play from %s to %s', (sourceRef, targetRef) => {
    const document = withExternalContract();
    createRelationshipMutator(document, relation({ sourceRef, targetRef }));
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it.each([
    [
      '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
    ],
    [
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
    ],
    [
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    ],
    [
      '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
    ],
    [
      '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    ],
    [
      '2da449be-a588-5bae-a003-e992e75c00de',
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    ],
    [
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '6ef9a49d-4165-5160-a93a-ed633ab6861b',
    ],
  ])('refuses %s playing %s before insertion', (sourceRef, targetRef) => {
    const document = withExternalContract();
    expectCode(
      () =>
        createRelationshipMutator(document, relation({ sourceRef, targetRef })),
      'relationship.endpoint',
    );
    expect(document.relationships).toHaveLength(5);
  });

  it('rejects a same-context moment as an Evidence Role player', () => {
    const document = withExternalContract();
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: 'db628d19-e533-5309-aae4-030c8e6d2864',
      key: 'evidence.external',
      name: 'External',
      label: '外部业务',
      contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
    });
    expectCode(
      () =>
        createRelationshipMutator(
          document,
          relation({
            sourceRef: 'db628d19-e533-5309-aae4-030c8e6d2864',
            targetRef: '6ef9a49d-4165-5160-a93a-ed633ab6861b',
          }),
        ),
      'relationship.endpoint',
    );
  });

  it.each([
    '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
    '52190296-b9b6-5036-a1cb-35c869bc98ef',
  ])(
    'guards scope and cardinality before inserting a reference to %s',
    (targetRef) => {
      const document = withExternalContract();
      const sourceRef = 'db628d19-e533-5309-aae4-030c8e6d2864';
      document.entities.push({
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: sourceRef,
        key: 'evidence.external',
        name: 'Proof',
        label: '证明',
        responsibleRoleRef: '1cff8d95-70e5-4dd7-8c36-8a606a4ffd94',
        attributes: [
          {
            name: 'created_at',
            label: '开立时间',
            meaning: '证明签发的时间',
            timeRole: 'occurrence',
            valueType: 'timestamp',
            required: true,
            keyData: true,
          },
        ],
        contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
      });
      const local = relation({ kind: 'references', sourceRef, targetRef });
      expectCode(
        () =>
          createRelationshipMutator(document, {
            ...local,
            sourceRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
          }),
        'relationship.references.crossContext',
      );
      expectCode(
        () =>
          createRelationshipMutator(document, {
            ...local,
            targetCardinality: { min: 1, max: 1 },
          }),
        'relationship.cardinality',
      );
      createRelationshipMutator(document, local);
      expect(strictValidateDomainModel(document).issues).toEqual([]);
    },
  );

  it.each([
    [{ sourceCardinality: { min: 1, max: 1 } }, 'relationship.cardinality'],
    [
      { targetCardinality: { min: 0, max: 'many' } },
      'relationship.cardinality',
    ],
    [{ flowKind: 'breach_compensation' }, 'relationship.flowKind'],
    [{ flowKind: 'escalation' }, 'relationship.flowKind'],
    [
      {
        sourceRef: 'b6bc06b8-5048-5f7f-ab34-71835b442704',
        targetRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      },
      'relationship.playsRole.duplicate',
    ],
  ] as const)(
    'rejects invalid plays_role metadata or duplicates (%j)',
    (fields, code) => {
      const document = base();
      expectCode(
        () => createRelationshipMutator(document, relation(fields)),
        code,
      );
      expect(document.relationships).toHaveLength(5);
    },
  );

  it('requires an eligible reference source and opposite known fulfillment roles', () => {
    const document = base();
    const reference = (sourceRef: string, targetRef: string) =>
      relation({ kind: 'references', sourceRef, targetRef });
    for (const sourceRef of [
      'b6bc06b8-5048-5f7f-ab34-71835b442704',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'e0d0675e-06b3-5915-af89-0107287723fe',
    ]) {
      expectCode(
        () =>
          createRelationshipMutator(
            document,
            reference(sourceRef, '186b3e07-8be8-5cea-ad93-f899c416d066'),
          ),
        'relationship.endpoint',
      );
    }
    const request = document.entities.find(
      (e) => e.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    )!;
    if (request.category !== 'evidence') throw new Error('Missing request');
    request.responsibleRoleRef = '60db6e9d-fb72-5844-a565-ecfdfeabe61b';
    expectCode(
      () =>
        createRelationshipMutator(
          document,
          reference('462c8452-5d3d-53b2-a9a6-e4450c3c83f1', request.id),
        ),
      'relationship.fulfillment.sameResponsibleRole',
    );
    request.responsibleRoleRef = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4';
    createRelationshipMutator(
      document,
      reference('462c8452-5d3d-53b2-a9a6-e4450c3c83f1', request.id),
    );
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('rejects self and contract-to-contract relationships', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createRelationshipMutator(
            draft,
            relation({ targetRef: '3c0e5263-42ec-5f9e-aeb0-40fcae87db65' }),
          ),
        ),
      'relationship.self',
    );
    document.entities.push({
      type: 'entity',
      id: '19f37f52-8b5c-585f-ad6f-7c7adc6b3fcc',
      key: 'contract.other',
      category: 'evidence',
      kind: 'contract',
      name: 'Supplemental Agreement',
      label: '补充协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
    });

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createRelationshipMutator(draft, {
            type: 'relationship',
            id: 'relation.contract-pair',
            kind: 'references',
            sourceRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
            targetRef: '19f37f52-8b5c-585f-ad6f-7c7adc6b3fcc',
            label: '错误连接',
          }),
        ),
      'relationship.endpoint',
    );
  });

  it('rejects duplicate and malformed ids', () => {
    const document = base();

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createRelationshipMutator(
            draft,
            relation({ id: 'relation.contract-references-product' }),
          ),
        ),
      'id.duplicate',
    );
    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createRelationshipMutator(draft, relation({ id: 'Relation.Bad' })),
        ),
      'id.invalid',
    );
  });

  it('is undone by its inverse', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createRelationshipMutator(draft, relation()),
    );

    expect(outcome.undo()).toEqual(document);
  });
});

describe('deleteRelationshipMutator', () => {
  it('deletes an existing relationship and restores it on undo', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        deleteRelationshipMutator(
          draft,
          'relation.contract-references-product',
        ),
    );

    expect(outcome.document.relationships).toHaveLength(4);
    expect(outcome.undo()).toEqual(document);
  });

  it('rejects unknown relationships', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          deleteRelationshipMutator(draft, 'relation.ghost'),
        ),
      'relationship.notFound',
    );
  });
});

it('reverts an edited flow marker', () => {
  const id = 'relation.slip-references-request';
  const edit = runMutation(createProcurementModel(), (draft) =>
    setRelationshipFlowMutator(draft, id, 'escalation'),
  );
  expect(
    edit.document.relationships.find((item) => item.id === id)?.flowKind,
  ).toBe('escalation');
  expect(
    edit.undo().relationships.find((item) => item.id === id)?.flowKind,
  ).toBeUndefined();
});
