import { describe, expect, it } from 'vitest';
import {
  assertValidDomainModel,
  DomainModelValidationError,
  type RuleAST,
} from '../index.js';
import { requireEvidence, requireRole } from '../../tests/support/fixtures.js';
import {
  baseDocument,
  expectIssue,
  validate,
  withDerivation,
} from '../../tests/support/strictValidation.js';

describe('fixture baseline', () => {
  it('accepts the product-procurement model without issues', () => {
    const result = validate(baseDocument());

    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts a derivation rule that writes its own attribute', () => {
    const result = validate(withDerivation());

    expect(result.issues).toEqual([]);
  });

  it('does not mutate the validated document', () => {
    const document = withDerivation();
    const snapshot = structuredClone(document);

    validate(document);

    expect(document).toEqual(snapshot);
  });

  it('deduplicates repeated findings', () => {
    const document = baseDocument();

    Object.assign(requireRole(document, 'role.buyer'), {
      roleRefs: ['role.seller'],
    });

    const result = validate(document);
    const keys = result.issues.map(
      (issue) => `${issue.code}|${issue.path}|${issue.message}`,
    );

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('document shape', () => {
  it('rejects duplicate ids', () => {
    const document = baseDocument();
    document.entities.push(
      structuredClone(requireRole(document, 'role.buyer')),
    );
    expectIssue(document, 'id.duplicate');
  });

  it('rejects non-object input', () => {
    expectIssue('not a model', 'document.shape');
    expectIssue(null, 'document.shape');
  });

  it('rejects entry references left behind when entities are removed', () => {
    const document = baseDocument();

    document.entities = [];

    expectIssue(document, 'manifest.entryContextRef');
  });

  it('rejects missing collections', () => {
    const document = baseDocument() as unknown as Record<string, unknown>;

    delete document.rules;

    expectIssue(document, 'document.shape');
  });
});

describe('manifest checks', () => {
  it('rejects unsupported fields', () => {
    const document = baseDocument() as unknown as Record<string, unknown>;

    (document.manifest as Record<string, unknown>)['owner'] = 'someone';

    expectIssue(document, 'manifest.field');
  });

  it('rejects an unknown schema version', () => {
    const document = baseDocument();

    (document.manifest as unknown as Record<string, unknown>)['schemaVersion'] =
      '4.9';

    expectIssue(document, 'manifest.field');
  });

  it('rejects entry contexts that are not Contexts', () => {
    const document = baseDocument();

    document.manifest.entryContextRefs = ['request.payment'];

    expectIssue(document, 'manifest.entryContextRef');
  });

  it('accepts an empty entryContextRefs list', () => {
    const document = baseDocument();

    document.manifest.entryContextRefs = [];

    expect(validate(document).valid).toBe(true);
  });
});

describe('derivation targets', () => {
  it('rejects a derivation rule that targets another attribute', () => {
    const document = withDerivation();
    const rule = document.rules.find(
      (item) => item.id === 'rule.payment-total',
    )!;

    rule.target = {
      entityRef: 'request.payment',
      attribute: 'requested_minor_units',
    };

    expectIssue(document, 'rule.derivation.mismatch');
  });

  it('rejects a derivation rule owned by another context', () => {
    const document = withDerivation();
    const rule = document.rules.find(
      (item) => item.id === 'rule.payment-total',
    )!;

    rule.contextRef = 'context.wechat-payment';

    expectIssue(document, 'rule.derivation.context');
  });
});

describe('rule checks', () => {
  it('requires decision rules to return bool', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    (rule as unknown as Record<string, unknown>)['resultType'] = 'string';

    expectIssue(document, 'rule.resultType');
  });

  it('forbids targets on non-derivation rules', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    rule.target = {
      entityRef: 'request.delivery',
      attribute: 'request_number',
    };

    expectIssue(document, 'rule.target.forbidden');
  });

  it('requires derivation rules to declare a target', () => {
    const document = baseDocument();

    document.rules.push({
      type: 'rule',
      id: 'rule.delivery-total',
      kind: 'derivation',
      label: '发货数量派生',
      description: '按发货单派生发货数量。',
      contextRef: 'context.product-procurement',
      bindings: { request: { ref: 'request.delivery' } },
      expression: '1',
      resultType: 'int',
    } as RuleAST);

    expectIssue(document, 'rule.target.required');
  });

  it('requires derivation targets to exist', () => {
    const document = withDerivation();
    const rule = document.rules.find(
      (item) => item.id === 'rule.payment-total',
    )!;

    rule.target = {
      entityRef: 'request.payment',
      attribute: 'missing_attribute',
    };

    expectIssue(document, 'rule.target.unresolved');
  });

  it('rejects bindings to unknown ids', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    rule.bindings['request'] = { ref: 'request.ghost' };

    expectIssue(document, 'rule.binding.unresolved');
  });

  it('requires rule contextRef to reference a Context', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    rule.contextRef = 'context.ghost';

    expectIssue(document, 'rule.contextRef.unresolved');
  });

  it('rejects malformed bindings', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    (rule as unknown as Record<string, Record<string, unknown>>)['bindings'][
      'request'
    ] = { cardinality: 'many' };

    expectIssue(document, 'rule.shape');
  });
});

describe('assertValidDomainModel', () => {
  it('returns for a valid model', () => {
    expect(() => assertValidDomainModel(baseDocument())).not.toThrow();
  });

  it('throws a typed error carrying every issue', () => {
    const document = baseDocument();

    requireEvidence(document, 'request.payment').responsibleRoleRef =
      'role.unknown';

    try {
      assertValidDomainModel(document);
      expect.unreachable('validation should fail');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainModelValidationError);
      const validationError = error as DomainModelValidationError;

      expect(validationError.issues.length).toBeGreaterThan(0);
      expect(validationError.message).toContain('domain model issue');
    }
  });
});
