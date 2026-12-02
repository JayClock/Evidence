import { describe, expect, it } from 'vitest';
import {
  EntityASTSchema,
  ParticipantEntitySchema,
  EVIDENCE_KINDS,
  canonicalTimeAttributeName,
  evidenceTimeRolesOf,
  ROLE_KINDS,
} from '../index.js';
import {
  requireContext,
  requireEntity,
  requireEvidence,
  requireParticipant,
} from '../../tests/support/fixtures.js';
import {
  baseDocument,
  checkEvidenceAttributes as check,
  publishedSchema,
  expectIssue,
  validate,
} from '../../tests/support/strictValidation.js';

describe('entity fields and ownership', () => {
  const validateJson = publishedSchema('entity');
  it('rejects the removed component field in both participant schemas', () => {
    const entity = {
      ...requireEntity(baseDocument(), 'thing.product'),
      domainRole: 'calculator',
    };
    expect(ParticipantEntitySchema.safeParse(entity).success).toBe(false);
    expect(validateJson(entity)).toBe(false);
  });
  it.each([
    'context.product-procurement',
    'role.buyer',
    'thing.product',
    'request.payment',
  ])('requires a top-level business name on %s in both schemas', (id) => {
    const { name, ...rest } = requireEntity(baseDocument(), id);
    for (const entity of [rest, { ...rest, name: '  ' }]) {
      expect(EntityASTSchema.safeParse(entity).success).toBe(false);
      expect(validateJson(entity)).toBe(false);
    }
    expect(EntityASTSchema.parse({ ...rest, name: ` ${name} ` }).name).toBe(
      name,
    );
  });
  it.each([
    ['request.payment', { examples: [] }, 'entity.unknownField'],
    [
      'confirmation.payment',
      { fulfillmentAction: '支付采购款' },
      'entity.shape',
    ],
    ['request.payment', { fulfillmentAction: '   ' }, 'entity.shape'],
    ['request.payment', { owner: 'buyer' }, 'entity.unknownField'],
    ['request.payment', { id: 'Request.Payment' }, 'id.invalid'],
    ['role.buyer', { category: 'actor' }, 'entity.category'],
    ['contract.product-procurement', { kind: 'deal' }, 'entity.kind'],
    ['role.seller', { name: undefined }, 'name.missing'],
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
      'entity.participantParty.contextKind',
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
      { lifecycle: 'creatable' },
      'entity.participant.lifecycleWithoutContext',
    ],
    [
      'rfp.product-inquiry',
      { anchorRef: 'party.buyer-agent' },
      'entity.preContract.anchorRef.kind',
    ],
    [
      'rfp.product-inquiry',
      { anchorRef: 'thing.missing' },
      'entity.preContract.anchorRef.kind',
    ],
  ] as const)('rejects %s with %j (%s)', (id, fields, code) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expectIssue(document, code);
  });

  it.each([
    ['request.payment', { responsibleRoleRef: undefined }],
    ['request.payment', { fulfillmentAction: '支付采购款' }],
    ['contract.product-procurement', { roleRefs: ['role.buyer'] }],
    ['context.product-catalog', { rootRefs: undefined }],
    ['thing.product', { lifecycle: 'creatable' }],
    [
      'party.buyer-agent',
      { contextRef: 'context.product-catalog', lifecycle: 'creatable' },
    ],
    ['rfp.product-inquiry', { anchorRef: 'thing.product' }],
  ] as const)('accepts %s with %j', (id, fields) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expect(validate(document).issues).toEqual([]);
  });

  it.each([
    ['rfp.product-inquiry', 'role.buyer', 'role.inquirer'],
    ['proposal.product-quotation', 'role.seller', 'role.quoter'],
  ])('requires a local Party Role for %s', (id, parentRoleRef, localRoleRef) => {
    const document = baseDocument();
    const evidence = requireEvidence(document, id);
    expect(evidence.responsibleRoleRef).toBe(localRoleRef);
    expect(validate(document).issues).toEqual([]);

    evidence.responsibleRoleRef = parentRoleRef;
    expect(
      expectIssue(document, 'entity.responsibleRole.foreign').issues,
    ).toEqual([
      expect.objectContaining({
        code: 'entity.responsibleRole.foreign',
        objectId: id,
        path: expect.stringMatching(/^entities\[\d+\]\.responsibleRoleRef$/u),
      }),
    ]);

    evidence.responsibleRoleRef = localRoleRef;
    Object.assign(requireEntity(document, localRoleRef), { kind: 'domain' });
    expectIssue(document, 'entity.responsibleRole.notPartyRole');
  });

  it.each([
    'contract.product-procurement',
    'request.payment',
    'evidence.delivery-note',
  ])('rejects an anchor on %s in the document and published schema', (id) => {
    const document = baseDocument();
    const evidence = requireEvidence(document, id);
    evidence.anchorRef = 'thing.product';
    expectIssue(document, 'entity.preContract.anchorRef.kind');
    expect(validateJson(evidence)).toBe(false);
  });

  it.each(['thing.product', 'party.buyer-agent'])(
    'accepts a standalone Proposal anchored to %s',
    (anchorRef) => {
      const document = baseDocument();
      const proposal = requireEvidence(document, 'proposal.product-quotation');
      proposal.anchorRef = anchorRef;
      requireParticipant(document, 'party.buyer-agent').contextRef =
        'context.product-catalog';
      document.relationships = document.relationships.filter(
        ({ sourceRef, targetRef }) =>
          sourceRef !== proposal.id || targetRef !== 'rfp.product-inquiry',
      );

      expect(validate(document).issues).toEqual([]);
      expect(validateJson(proposal)).toBe(true);
    },
  );

  it('reports the conflict on both the Proposal anchor and its RFP reference', () => {
    const document = baseDocument();
    const proposal = requireEvidence(document, 'proposal.product-quotation');
    proposal.anchorRef = 'thing.product';

    const { issues } = expectIssue(
      document,
      'entity.proposal.anchorRef.conflictWithRfp',
    );
    expect(issues).toEqual([
      expect.objectContaining({
        code: 'entity.proposal.anchorRef.conflictWithRfp',
        path: expect.stringMatching(/^entities\[\d+\]\.anchorRef$/u),
        objectId: proposal.id,
      }),
      expect.objectContaining({
        code: 'entity.proposal.anchorRef.conflictWithRfp',
        path: expect.stringMatching(/^relationships\[\d+\]$/u),
        objectId: 'relation.inquiry-precedes-quotation',
      }),
    ]);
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
  it.each([
    [
      'context.product-procurement',
      ['contract.product-procurement', 'evidence.delivery-note'],
      'entity.contextRoots.contractCount',
    ],
    [
      'context.product-procurement',
      ['contract.wechat-payment'],
      'entity.contextRoots.foreign',
    ],
    [
      'context.product-catalog',
      ['thing.product', 'role.buyer'],
      'entity.contextRoots.foreign',
    ],
  ] as const)('validates roots of %s', (id, roots, code) => {
    const document = baseDocument();
    requireContext(document, id).rootRefs = [...roots];
    expectIssue(document, code);
  });

  it('rejects parentContextRef cycles', () => {
    const document = baseDocument();

    requireContext(document, 'context.product-catalog').parentContextRef =
      'context.product-sourcing';
    requireContext(document, 'context.product-sourcing').parentContextRef =
      'context.product-catalog';

    expectIssue(document, 'entity.parentContextRef.cycle');
  });
});

