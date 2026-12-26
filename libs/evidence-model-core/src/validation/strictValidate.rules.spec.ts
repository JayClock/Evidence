import { describe, expect, it } from 'vitest';
import {
  assertValidDomainModel,
  DomainModelValidationError,
} from '../index.js';
import type { RuleAST } from '@evidence/schema';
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

    Object.assign(
      requireRole(document, '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634'),
      {
        roleRefs: ['22667a55-c54f-56d5-a518-5e0c4b24d730'],
      },
    );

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
      structuredClone(
        requireRole(document, '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634'),
      ),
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

  it('rejects entry contexts that are not Contexts', () => {
    const document = baseDocument();

    document.manifest.entryContextRefs = [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
    ];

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
      entityRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
      attribute: 'requested_minor_units',
    };

    expectIssue(document, 'rule.derivation.mismatch');
  });

  it('rejects a derivation rule owned by another context', () => {
    const document = withDerivation();
    const rule = document.rules.find(
      (item) => item.id === 'rule.payment-total',
    )!;

    rule.contextRef = 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92';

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
      entityRef: '3010ffdf-64e4-54fa-92fc-6a66f945b326',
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
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      bindings: { request: { ref: '3010ffdf-64e4-54fa-92fc-6a66f945b326' } },
      expression: '1',
      resultType: 'int',
    } as unknown as RuleAST);

    expectIssue(document, 'rule.target.required');
  });

  it('requires derivation targets to exist', () => {
    const document = withDerivation();
    const rule = document.rules.find(
      (item) => item.id === 'rule.payment-total',
    )!;

    rule.target = {
      entityRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
      attribute: 'missing_attribute',
    };

    expectIssue(document, 'rule.target.unresolved');
  });

  it('rejects bindings to unknown ids', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      (item) => item.id === 'rule.delivery-completed',
    )!;

    rule.bindings['request'] = { ref: '47b85f53-19f5-51ef-a78a-c0fe1d5e2cda' };

    expectIssue(document, 'rule.binding.unresolved');
  });

  it('rejects an automatic no-show decision without a fact provider, but accepts its clock', () => {
    const document = baseDocument();
    const position = document.rules.findIndex(
      ({ id }) => id === 'rule.delivery-completed',
    );
    const rule = document.rules[position]!;
    rule.bindings = { verified: { type: 'bool' }, now: { type: 'timestamp' } };
    rule.expression = 'verified && now == now';
    expect(
      validate(document).issues.filter(
        ({ code }) => code === 'rule.binding.noSource',
      ),
    ).toMatchObject([
      { objectId: rule.id, path: `rules[${position}].bindings.verified` },
    ]);
  });

  it('does not mistake a referenced external original for an executable step fact', () => {
    const document = baseDocument();
    const rule = document.rules.find(
      ({ id }) => id === 'rule.delivery-completed',
    )!;
    const original = document.entities.find(
      (entity) =>
        entity.category === 'evidence' &&
        entity.kind === 'fulfillment_confirmation',
    )!;
    original.kind = 'other_evidence';
    rule.bindings.external = { ref: original.id };
    expectIssue(document, 'rule.binding.noSource');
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

    requireEvidence(
      document,
      '05d382d1-d743-5da3-8985-3f8277790a2c',
    ).responsibleRoleRef = 'role.unknown';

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

describe('decision event anchors', () => {
  const requestRef = '3010ffdf-64e4-54fa-92fc-6a66f945b326';
  const sample = () => {
    const document = baseDocument();
    const rule = document.rules.find(
      ({ id }) => id === 'rule.delivery-completed',
    )!;
    return { document, rule, subjectRef: rule.trigger!.subjectRef };
  };
  it.each([
    ['precondition', 'before_emit'],
    ['eligibility', 'before_emit'],
    ['invariant', 'on_emit'],
    ['completion', 'on_emit'],
    ['breach', 'on_emit'],
    ['breach', 'on_deadline'],
  ] as const)(
    'accepts %s at %s independently of its input bindings',
    (kind, event) => {
      const { document, rule, subjectRef } = sample();
      rule.kind = kind;
      rule.bindings = {};
      rule.trigger = {
        event,
        subjectRef: event === 'on_deadline' ? requestRef : subjectRef,
        ...(event === 'on_emit' && kind !== 'invariant' && { requestRef }),
      };
      expect(validate(document).issues).toEqual([]);
    },
  );
  it('reports missing and forbidden anchors', () => {
    const { document, rule, subjectRef } = sample();
    delete rule.trigger;
    expectIssue(document, 'rule.trigger.required');
    rule.kind = 'derivation';
    rule.trigger = { event: 'before_emit', subjectRef };
    expectIssue(document, 'rule.trigger.forbidden');
  });
  it('requires a paired request only for confirmation decisions', () => {
    const { document, rule, subjectRef } = sample();
    rule.trigger = { event: 'on_emit', subjectRef };
    expectIssue(document, 'rule.trigger.requestRequired');
    rule.kind = 'invariant';
    rule.trigger.requestRef = requestRef;
    expectIssue(document, 'rule.trigger.requestForbidden');
    rule.kind = 'precondition';
    expectIssue(document, 'rule.trigger.invalidEvent');
  });
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'checks external receipt role membership (%s) and request reference (%s)',
    (playsRole, requestUsesRole) => {
      const { document, rule, subjectRef } = sample();
      const external = document.entities.find(
        (e) => e.key === 'confirmation.wechat-payment',
      )!;
      const role = document.entities.find(
        (e) => e.key === 'role.payment-proof',
      )!;
      rule.trigger = { event: 'on_emit', subjectRef: external.id, requestRef };
      document.relationships.push({
        type: 'relationship',
        kind: 'references',
        id: 'relation.external-basis',
        sourceRef: external.id,
        targetRef: subjectRef,
        label: '跨合同引用',
      });
      if (!playsRole)
        document.relationships = document.relationships.filter(
          ({ kind, sourceRef, targetRef }) =>
            kind !== 'plays_role' ||
            sourceRef !== external.id ||
            targetRef !== role.id,
        );
      if (requestUsesRole)
        document.relationships.push({
          type: 'relationship',
          kind: 'references',
          id: 'relation.result-role',
          sourceRef: requestRef,
          targetRef: role.id,
          label: '接受外部确认',
        });
      if (playsRole && requestUsesRole)
        expect(validate(document).issues).toEqual([]);
      else expectIssue(document, 'rule.trigger.invalidEvent');
    },
  );
  it('checks entity kind, request membership and context', () => {
    const { document, rule, subjectRef } = sample();
    rule.trigger!.requestRef = '05d382d1-d743-5da3-8985-3f8277790a2c';
    expectIssue(document, 'rule.trigger.invalidEvent');
    rule.trigger!.requestRef = '47b85f53-19f5-51ef-a78a-c0fe1d5e2cda';
    expectIssue(document, 'rule.trigger.unresolved');
    rule.kind = 'breach';
    rule.trigger = { event: 'on_deadline', subjectRef };
    expectIssue(document, 'rule.trigger.invalidEvent');
    rule.trigger.subjectRef = requestRef;
    rule.contextRef = 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92';
    expectIssue(document, 'rule.trigger.invalidEvent');
  });

  it.each([1, 3, 17])(
    'checks request reachability through %i cyclic confirmations',
    (count) => {
      const { document, rule, subjectRef } = sample();
      const receipt = requireEvidence(document, subjectRef);
      const nodes = Array.from({ length: count }, (_, i) => ({
        ...receipt,
        id: `42000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
        key: `confirmation.relay-${i + 1}`,
      }));
      document.entities.push(...nodes);
      rule.trigger = { event: 'on_emit', subjectRef: nodes[0]!.id, requestRef };
      const reference = (
        index: number,
        sourceRef: string,
        targetRef: string,
      ) => ({
        type: 'relationship' as const,
        kind: 'references' as const,
        id: `relation.relay-${index}`,
        label: '确认接续',
        sourceRef,
        targetRef,
      });
      const chain = nodes.map(({ id }, index) =>
        reference(index, id, nodes[(index + 1) % count]!.id),
      );
      document.relationships.push(...chain);
      const triggerIssues = () =>
        validate(document).issues.filter(
          ({ code }) => code === 'rule.trigger.invalidEvent',
        );
      expect(triggerIssues()).toMatchObject([{ objectId: rule.id }]);
      document.relationships.unshift(
        reference(count, nodes.at(-1)!.id, receipt.id),
      );
      expect(triggerIssues()).toEqual([]);
      document.relationships.reverse();
      expect(triggerIssues()).toEqual([]);
    },
  );
});
