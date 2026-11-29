import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import {
  EVIDENCE_KINDS,
  canonicalTimeAttributeName,
  createEmptyDomainModel,
  evidenceTimeRolesOf,
  type AttributeAST,
  type EvidenceEntityAST,
} from '../index.js';
import {
  requireContext,
  requireEntity,
  requireEvidence,
  requireRole,
} from '../../tests/support/fixtures.js';
import {
  baseDocument,
  expectIssue,
  validate,
} from '../../tests/support/strictValidation.js';

describe('entity fields and ownership', () => {
  it.each([
    ['request.payment', { examples: [] }, 'entity.unknownField'],
    ['request.payment', { owner: 'buyer' }, 'entity.unknownField'],
    ['request.payment', { id: 'Request.Payment' }, 'id.invalid'],
    ['role.buyer', { category: 'actor' }, 'entity.category'],
    ['contract.product-procurement', { kind: 'deal' }, 'entity.kind'],
    ['role.seller', { label: '' }, 'label.missing'],
    [
      'context.product-catalog',
      { contextRef: 'context.product-procurement' },
      'entity.contextRef.forbidden',
    ],
    [
      'request.payment',
      { responsibleRoleRef: 'role.payment-proof' },
      'entity.responsibleRole.notPartyRole',
    ],
    [
      'contract.product-procurement',
      { roleRefs: ['role.buyer', 'role.payment-proof'] },
      'entity.roleRefs.notPartyRole',
    ],
    [
      'role.buyer',
      { roleRefs: ['role.seller'] },
      'entity.roleResponsibility.forbidden',
    ],
    [
      'party.buyer-agent',
      { contextRef: 'context.product-procurement' },
      'entity.participantParty.contextRef',
    ],
    [
      'thing.product',
      { contextRef: 'context.product-procurement' },
      'entity.evidenceContext.kind',
    ],
    [
      'request.payment',
      { contextRef: 'context.product-catalog' },
      'entity.evidenceContext.kind',
    ],
    [
      'rfp.product-inquiry',
      { contextRef: 'context.product-procurement' },
      'entity.evidenceContext.kind',
    ],
    [
      'party.buyer-agent',
      { domainRole: 'calculator' },
      'entity.domainRole.thingOnly',
    ],
    ['thing.product', { domainRole: 'pricer' }, 'entity.kind'],
  ] as const)('rejects %s with %j (%s)', (id, fields, code) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expectIssue(document, code);
  });

  it('rejects duplicate ids', () => {
    const document = baseDocument();
    document.entities.push(
      structuredClone(requireRole(document, 'role.buyer')),
    );
    expectIssue(document, 'id.duplicate');
  });

  it.each([
    ['request.payment', { responsibleRoleRef: undefined }],
    ['contract.product-procurement', { roleRefs: ['role.buyer'] }],
    ['context.product-catalog', { rootRefs: undefined }],
    ['thing.product', { domainRole: 'calculator' }],
  ] as const)('accepts %s with %j', (id, fields) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expect(validate(document).issues).toEqual([]);
  });
});

describe('attribute checks', () => {
  it.each([
    [{ name: 'startedAt' }, 'attribute.name'],
    [{ unit: 'CNY' }, 'attribute.shape'],
    [
      { derivedByRuleRef: 'rule.missing' },
      'attribute.derivedByRuleRef.unresolved',
    ],
    [{ keyData: false }, 'attribute.time.notKeyTimestamp'],
  ] as const)('rejects a request attribute with %j (%s)', (fields, code) => {
    const document = baseDocument();
    Object.assign(
      requireEvidence(document, 'request.payment').attributes![0],
      fields,
    );
    expectIssue(document, code);
  });

  it('rejects duplicate attribute names', () => {
    const document = baseDocument();
    const request = requireEvidence(document, 'request.payment');

    request.attributes!.push(structuredClone(request.attributes![0]!));

    expectIssue(document, 'attribute.duplicate');
  });

  it('accepts a confirmation before its timestamp has been identified', () => {
    const document = baseDocument();
    const confirmation = requireEvidence(document, 'confirmation.payment');

    confirmation.attributes = confirmation.attributes?.filter(
      (attribute) => attribute.name !== 'confirmed_at',
    );

    expect(validate(document).valid).toBe(true);
  });
});

