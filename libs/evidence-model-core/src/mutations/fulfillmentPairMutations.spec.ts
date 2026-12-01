import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

import {
  bindBreachRuleMutator,
  pairFulfillmentMutator,
  breachRuleOf,
  completionRuleOf,
} from './fulfillmentPairMutations.js';

const document = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '8.0',
    id: 'fulfillment-pair',
    name: '履约配对夹具（Fulfillment Pair Fixture）',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['context.procurement'],
  },
  entities: [
    {
      type: 'entity',
      id: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '商品采购',
      rootRefs: ['evidence.contract'],
    },
    {
      type: 'entity',
      id: 'context.logistics',
      category: 'context',
      kind: 'contract',
      name: 'Logistics',
      label: '物流服务',
      rootRefs: [],
    },
    {
      type: 'entity',
      id: 'evidence.contract',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购协议',
      contextRef: 'context.procurement',
      roleRefs: ['role.buyer', 'role.supplier'],
    },
    {
      type: 'entity',
      id: 'evidence.request',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Delivery Request',
      label: '交付请求',
      contextRef: 'context.procurement',
      responsibleRoleRef: 'role.supplier',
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
      id: 'evidence.confirmation',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Delivery Confirmation',
      label: '交付确认',
      contextRef: 'context.procurement',
      responsibleRoleRef: 'role.buyer',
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
      id: 'evidence.foreign-confirmation',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Foreign Confirmation',
      label: '外部确认',
      contextRef: 'context.logistics',
      responsibleRoleRef: 'role.buyer',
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
      id: 'evidence.proof',
      category: 'evidence',
      kind: 'other_evidence',
      name: 'Shipping Document',
      label: '物流单据',
      contextRef: 'context.procurement',
      responsibleRoleRef: 'role.supplier',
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
      id: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '采购方',
      contextRef: 'context.procurement',
    },
    {
      type: 'entity',
      id: 'role.supplier',
      category: 'role',
      kind: 'party',
      name: 'Supplier',
      label: '供应方',
      contextRef: 'context.procurement',
    },
  ],
  stories: [],
  relationships: [],
  rules: [],
});

describe('pairFulfillmentMutator', () => {
  it('creates the reference and the completion rule in one step', () => {
    const outcome = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.confirmation',
        }),
    );

    expect(outcome.document.rules).toHaveLength(1);
    expect(outcome.document.relationships).toHaveLength(1);
    expect(outcome.result.rule).toMatchObject({
      kind: 'completion',
      expression:
        'confirmations.exists(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at)',
      contextRef: 'context.procurement',
      resultType: 'bool',
      bindings: {
        request: { ref: 'evidence.request' },
        confirmations: { ref: 'evidence.confirmation', cardinality: 'many' },
      },
    });
    expect(completionRuleOf(outcome.document, 'evidence.request')?.id).toBe(
      'rule.evidence.request-completed',
    );

    const restored = outcome.undo();

    expect(restored.rules).toHaveLength(0);
    expect(restored.relationships).toHaveLength(0);
  });

  it('rejects a renamed deadline before linking the pair or creating its default rule', () => {
    const model = document();
    const request = model.entities.find(({ id }) => id === 'evidence.request')!;
    request.attributes!.find(({ timeRole }) => timeRole === 'deadline')!.name =
      'due_by';
    expect(() =>
      pairFulfillmentMutator(model, {
        requestRef: 'evidence.request',
        confirmationRef: 'evidence.confirmation',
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
          sourceRef: 'evidence.confirmation',
          targetRef: 'evidence.request',
          label: '交付确认回应交付请求',
        },
      ],
    };
    const outcome = runMutation(
      withReference,
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.confirmation',
        }),
    );

    expect(outcome.document.relationships).toHaveLength(1);
    expect(outcome.result.reference).toBeNull();
  });

  it('refuses a supporting proof as the result side', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.proof',
        }),
      ),
    ).toThrowError(/not a fulfillment confirmation/);
  });

  it('refuses a confirmation from another contract', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.foreign-confirmation',
        }),
      ),
    ).toThrowError(/same Contract Context/);
  });

  it('refuses to decide the same request twice', () => {
    const paired = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.confirmation',
        }),
    );

    expect(() =>
      runMutation(paired.document, (draft: Parameters<MutationRecipe>[0]) =>
        pairFulfillmentMutator(draft, {
          requestRef: 'evidence.request',
          confirmationRef: 'evidence.confirmation',
        }),
      ),
    ).toThrowError(/already decided by rule/);
  });
});

describe('bindBreachRuleMutator', () => {
  const breachRule = {
    id: 'rule.request-breach',
    label: '超期未交付（Late Delivery）',
    description: '请求失效前没有任何交付确认形成。',
    bindings: { request: { ref: 'evidence.request' } },
    expression:
      '!confirmations.exists(c, c.confirmed_at <= request.expired_at)',
    resultType: 'bool' as const,
  };

  it('adds the breach condition with the request context', () => {
    const outcome = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: 'evidence.request',
          rule: breachRule,
        }),
    );

    const rule = breachRuleOf(outcome.document, 'evidence.request');

    expect(rule).toMatchObject({
      id: 'rule.request-breach',
      kind: 'breach',
      contextRef: 'context.procurement',
    });
    expect(rule?.target).toBeUndefined();
  });

  it('requires the rule to bind its request', () => {
    expect(() =>
      runMutation(document(), (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: 'evidence.request',
          rule: { ...breachRule, id: 'rule.unbound', bindings: {} },
        }),
      ),
    ).toThrowError(/must bind the request/);
  });

  it('refuses a second breach rule for the same request', () => {
    const bound = runMutation(
      document(),
      (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: 'evidence.request',
          rule: breachRule,
        }),
    );

    expect(() =>
      runMutation(bound.document, (draft: Parameters<MutationRecipe>[0]) =>
        bindBreachRuleMutator(draft, {
          requestRef: 'evidence.request',
          rule: { ...breachRule, id: 'rule.request-breach-2' },
        }),
      ),
    ).toThrowError(/already declares breach rule/);
  });
});
