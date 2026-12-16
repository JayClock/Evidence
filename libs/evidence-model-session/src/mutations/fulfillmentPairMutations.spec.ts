import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import type { DomainModelDocument } from '@evidence/schema';

import {
  bindBreachRuleMutator,
  pairFulfillmentMutator,
  completionRuleOf,
} from './fulfillmentPairMutations.js';

const document = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'fulfillment-pair',
    name: '履约配对夹具（Fulfillment Pair Fixture）',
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
      id: 'f6e671fd-cfba-57c1-a24f-ab9d0a98c154',
      key: 'context.logistics',
      category: 'context',
      kind: 'contract',
      name: 'Logistics',
      label: '物流服务',
      rootRefs: [],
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
    },
    {
      type: 'entity',
      id: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      key: 'evidence.request',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Delivery Request',
      label: '交付请求',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      attributes: [
        {
          name: 'started_at',
          timeRole: 'start',
          label: '开始时间（Started At）',
          meaning: '请求方登记。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
        {
          name: 'expired_at',
          timeRole: 'deadline',
          label: '截止时间（Expired At）',
          meaning: '合同约定。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      key: 'evidence.confirmation',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Delivery Confirmation',
      label: '交付确认',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [
        {
          name: 'confirmed_at',
          timeRole: 'occurrence',
          label: '确认时间（Confirmed At）',
          meaning: '签署确认时登记。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '4fc2e9a3-c6fa-5a31-a6a7-5d968d41205b',
      key: 'evidence.foreign-confirmation',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Foreign Confirmation',
      label: '外部确认',
      contextRef: 'f6e671fd-cfba-57c1-a24f-ab9d0a98c154',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [
        {
          name: 'confirmed_at',
          timeRole: 'occurrence',
          label: '确认时间（Confirmed At）',
          meaning: '签署确认时登记。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '45a622c1-3197-5480-a625-065b11b5859a',
      key: 'evidence.proof',
      category: 'evidence',
      kind: 'other_evidence',
      name: 'Shipping Document',
      label: '物流单据',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      attributes: [
        {
          name: 'created_at',
          timeRole: 'occurrence',
          label: '形成时间（Created At）',
          meaning: '承运方开具。',
          valueType: 'timestamp',
          required: true,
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

describe('pairFulfillmentMutator', () => {
  it('creates the reference and the completion rule in one step', () => {
    const outcome = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        }),
    );

    expect(outcome.document.rules).toHaveLength(1);
    expect(outcome.document.relationships).toHaveLength(1);
    expect(outcome.result.rule).toMatchObject({
      kind: 'completion',
      expression:
        'confirmations.exists(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at)',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      resultType: 'bool',
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        confirmations: {
          ref: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
          cardinality: 'many',
        },
      },
    });
    expect(
      completionRuleOf(outcome.document, '9f790b4d-f91f-59f1-afa0-5408679f49dd')
        ?.id,
    ).toBe('rule.evidence.request-completed');

    const restored = outcome.undo();

    expect(restored.rules).toHaveLength(0);
    expect(restored.relationships).toHaveLength(0);
  });

  it('rejects a renamed deadline before linking the pair or creating its default rule', () => {
    const model = document();
    const request = model.entities.find(
      ({ id }) => id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    request.attributes!.find(({ timeRole }) => timeRole === 'deadline')!.name =
      'due_by';
    expect(() =>
      pairFulfillmentMutator(model, {
        requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      }),
    ).toThrow('expired_at');
    expect(model.relationships).toEqual([]);
    expect(model.rules).toEqual([]);
  });

  it('reuses an existing reference instead of duplicating it', () => {
    const withReference: DomainModelDocument = {
      ...document(),
      relationships: [
        {
          type: 'relationship',
          id: 'relation.confirmation-references-request',
          kind: 'references',
          sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
          targetRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          label: '交付确认回应交付请求',
        },
      ],
    };
    const outcome = runMutation(
      withReference,
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        }),
    );

    expect(outcome.document.relationships).toHaveLength(1);
    expect(outcome.result.reference).toBeNull();
  });

  it('refuses a supporting proof as the result side', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '45a622c1-3197-5480-a625-065b11b5859a',
        }),
      ),
    ).toThrowError(/not a fulfillment confirmation/);
  });

  it('refuses a confirmation from another contract', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '4fc2e9a3-c6fa-5a31-a6a7-5d968d41205b',
        }),
      ),
    ).toThrowError(/same Contract Context/);
  });

  it('refuses to decide the same request twice', () => {
    const paired = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        }),
    );

    expect(() =>
      runMutation(paired.document, (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        }),
      ),
    ).toThrowError(/already decided by rule/);
  });
});

describe('bindBreachRuleMutator', () => {
  const breachRule = {
    trigger: {
      event: 'on_deadline' as const,
      subjectRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    },
    id: 'rule.request-breach',
    label: '超期未交付（Late Delivery）',
    description: '请求失效前没有任何交付确认形成。',
    bindings: {
      request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
      now: { type: 'timestamp' as const },
    },
    expression: 'now > request.expired_at',
    resultType: 'bool' as const,
  };

  it('adds the breach condition with the request context', () => {
    const outcome = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          rule: breachRule,
        }),
    );

    const rule = outcome.document.rules.find(({ id }) => id === breachRule.id);

    expect(rule).toMatchObject({
      id: 'rule.request-breach',
      kind: 'breach',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    });
    expect(rule?.target).toBeUndefined();
  });

  it('requires the trigger to identify its request', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          rule: {
            ...breachRule,
            id: 'rule.unbound',
            trigger: { ...breachRule.trigger, subjectRef: 'wrong' },
          },
        }),
      ),
    ).toThrowError(/must identify the request/);
  });

  it('allows another trigger and another condition, but rejects an identical decision atomically', () => {
    const bound = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          rule: breachRule,
        }),
    );

    const requestRef = breachRule.trigger.subjectRef;
    const withRefusal = runMutation(bound.document, (draft) => {
      pairFulfillmentMutator(draft, {
        requestRef,
        confirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      });
      bindBreachRuleMutator(draft, {
        requestRef,
        rule: {
          ...breachRule,
          id: 'rule.explicit-refusal',
          bindings: {},
          expression: 'true',
          trigger: {
            event: 'on_emit',
            subjectRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
            requestRef,
          },
        },
      });
      bindBreachRuleMutator(draft, {
        requestRef,
        rule: {
          ...breachRule,
          id: 'rule.late-after-grace',
          expression: 'now > request.expired_at + duration("1h")',
        },
      });
    }).document;
    const snapshot = structuredClone(withRefusal);
    expect(() =>
      runMutation(withRefusal, (draft) =>
        bindBreachRuleMutator(draft, {
          requestRef,
          rule: { ...breachRule, id: 'rule.request-breach-2' },
        }),
      ),
    ).toThrowError(/duplicates breach rule 'rule.request-breach'/);
    expect(withRefusal).toEqual(snapshot);
  });
});