describe('context kinds', () => {
  it.each(ROLE_KINDS)('checks the allowed owner of a %s Role', (kind) => {
    for (const contextRef of [
      'context.product-procurement',
      'context.product-sourcing',
      'context.product-catalog',
    ]) {
      const document = baseDocument();
      document.entities.push({
        type: 'entity',
        id: 'role.test',
        name: 'Test',
        label: '测试',
        category: 'role',
        kind,
        contextRef,
      });
      const allowed =
        contextRef === 'context.product-procurement' ||
        (contextRef === 'context.product-sourcing' &&
          (kind === 'party' || kind === 'domain'));
      const issues = validate(document).issues;
      if (allowed) expect(issues).toEqual([]);
      else
        expect(issues).toEqual([
          expect.objectContaining({
            code: 'entity.roleContext.kind',
            objectId: 'role.test',
            path: `entities[${document.entities.length - 1}].contextRef`,
          }),
        ]);
    }
  });

  const validateJson = publishedSchema('entity');
  it('requires the child kind when a parent is named', () => {
    const child = requireContext(baseDocument(), 'context.product-sourcing');
    expect(validateJson({ ...child, kind: undefined })).toBe(false);
  });
  it.each([
    ['pre_contract', 'context.product-procurement', true],
    ['pre_contract', 'context.product-sourcing', false],
    ['pre_contract', 'context.product-catalog', false],
    ['pre_contract', 'role.buyer', false],
    ['domain', 'context.product-procurement', false],
    ['contract', 'context.wechat-payment', false],
  ] as const)('checks %s with parent %s', (kind, parentContextRef, valid) => {
    const document = baseDocument();
    const child = {
      type: 'entity',
      category: 'context',
      kind,
      parentContextRef,
      id: 'context.child',
      name: 'Child',
      label: '子项目',
    } as const;
    document.entities.push(child);
    expect(validateJson(child)).toBe(kind === 'pre_contract');
    if (valid) expect(validate(document).issues).toEqual([]);
    else expectIssue(document, 'entity.parentContextRef.kind');
  });
});
