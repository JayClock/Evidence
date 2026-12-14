import { describe, expect, it } from 'vitest';

import {
  BOOLEAN_RULE_KINDS,
  isBooleanRuleKind,
  isDerivationRule,
  isRuleBinding,
  isRuleKind,
  RuleASTSchema,
  ruleRejectionContract,
  ruleTargetsAttribute,
  type RuleAST,
} from '../index.js';

const derivationRule: RuleAST = {
  type: 'rule',
  id: 'rule.payment-amount',
  kind: 'derivation',
  label: '付款金额计算',
  description: '按单价与数量计算应付金额。',
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  bindings: {
    request: { ref: '186b3e07-8be8-5cea-ad93-f899c416d066' },
    lines: { ref: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337', cardinality: 'many' },
    taxRate: { type: 'decimal' },
    now: { type: 'timestamp' },
  },
  expression: 'lines.map(l, l.price * l.quantity).sum()',
  resultType: 'money',
  target: {
    entityRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
    attribute: 'requested_minor_units',
  },
};

describe('rule kinds', () => {
  it('accepts every declared kind', () => {
    for (const kind of [
      'derivation',
      'precondition',
      'invariant',
      'eligibility',
      'completion',
      'breach',
    ]) {
      expect(isRuleKind(kind)).toBe(true);
    }
  });

  it('rejects unknown kinds', () => {
    expect(isRuleKind('validation')).toBe(false);
    expect(isRuleKind(undefined)).toBe(false);
  });

  it('only treats decision rules as boolean', () => {
    expect(isBooleanRuleKind('completion')).toBe(true);
    expect(isBooleanRuleKind('breach')).toBe(true);
    expect(isBooleanRuleKind('derivation')).toBe(false);
    expect(BOOLEAN_RULE_KINDS).not.toContain('derivation');
  });
});

describe('rule counterexamples', () => {
  const example = {
    id: 'missing-deposit',
    title: '拒绝未收定金的交付',
    storyId: 'delivery',
    atStepId: 'request',
  };
  const guard = {
    ...derivationRule,
    kind: 'precondition',
    target: undefined,
    trigger: {
      event: 'before_emit',
      subjectRef: derivationRule.target!.entityRef,
    },
    expression: 'request.paid',
    resultType: 'bool',
  };

  it.each([
    ['eligibility', 422, 'guard.rejected'],
    ['precondition', 409, 'guard.rejected'],
    ['invariant', 409, 'invariant.violated'],
  ] as const)('derives the rejection for %s', (kind, status, code) => {
    expect(ruleRejectionContract(kind)).toEqual({ status, code });
  });

  it.each(['derivation', 'completion', 'breach'] as const)(
    'forbids counterexamples on %s rules',
    (kind) => {
      expect(ruleRejectionContract(kind)).toBeUndefined();
      const rule =
        kind === 'derivation'
          ? derivationRule
          : {
              ...guard,
              kind,
              trigger: {
                ...guard.trigger,
                event: 'on_emit',
                requestRef: guard.contextRef,
              },
            };
      expect(RuleASTSchema.safeParse(rule).success).toBe(true);
      expect(
        RuleASTSchema.safeParse({ ...rule, counterexamples: [example] }).error
          ?.issues,
      ).toMatchObject([{ path: ['counterexamples'] }]);
    },
  );

  it('accepts business assertions and rejects a handwritten status', () => {
    const parse = (extra: object) =>
      RuleASTSchema.safeParse({
        ...guard,
        counterexamples: [{ ...example, ...extra }],
      });
    expect(parse({ expect: { '$.detail': '定金未到账' } }).success).toBe(true);
    expect(parse({ expect: { '$.errors[0].code': 'missing' } }).success).toBe(
      true,
    );
    expect(parse({ expect: { code: 'guard.rejected' } }).success).toBe(false);
    expect(parse({ expectedStatus: 409 }).error?.issues).toMatchObject([
      { code: 'unrecognized_keys', keys: ['expectedStatus'] },
    ]);
  });

  it.each([
    '$.status',
    '$.code',
    '$.failedRuleRef',
    '$["status"]',
    "$['code']",
    '$["failedRuleRef"]',
  ])('reserves %s for acceptance', (key) => {
    const parsed = RuleASTSchema.safeParse({
      ...guard,
      counterexamples: [{ ...example, expect: { [key]: null } }],
    });
    expect(parsed.error?.issues).toMatchObject([
      { path: ['counterexamples', 0, 'expect', key] },
    ]);
  });
});

describe('rule bindings', () => {
  it('accepts a modeled reference', () => {
    expect(isRuleBinding({ ref: '186b3e07-8be8-5cea-ad93-f899c416d066' })).toBe(
      true,
    );
    expect(
      isRuleBinding({
        ref: '186b3e07-8be8-5cea-ad93-f899c416d066',
        cardinality: 'many',
      }),
    ).toBe(true);
  });

  it('accepts a runtime value type', () => {
    expect(isRuleBinding({ type: 'timestamp' })).toBe(true);
    expect(isRuleBinding({ type: 'decimal' })).toBe(true);
  });

  it('rejects a binding that mixes both shapes', () => {
    expect(
      isRuleBinding({
        ref: '186b3e07-8be8-5cea-ad93-f899c416d066',
        type: 'timestamp',
      }),
    ).toBe(false);
    expect(isRuleBinding({})).toBe(false);
    expect(
      isRuleBinding({
        ref: '186b3e07-8be8-5cea-ad93-f899c416d066',
        cardinality: 'some',
      }),
    ).toBe(false);
    expect(isRuleBinding({ type: 'not-a-value-type' })).toBe(false);
    expect(isRuleBinding({ ref: '' })).toBe(false);
  });

  it('validates bindings declared on the rule', () => {
    for (const binding of Object.values(derivationRule.bindings)) {
      expect(isRuleBinding(binding)).toBe(true);
    }
  });
});

describe('derivation targets', () => {
  it('only derivation rules write attributes', () => {
    expect(isDerivationRule(derivationRule)).toBe(true);
    expect(isDerivationRule({ ...derivationRule, kind: 'completion' })).toBe(
      false,
    );
    expect(isDerivationRule(undefined)).toBe(false);
  });

  it('matches the exact entity and attribute', () => {
    expect(
      ruleTargetsAttribute(
        derivationRule,
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        'requested_minor_units',
      ),
    ).toBe(true);
    expect(
      ruleTargetsAttribute(
        derivationRule,
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        'paid_minor_units',
      ),
    ).toBe(false);
    expect(
      ruleTargetsAttribute(
        derivationRule,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        'requested_minor_units',
      ),
    ).toBe(false);
  });
});
