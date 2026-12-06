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
      ...requireEntity(baseDocument(), 'eb9e26ab-ae49-573c-881a-61725c6e7b07'),
      domainRole: 'calculator',
    };
    expect(ParticipantEntitySchema.safeParse(entity).success).toBe(false);
    expect(validateJson(entity)).toBe(false);
  });
  it.each([
    'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
    'eb9e26ab-ae49-573c-881a-61725c6e7b07',
  ])(
    'requires a Domain Context reference on participant %s in both schemas',
    (id) => {
      const document = baseDocument();
      const entity = requireParticipant(document, id);
      const { contextRef, ...unplaced } = entity;
      expect(ParticipantEntitySchema.safeParse(unplaced).success).toBe(false);
      expect(validateJson(unplaced)).toBe(false);
      expectIssue(
        {
          ...document,
          entities: document.entities.map((item) =>
            item.id === id ? unplaced : item,
          ),
        },
        'entity.contextRef.missing',
      );
      expect(
        ParticipantEntitySchema.safeParse({ ...unplaced, contextRef }).success,
      ).toBe(true);
    },
  );

  it.each([
    'b42f9151-623d-5450-b4a0-8d9713d923bf',
    '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
    'eb9e26ab-ae49-573c-881a-61725c6e7b07',
    '05d382d1-d743-5da3-8985-3f8277790a2c',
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
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { examples: [] },
      'entity.unknownField',
    ],
    [
      '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      { fulfillmentAction: '支付采购款' },
      'entity.shape',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { fulfillmentAction: '   ' },
      'entity.shape',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { owner: 'buyer' },
      'entity.unknownField',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { id: 'Request.Payment' },
      'id.invalid',
    ],
    [
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      { category: 'actor' },
      'entity.category',
    ],
    ['25cc1ca8-aa76-5b05-9b4f-cc85b10747f4', { kind: 'deal' }, 'entity.kind'],
    [
      '22667a55-c54f-56d5-a518-5e0c4b24d730',
      { name: undefined },
      'name.missing',
    ],
    ['22667a55-c54f-56d5-a518-5e0c4b24d730', { label: '' }, 'label.missing'],
    [
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      { contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf' },
      'entity.contextRef.forbidden',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { responsibleRoleRef: '0085166c-6073-5b8f-9d86-fbe31383b602' },
      'entity.responsibleRole.notPartyRole',
    ],
    [
      '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      {
        roleRefs: [
          '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
          '0085166c-6073-5b8f-9d86-fbe31383b602',
        ],
      },
      'entity.roleRefs.notPartyRole',
    ],
    [
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      { roleRefs: ['22667a55-c54f-56d5-a518-5e0c4b24d730'] },
      'entity.roleResponsibility.forbidden',
    ],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      { contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf' },
      'entity.participantParty.contextKind',
    ],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      { contextRef: '35c9520e-e827-5d80-9f42-d2a4e1ad217f' },
      'entity.participantParty.contextKind',
    ],
    [
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      { contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf' },
      'entity.evidenceContext.kind',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd' },
      'entity.evidenceContext.kind',
    ],
    [
      '95232770-9aee-515f-aaef-2b64df229d8a',
      { contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf' },
      'entity.evidenceContext.kind',
    ],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      { lifecycle: 'creatable' },
      'entity.unknownField',
    ],
    [
      '95232770-9aee-515f-aaef-2b64df229d8a',
      { anchorRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634' },
      'entity.preContract.anchorRef.kind',
    ],
    [
      '95232770-9aee-515f-aaef-2b64df229d8a',
      { anchorRef: 'efa2405c-bfd3-510a-a9fe-1d811e7d2f20' },
      'entity.preContract.anchorRef.kind',
    ],
  ] as const)('rejects %s with %j (%s)', (id, fields, code) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expectIssue(document, code);
  });

  it.each([
    ['05d382d1-d743-5da3-8985-3f8277790a2c', { responsibleRoleRef: undefined }],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      { fulfillmentAction: '支付采购款' },
    ],
    [
      '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      { roleRefs: ['9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634'] },
    ],
    ['f1ce3090-1166-55d6-ab37-36bcecda11bd', { rootRefs: undefined }],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      { contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd' },
    ],
    [
      '95232770-9aee-515f-aaef-2b64df229d8a',
      { anchorRef: 'eb9e26ab-ae49-573c-881a-61725c6e7b07' },
    ],
  ] as const)('accepts %s with %j', (id, fields) => {
    const document = baseDocument();
    Object.assign(requireEntity(document, id), fields);
    expect(validate(document).issues).toEqual([]);
  });

  it.each([
    [
      '95232770-9aee-515f-aaef-2b64df229d8a',
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      '27e04af5-c639-590b-b968-20a97d292cbf',
    ],
    [
      'd1a05da0-3a76-5036-bd46-4532ecee98e7',
      '22667a55-c54f-56d5-a518-5e0c4b24d730',
      '676e68c5-dc75-5cbd-a85f-2328158acb85',
    ],
  ])(
    'requires a local Party Role for %s',
    (id, parentRoleRef, localRoleRef) => {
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
    },
  );

  it.each([
    '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
  ])('rejects an anchor on %s in the document and published schema', (id) => {
    const document = baseDocument();
    const evidence = requireEvidence(document, id);
    evidence.anchorRef = 'eb9e26ab-ae49-573c-881a-61725c6e7b07';
    expectIssue(document, 'entity.preContract.anchorRef.kind');
    expect(validateJson(evidence)).toBe(false);
  });

  it.each([
    'eb9e26ab-ae49-573c-881a-61725c6e7b07',
    'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
  ])('accepts a standalone Proposal anchored to %s', (anchorRef) => {
    const document = baseDocument();
    const proposal = requireEvidence(
      document,
      'd1a05da0-3a76-5036-bd46-4532ecee98e7',
    );
    proposal.anchorRef = anchorRef;
    requireParticipant(
      document,
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
    ).contextRef = 'f1ce3090-1166-55d6-ab37-36bcecda11bd';
    document.relationships = document.relationships.filter(
      ({ sourceRef, targetRef }) =>
        sourceRef !== proposal.id ||
        targetRef !== '95232770-9aee-515f-aaef-2b64df229d8a',
    );

    expect(validate(document).issues).toEqual([]);
    expect(validateJson(proposal)).toBe(true);
  });

  it('reports the conflict on both the Proposal anchor and its RFP reference', () => {
    const document = baseDocument();
    const proposal = requireEvidence(
      document,
      'd1a05da0-3a76-5036-bd46-4532ecee98e7',
    );
    proposal.anchorRef = 'eb9e26ab-ae49-573c-881a-61725c6e7b07';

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
      requireEvidence(document, '05d382d1-d743-5da3-8985-3f8277790a2c')
        .attributes![0],
      fields,
    );
    expectIssue(document, code);
  });

  it('rejects duplicate attribute names', () => {
    const document = baseDocument();
    const request = requireEvidence(
      document,
      '05d382d1-d743-5da3-8985-3f8277790a2c',
    );

    request.attributes!.push(structuredClone(request.attributes![0]!));

    expectIssue(document, 'attribute.duplicate');
  });

  it('accepts a confirmation before its timestamp has been identified', () => {
    const document = baseDocument();
    const confirmation = requireEvidence(
      document,
      '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    );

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
            objectId: 'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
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

describe('context roots', () => {
  it.each([
    [
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      [
        '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
        '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      ],
      'entity.contextRoots.contractCount',
    ],
    [
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      ['42d11755-4444-59b1-b58b-9d3dc0e957f1'],
      'entity.contextRoots.foreign',
    ],
    [
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      [
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      ],
      'entity.contextRoots.foreign',
    ],
  ] as const)('validates roots of %s', (id, roots, code) => {
    const document = baseDocument();
    requireContext(document, id).rootRefs = [...roots];
    expectIssue(document, code);
  });
});

describe('context kinds', () => {
  it.each(ROLE_KINDS)('checks the allowed owner of a %s Role', (kind) => {
    for (const contextRef of [
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
    ]) {
      const document = baseDocument();
      document.entities.push({
        type: 'entity',
        id: '689fb535-f834-537e-a33a-001ef0666d96',
        key: 'role.test',
        name: 'Test',
        label: '测试',
        category: 'role',
        kind,
        contextRef,
      });
      const allowed =
        contextRef === 'b42f9151-623d-5450-b4a0-8d9713d923bf' ||
        contextRef === '35c9520e-e827-5d80-9f42-d2a4e1ad217f';
      const issues = validate(document).issues;
      if (allowed) expect(issues).toEqual([]);
      else
        expect(issues).toEqual([
          expect.objectContaining({
            code: 'entity.roleContext.kind',
            objectId: '689fb535-f834-537e-a33a-001ef0666d96',
            path: `entities[${document.entities.length - 1}].contextRef`,
          }),
        ]);
    }
  });

  const validateJson = publishedSchema('entity');
  it.each(['parent', 'child'])(
    'rejects a %s context reference in both schemas',
    (direction) => {
      const document = baseDocument();
      const channel = requireContext(
        document,
        '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      );
      Object.assign(channel, {
        [`${direction}ContextRef`]: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      });
      expect(validateJson(channel)).toBe(false);
      expectIssue(document, 'entity.unknownField');
    },
  );
});