describe('business time in the document and published entity schemas', () => {
  const validateJson = new Ajv2020({ strict: false }).compile(
    JSON.parse(
      readFileSync(
        new URL('../../schemas/entity.schema.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  const check = (
    kind: EvidenceEntityAST['kind'],
    attributes: AttributeAST[],
    valid: boolean,
  ) => {
    const entity: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind,
      id: 'evidence.test',
      label: 'Test',
      attributes,
    };
    const result = validate({
      ...createEmptyDomainModel(),
      entities: [entity],
    });
    expect(result.valid, JSON.stringify(result.issues)).toBe(valid);
    expect(validateJson(entity), JSON.stringify(validateJson.errors)).toBe(
      valid,
    );
    return result.issues;
  };

  it.each(EVIDENCE_KINDS)(
    'enforces both directions for %s while allowing partial drafts',
    (kind) => {
      const data = {
        name: 'observed_at',
        label: 'Observed',
        meaning: 'Recorded by the operator',
        valueType: 'timestamp' as const,
      };
      check(kind, [], true);
      check(kind, [data], true);
      for (const timeRole of evidenceTimeRolesOf({ kind })) {
        const name = canonicalTimeAttributeName(kind, timeRole)!;
        const field = {
          ...data,
          name,
          timeRole,
          required: true,
          keyData: true,
        };
        check(kind, [field], true);
        expect(
          check(kind, [{ ...field, name: data.name }], false),
        ).toContainEqual(
          expect.objectContaining({
            code: 'attribute.time.nonCanonicalName',
            path: 'entities[0].attributes[0].name',
            objectId: 'evidence.test',
            message: expect.stringContaining(name),
          }),
        );
        expect(check(kind, [{ ...data, name }], false)).toContainEqual(
          expect.objectContaining({
            code: 'attribute.shape',
            path: 'entities[0].attributes[0].timeRole',
            message: expect.stringContaining(timeRole),
          }),
        );
        check(
          kind,
          [{ ...field, timeRole: timeRole === 'start' ? 'deadline' : 'start' }],
          false,
        );
        check(kind, [{ ...field, valueType: 'date' }], false);
        check(kind, [{ ...field, required: false }], false);
        check(kind, [{ ...field, keyData: false }], false);
        check(kind, [field, { ...field, label: 'Duplicate' }], false);
      }
    },
  );

  it('rejects an occurrence on a proposal and permits unrelated business timestamps', () => {
    const field = {
      name: 'signed_at',
      label: 'Signing',
      meaning: 'Customer signature',
      valueType: 'timestamp',
      required: true,
      keyData: true,
    } as const;
    check('proposal', [{ ...field, timeRole: 'occurrence' }], false);
    check('proposal', [field], true);
  });
});

describe('context roots and ancestry', () => {
  it('requires exactly one root contract per contract context', () => {
    const document = baseDocument();

    requireContext(document, 'context.product-procurement').rootRefs?.push(
      'evidence.delivery-note',
    );

    expectIssue(document, 'entity.contextRoots.contractCount');
  });

  it('rejects a root that belongs to another context', () => {
    const document = baseDocument();

    requireContext(document, 'context.product-catalog').rootRefs = [
      'thing.product',
      'role.buyer',
    ];

    expectIssue(document, 'entity.contextRoots.foreign');
  });

  it('rejects parentContextRef cycles', () => {
    const document = baseDocument();

    requireContext(document, 'context.product-catalog').parentContextRef =
      'context.product-sourcing';
    requireContext(document, 'context.product-sourcing').parentContextRef =
      'context.product-catalog';

    expectIssue(document, 'entity.parentContextRef.cycle');
  });
  it('rejects a root contract from another context', () => {
    const document = baseDocument();

    requireContext(document, 'context.product-procurement').rootRefs = [
      'contract.wechat-payment',
    ];

    expectIssue(document, 'entity.contextRoots.foreign');
  });
});

describe('fulfillment actions', () => {
  it('accepts an action on a request, but not on its confirmation', () => {
    const document = baseDocument();
    requireEvidence(document, 'request.payment').fulfillmentAction =
      '支付采购款';
    expect(validate(document).valid).toBe(true);
    requireEvidence(document, 'confirmation.payment').fulfillmentAction =
      '支付采购款';
    expectIssue(document, 'entity.shape');
  });

  it('rejects a blank action', () => {
    const document = baseDocument();
    requireEvidence(document, 'request.payment').fulfillmentAction = '   ';
    expect(validate(document).valid).toBe(false);
  });
});
