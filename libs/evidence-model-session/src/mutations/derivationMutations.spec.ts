import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import {
  bindDerivedRuleMutator,
  assertMandatoryTime,
} from './derivationMutations.js';
import { ModelMutationError } from '../index.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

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

const bind =
  (attribute = 'requested_minor_units') =>
  (draft: Parameters<MutationRecipe>[0]) =>
    bindDerivedRuleMutator(draft, {
      entityRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      attribute,
      rule: {
        id: 'rule.requested-amount-derived',
        label: '请求金额派生',
        description: '按协议数量与约定单价派生请求金额。',
        bindings: { contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' } },
        expression: 'contract.quantity * 100',
        resultType: 'int',
      },
    });

describe('bindDerivedRuleMutator', () => {
  it('keeps the existing example as an assertion when a rule starts computing the amount', () => {
    const document = base();
    document.stories.push(createPaymentStory());
    const outcome = runMutation(document, bind());
    const request = outcome.document.stories[0]!.steps[1]!;
    expect(request.values).toEqual({ expired_at: '2026-01-01T01:00:00Z' });
    expect(request.expect).toEqual({ '$.requested_minor_units': 200 });
    expect(outcome.undo()).toEqual(document);
  });
  it('creates the rule and the attribute reference together', () => {
    const document = base();
    const snapshot = structuredClone(document);
    const outcome = runMutation(document, bind());
    const request = outcome.document.entities.find(
      (entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    const rule = outcome.document.rules.find(
      (candidate) => candidate.id === 'rule.requested-amount-derived',
    );

    expect(document).toEqual(snapshot);
    expect(
      request?.attributes?.find(
        (attribute) => attribute.name === 'requested_minor_units',
      )?.derivedByRuleRef,
    ).toBe('rule.requested-amount-derived');
    expect(rule).toMatchObject({
      kind: 'derivation',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      target: {
        entityRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
        attribute: 'requested_minor_units',
      },
    });
    expect(new Set(outcome.affectedIds)).toEqual(
      new Set([
        'rule.requested-amount-derived',
        '186b3e07-8be8-5cea-ad93-f899c416d066',
      ]),
    );
  });

  it('is undone in one step', () => {
    const document = base();
    const outcome = runMutation(document, bind());

    expect(outcome.undo()).toEqual(document);
  });

  it('refuses to rebind an attribute that already has a derivation', () => {
    const bound = runMutation(base(), bind()).document;

    expectCode(
      () =>
        runMutation(bound, (draft: Parameters<MutationRecipe>[0]) =>
          bindDerivedRuleMutator(draft, {
            entityRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
            attribute: 'requested_minor_units',
            rule: {
              id: 'rule.requested-amount-again',
              label: '重复派生',
              description: '重复派生同一字段。',
              bindings: {
                contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' },
              },
              expression: '1',
              resultType: 'int',
            },
          }),
        ),
      'derivation.alreadyBound',
    );
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          bindDerivedRuleMutator(draft, {
            entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
            attribute: 'total_minor_units',
            rule: {
              id: 'rule.total-again',
              label: '重复派生',
              description: '重复派生同一字段。',
              bindings: {
                contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' },
              },
              expression: '1',
              resultType: 'int',
            },
          }),
        ),
      'derivation.alreadyBound',
    );
  });

  it('requires the attribute to exist', () => {
    expectCode(
      () => runMutation(base(), bind('ghost_attribute')),
      'attribute.notFound',
    );
  });

  it('rejects entities without a Context', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          bindDerivedRuleMutator(draft, {
            entityRef: 'b6bc06b8-5048-5f7f-ab34-71835b442704',
            attribute: 'anything',
            rule: {
              id: 'rule.party-derived',
              label: '无意义派生',
              description: '外部参与者没有上下文。',
              bindings: {},
              expression: '1',
              resultType: 'int',
            },
          }),
        ),
      'attribute.notFound',
    );
  });
});

describe('assertMandatoryTime', () => {
  it('accepts a required keyData timestamp', () => {
    expect(() =>
      assertMandatoryTime('confirmation', {
        id: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        attributes: [
          {
            name: 'confirmed_at',
            timeRole: 'occurrence',
            label: '确认时间',
            meaning: '买方形成确认的业务时间',
            valueType: 'timestamp',
            required: true,
            keyData: true,
          },
        ],
      }),
    ).not.toThrow();
  });

  it('rejects missing or weak business times', () => {
    expectCode(
      () =>
        assertMandatoryTime('request', {
          id: '186b3e07-8be8-5cea-ad93-f899c416d066',
          attributes: [],
        }),
      'attribute.time.missing',
    );
    expectCode(
      () =>
        assertMandatoryTime('request', {
          id: '186b3e07-8be8-5cea-ad93-f899c416d066',
          attributes: [
            {
              name: 'started_at',
              timeRole: 'start',
              label: '请求时间',
              meaning: '卖方提出请求的时间',
              valueType: 'timestamp',
              required: true,
              keyData: true,
            },
            {
              name: 'expired_at',
              label: '截止时间',
              meaning: '买方完成付款的截止时间',
              valueType: 'date',
              required: true,
              keyData: true,
            },
          ],
        }),
      'attribute.time.missing',
    );
  });
});
