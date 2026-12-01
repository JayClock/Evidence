import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import {
  strictValidateDomainModel,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';

import {
  createRelationshipMutator,
  deleteRelationshipMutator,
} from './relationshipMutations.js';
import { ModelMutationError } from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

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
  sourceRef: 'party.seller-sales',
  targetRef: 'role.seller',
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
    expect(outcome.document.relationships).toHaveLength(7);
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set([
        'relation.seller-plays-seller',
        'party.seller-sales',
        'role.seller',
      ]),
    );
  });

  const withExternalContract = () => {
    const document = base();
    document.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'context.external',
      name: 'External',
      label: '外部业务',
    });
    for (const [kind, name, label] of [
      ['context', 'Payment Service', '支付服务'],
      ['evidence', 'Payment Receipt', '付款回执'],
      ['domain', 'Price Assessment', '价格评估'],
      ['third_party', 'Auditor', '审计员'],
    ] as const) {
      document.entities.push({
        type: 'entity',
        category: 'role',
        kind,
        id: `role.${kind.replace('_', '-')}`,
        name,
        label,
        contextRef: 'context.external',
      });
    }
    return document;
  };

  it.each([
    ['party.seller-sales', 'role.seller'],
    ['thing.catalogue-checker', 'role.domain'],
    ['context.procurement', 'role.context'],
    ['contract.procurement', 'role.evidence'],
    ['role.context', 'role.evidence'],
  ])('creates a valid play from %s to %s', (sourceRef, targetRef) => {
    const document = withExternalContract();
    createRelationshipMutator(document, relation({ sourceRef, targetRef }));
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it.each([
    ['party.seller-sales', 'role.third-party'],
    ['thing.product', 'role.domain'],
    ['thing.catalogue-checker', 'role.buyer'],
    ['party.seller-sales', 'role.catalogue-item'],
    ['context.external', 'role.context'],
    ['context.catalogue', 'role.context'],
    ['request.payment', 'role.evidence'],
  ])('refuses %s playing %s before insertion', (sourceRef, targetRef) => {
    const document = withExternalContract();
    expectCode(
      () =>
        createRelationshipMutator(document, relation({ sourceRef, targetRef })),
      'relationship.endpoint',
    );
    expect(document.relationships).toHaveLength(6);
  });

  it('rejects a same-context moment as an Evidence Role player', () => {
    const document = withExternalContract();
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: 'evidence.external',
      name: 'External',
      label: '外部业务',
      contextRef: 'context.external',
    });
    expectCode(
      () =>
        createRelationshipMutator(
          document,
          relation({
            sourceRef: 'evidence.external',
            targetRef: 'role.evidence',
          }),
        ),
      'relationship.endpoint',
    );
  });

  it.each(['role.context', 'role.domain', 'role.third-party'])(
    'guards scope and cardinality before inserting a reference to %s',
    (targetRef) => {
      const document = withExternalContract();
      const sourceRef = 'evidence.external';
      document.entities.push({
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: sourceRef,
        name: 'Proof',
        label: '证明',
        contextRef: 'context.external',
      });
      const local = relation({ kind: 'references', sourceRef, targetRef });
      expectCode(
        () =>
          createRelationshipMutator(document, {
            ...local,
            sourceRef: 'request.payment',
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
      { sourceRef: 'party.buyer-agent', targetRef: 'role.buyer' },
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
      expect(document.relationships).toHaveLength(6);
    },
  );

  it('requires an eligible reference source and opposite known fulfillment roles', () => {
    const document = base();
    const reference = (sourceRef: string, targetRef: string) =>
      relation({ kind: 'references', sourceRef, targetRef });
    for (const sourceRef of [
      'party.buyer-agent',
      'role.buyer',
      'context.procurement',
    ]) {
      expectCode(
        () =>
          createRelationshipMutator(
            document,
            reference(sourceRef, 'request.payment'),
          ),
        'relationship.endpoint',
      );
    }
    const request = document.entities.find((e) => e.id === 'request.payment')!;
    if (request.category !== 'evidence') throw new Error('Missing request');
    request.responsibleRoleRef = 'role.buyer';
    expectCode(
      () =>
        createRelationshipMutator(
          document,
          reference('confirmation.payment', request.id),
        ),
      'relationship.fulfillment.sameResponsibleRole',
    );
    delete request.responsibleRoleRef;
    createRelationshipMutator(
      document,
      reference('confirmation.payment', request.id),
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
            relation({ targetRef: 'party.seller-sales' }),
          ),
        ),
      'relationship.self',
    );
    document.entities.push({
      type: 'entity',
      id: 'contract.other',
      category: 'evidence',
      kind: 'contract',
      name: 'Supplemental Agreement',
      label: '补充协议',
      contextRef: 'context.procurement',
      roleRefs: ['role.buyer', 'role.seller'],
    });

    expectCode(
      () =>
        runMutation(document, (draft: Parameters<MutationRecipe>[0]) =>
          createRelationshipMutator(draft, {
            type: 'relationship',
            id: 'relation.contract-pair',
            kind: 'references',
            sourceRef: 'contract.procurement',
            targetRef: 'contract.other',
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

    expect(outcome.document.relationships).toHaveLength(5);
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
