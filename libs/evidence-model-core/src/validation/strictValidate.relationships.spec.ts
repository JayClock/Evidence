import { describe, expect, it } from 'vitest';
import {
  CapabilityOperationSchema,
  RelationshipASTSchema,
  TerminalRemedyKindSchema,
  type RelationshipAST,
} from '@evidence/schema';
import {
  requireContext,
  requireEvidence,
  requireParticipant,
} from '../../tests/support/fixtures.js';
import {
  baseDocument,
  expectIssue,
  publishedSchema,
  standardTimes,
  validate,
} from '../../tests/support/strictValidation.js';

const procurement = 'b42f9151-623d-5450-b4a0-8d9713d923bf';
const catalogue = 'f1ce3090-1166-55d6-ab37-36bcecda11bd';
const sourcing = '35c9520e-e827-5d80-9f42-d2a4e1ad217f';
const payment = 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92';
const model = () => {
  const document = baseDocument();
  for (const [kind, id, name, label] of [
    [
      'context',
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
      'Payment Service',
      '支付服务',
    ],
    [
      'domain',
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
      'Price Assessment',
      '价格评估',
    ],
    [
      'third_party',
      'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
      'Auditor',
      '审计员',
    ],
  ] as const) {
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind,
      ...(kind !== 'context' && {
        capabilities: [
          CapabilityOperationSchema.parse({
            name: 'assess',
            label,
            description: name,
            inputs: [],
            outputs: [
              { name: 'result', label, meaning: name, valueType: 'string' },
            ],
          }),
        ],
      }),
      contextRef: procurement,
      id,
      key: `role.${kind.replace('_', '-')}`,
      name,
      label,
    });
  }
  for (const [id, key, name, label] of [
    ['42184d8a-978e-55a1-aedc-989bc36fcb5e', 'thing.batch', 'Batch', '批次'],
    [
      'f0c1ec3c-e715-5604-a905-8cf86e86d629',
      'thing.package',
      'Package',
      '包装',
    ],
  ]) {
    document.entities.push({
      type: 'entity',
      id,
      key,
      category: 'participant',
      kind: 'thing',
      contextRef: catalogue,
      name,
      label,
    });
  }
  return document;
};
const edge = (
  kind: RelationshipAST['kind'],
  sourceRef: string,
  targetRef: string,
): RelationshipAST => ({
  type: 'relationship',
  id: 'relation.test',
  kind,
  sourceRef,
  targetRef,
  label: 'Test',
});

describe('plays_role endpoints', () => {
  it.each([
    '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
  ])('forbids every entity category from playing %s', (targetRef) => {
    const document = model();
    const players = document.entities.filter(({ id }) => id !== targetRef);
    document.relationships.push(
      ...players.map(({ id }) => ({
        ...edge('plays_role', id, targetRef),
        id: `relation.forbidden-${id}`,
      })),
    );
    expect(
      validate(document).issues.filter(
        ({ code }) => code === 'relationship.playsRole.endpoints',
      ),
    ).toHaveLength(players.length);
  });

  it.each([
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      '22667a55-c54f-56d5-a518-5e0c4b24d730',
      undefined,
    ],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
      'relationship.playsRole.endpoints',
    ],
    [
      '22667a55-c54f-56d5-a518-5e0c4b24d730',
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      'relationship.playsRole.endpoints',
    ],
    [payment, '52190296-b9b6-5036-a1cb-35c869bc98ef', undefined],
    [
      procurement,
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
      'relationship.playsRole.endpoints',
    ],
    [
      catalogue,
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
      'relationship.playsRole.endpoints',
    ],
    [
      sourcing,
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
      'relationship.playsRole.endpoints',
    ],
    [
      '42d11755-4444-59b1-b58b-9d3dc0e957f1',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      undefined,
    ],
    [
      '52190296-b9b6-5036-a1cb-35c869bc98ef',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      undefined,
    ],
    [
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      'relationship.playsRole.endpoints',
    ],
    [
      '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      'relationship.playsRole.endpoints',
    ],
    [
      'f01916ea-c3a2-51fb-8918-d65f17272676',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      'relationship.playsRole.momentOnly',
    ],
    [
      'd1a05da0-3a76-5036-bd46-4532ecee98e7',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      'relationship.playsRole.momentOnly',
    ],
    [
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
      'relationship.playsRole.endpoints',
    ],
  ] as const)('checks %s playing %s', (source, target, code) => {
    const document = model();
    document.relationships.push(edge('plays_role', source, target));
    if (code) expectIssue(document, code);
    else expect(validate(document).issues).toEqual([]);
  });

  it('requires a Context Role to play an Evidence Role in its own context', () => {
    const document = model();
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
      key: 'role.external',
      name: 'External',
      label: '外部业务',
      contextRef: payment,
    });
    document.relationships.push(
      edge(
        'plays_role',
        '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
        '0085166c-6073-5b8f-9d86-fbe31383b602',
      ),
    );
    expectIssue(document, 'relationship.playsRole.endpoints');
  });

  it('identifies the repeated edge even when its id and label differ', () => {
    const document = model();
    document.relationships.push(
      edge(
        'plays_role',
        'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      ),
    );
    expect(validate(document).issues).toEqual([
      expect.objectContaining({
        code: 'relationship.playsRole.duplicate',
        objectId: 'relation.test',
        path: `relationships[${document.relationships.length - 1}]`,
      }),
    ]);
  });
});

describe('relationship metadata', () => {
  const validateJson = publishedSchema('relationship');
  it.each([
    ['sourceCardinality', { min: 0, max: 'many' }, 'relationship.cardinality'],
    ['targetCardinality', { min: 1, max: 1 }, 'relationship.cardinality'],
    ['flowKind', 'escalation', 'relationship.shape'],
    ['flowKind', 'breach_compensation', 'relationship.shape'],
  ] as const)('permits %s=%j only on references', (field, value, code) => {
    const document = model();
    const play = {
      ...edge(
        'plays_role',
        'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
        '22667a55-c54f-56d5-a518-5e0c4b24d730',
      ),
      [field]: value,
    };
    document.relationships.push(play);
    expect(validate(document).issues).toEqual([
      expect.objectContaining({
        code,
        path: `relationships[${document.relationships.length - 1}].${field}`,
        objectId: play.id,
      }),
    ]);
    expect(validateJson(play)).toBe(false);
    const ref = {
      ...edge(
        'references',
        '05d382d1-d743-5da3-8985-3f8277790a2c',
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      ),
      [field]: value,
    };
    expect(RelationshipASTSchema.safeParse(ref).success).toBe(true);
    expect(validateJson(ref)).toBe(true);
  });
  it('publishes primary-only signing with optional cardinalities and no remedies', () => {
    const signing = model().relationships.find(({ kind }) => kind === 'signs')!;
    for (const flowKind of ['primary', 'breach_compensation', 'escalation']) {
      const candidate = { ...signing, flowKind };
      expect(validateJson(candidate)).toBe(flowKind === 'primary');
      expect(RelationshipASTSchema.safeParse(candidate).success).toBe(
        flowKind === 'primary',
      );
    }
    const remedy = { ...signing, terminalRemedyKind: 'lawsuit' };
    expect(validateJson(remedy)).toBe(false);
    expect(RelationshipASTSchema.safeParse(remedy).success).toBe(false);
  });
  it('accepts an explicit primary plays_role flow', () => {
    const play = {
      ...edge(
        'plays_role',
        'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
        '22667a55-c54f-56d5-a518-5e0c4b24d730',
      ),
      flowKind: 'primary',
    };
    expect(validateJson(play)).toBe(true);
    expect(RelationshipASTSchema.parse(play)).toEqual(play);
  });
  it('rejects an inverted cardinality on a reference', () => {
    const document = model();
    document.relationships.push({
      ...edge(
        'references',
        '05d382d1-d743-5da3-8985-3f8277790a2c',
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      ),
      sourceCardinality: { min: 2, max: 1 },
    });
    expectIssue(document, 'relationship.cardinality');
  });
});

describe('references endpoints', () => {
  it.each([
    '46b48f6f-299f-52d9-ad14-0bf3e7ad8920',
    'c6e7bb36-c4fd-5986-ae85-8355c4dee6da',
    '52190296-b9b6-5036-a1cb-35c869bc98ef',
  ])('permits only local, unquantified Evidence references to %s', (role) => {
    const document = model();
    const reference = edge(
      'references',
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      role,
    );
    document.relationships.push(reference);
    expect(validate(document).issues).toEqual([]);
    for (const field of ['sourceCardinality', 'targetCardinality'] as const) {
      reference[field] = { min: 1, max: 1 };
      expectIssue(document, 'relationship.cardinality');
      delete reference[field];
    }
    reference.sourceRef = '42d11755-4444-59b1-b58b-9d3dc0e957f1';
    expectIssue(document, 'relationship.references.crossContext');
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: '0151f678-7d58-54de-aa51-4765f84d66f8',
      key: 'draft',
      name: 'Draft',
      label: '草稿',
      contextRef: undefined as never,
    });
    reference.sourceRef = '0151f678-7d58-54de-aa51-4765f84d66f8';
    expectIssue(document, 'entity.contextRef.missing');
  });

  it.each([
    '95232770-9aee-515f-aaef-2b64df229d8a',
    'd1a05da0-3a76-5036-bd46-4532ecee98e7',
  ])(
    'blocks references in either direction between a contract and %s',
    (target) => {
      const document = model();
      const contract = '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4';
      const reference = edge('references', contract, target);
      document.relationships.push(reference);
      expectIssue(document, 'relationship.references.crossContext');
      [reference.sourceRef, reference.targetRef] = [target, contract];
      expectIssue(document, 'relationship.references.endpoints');
    },
  );

  it('allows a proposal to sign distinct contracts and rejects repeated pairs', () => {
    const document = model();
    const signing = document.relationships.find(
      ({ kind }) => kind === 'signs',
    )!;
    document.relationships.push(
      edge('signs', signing.sourceRef, '42d11755-4444-59b1-b58b-9d3dc0e957f1'),
    );
    expect(validate(document).issues).toEqual([]);
    document.relationships.push({ ...signing, id: 'relation.duplicate' });
    expectIssue(document, 'relationship.signs.duplicate');
  });

  it('checks context ownership on both sides of a signing', () => {
    for (const end of ['sourceRef', 'targetRef'] as const) {
      const document = model();
      const signing = document.relationships.find(
        ({ kind }) => kind === 'signs',
      )!;
      requireEvidence(document, signing[end]).contextRef = catalogue;
      expectIssue(document, 'relationship.signs.crossContext');
    }
  });

  it('keeps supporting evidence available for fulfillment while isolating contract terms', () => {
    const document = model();
    const signing = document.relationships.find(
      ({ kind }) => kind === 'signs',
    )!;
    const proposal = requireEvidence(document, signing.sourceRef);
    const contract = requireEvidence(document, signing.targetRef);
    const approval = '0151f678-7d58-54de-aa51-4765f84d66f8';
    document.entities.push({
      ...proposal,
      kind: 'other_evidence',
      id: approval,
      key: 'evidence.approval',
      stage: 'proposal',
      attributes: standardTimes('other_evidence'),
    });
    const reference = edge(
      'references',
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      approval,
    );
    document.relationships.push(reference, {
      ...edge('references', approval, proposal.id),
      id: 'relation.audit',
    });
    expect(validate(document).issues).toEqual([]);
    reference.sourceRef = contract.id;
    expectIssue(document, 'relationship.references.crossContext');
    document.relationships.pop();
    document.relationships.pop();
    for (const entityRef of [approval, proposal.id, sourcing]) {
      contract.attributes![0]!.source = {
        kind: 'reference',
        entityRef,
        attribute: 'amount',
      };
      expectIssue(document, 'attribute.source');
    }
  });

  it.each([
    [
      'request.ghost',
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      'relationship.endpoint.unresolved',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      'relationship.self',
    ],
    [
      '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      '42d11755-4444-59b1-b58b-9d3dc0e957f1',
      'relationship.contractPair',
    ],
    [
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      'relationship.references.endpoints',
    ],
    [
      procurement,
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      'relationship.references.endpoints',
    ],
    [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      'relationship.references.endpoints',
    ],
    [
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      'relationship.references.endpoints',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      'relationship.references.endpoints',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      'f01916ea-c3a2-51fb-8918-d65f17272676',
      'relationship.references.crossContext',
    ],
    [
      '05d382d1-d743-5da3-8985-3f8277790a2c',
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      undefined,
    ],
    [
      '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      '0085166c-6073-5b8f-9d86-fbe31383b602',
      undefined,
    ],
    [
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      '42184d8a-978e-55a1-aedc-989bc36fcb5e',
      undefined,
    ],
  ] as const)('checks %s referencing %s', (source, target, code) => {
    const document = model();
    document.relationships.push(edge('references', source, target));
    if (code) expectIssue(document, code);
    else expect(validate(document).issues).toEqual([]);
  });

  it('requires Thing references to share a Domain Context', () => {
    const document = model();
    document.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'domain',
      id: '2da449be-a588-5bae-a003-e992e75c00de',
      key: 'context.catalogue',
      name: 'Catalogue',
      label: '目录',
    });
    requireParticipant(
      document,
      '42184d8a-978e-55a1-aedc-989bc36fcb5e',
    ).contextRef = '2da449be-a588-5bae-a003-e992e75c00de';
    document.relationships.push(
      edge(
        'references',
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
        '42184d8a-978e-55a1-aedc-989bc36fcb5e',
      ),
    );
    expectIssue(document, 'relationship.references.endpoints');
  });

  it('accepts a same-domain Party parent and evidence referencing that Party', () => {
    const document = model();
    requireParticipant(
      document,
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
    ).contextRef = catalogue;
    requireContext(document, catalogue).rootRefs = [
      'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
    ];
    document.relationships.push(
      edge(
        'references',
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
        'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
      ),
      {
        ...edge(
          'references',
          '05d382d1-d743-5da3-8985-3f8277790a2c',
          'c24c6de2-36a0-59cd-9dc1-a4871d5c3eec',
        ),
        id: 'relation.test.party',
      },
    );
    expect(validate(document).issues).toEqual([]);
  });

  it('reports ambiguous parents and cycles among non-root participants', () => {
    const document = model();
    document.relationships.push(
      edge(
        'references',
        '42184d8a-978e-55a1-aedc-989bc36fcb5e',
        'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      ),
      {
        ...edge(
          'references',
          '42184d8a-978e-55a1-aedc-989bc36fcb5e',
          'f0c1ec3c-e715-5604-a905-8cf86e86d629',
        ),
        id: 'relation.test.package',
      },
      {
        ...edge(
          'references',
          'f0c1ec3c-e715-5604-a905-8cf86e86d629',
          '42184d8a-978e-55a1-aedc-989bc36fcb5e',
        ),
        id: 'relation.test.batch',
      },
    );
    expectIssue(document, 'entity.domainHierarchy.ambiguousParent');
    expectIssue(document, 'entity.domainHierarchy.cycle');
    requireContext(document, catalogue).rootRefs = [
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
      '42184d8a-978e-55a1-aedc-989bc36fcb5e',
    ];
    expect(validate(document).issues).toEqual([]);
  });

  it('checks the responsible parties once both sides of a fulfillment pair are known', () => {
    const document = baseDocument();
    const confirmation = requireEvidence(
      document,
      '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    );
    const request = requireEvidence(
      document,
      '05d382d1-d743-5da3-8985-3f8277790a2c',
    );
    expect(validate(document).issues).toEqual([]);
    confirmation.responsibleRoleRef = request.responsibleRoleRef;
    expectIssue(document, 'relationship.fulfillment.sameResponsibleRole');
    for (const terminalRemedyKind of TerminalRemedyKindSchema.options) {
      const invalidRemedy = {
        ...edge('references', confirmation.id, request.id),
        flowKind: 'escalation',
        terminalRemedyKind,
      } as const;
      expect(
        validate({ ...document, relationships: [invalidRemedy] }).issues.map(
          (issue) => issue.code,
        ),
      ).toEqual(
        expect.arrayContaining([
          'relationship.references.endpoints',
          'relationship.fulfillment.sameResponsibleRole',
        ]),
      );
    }
    delete request.responsibleRoleRef;
    expectIssue(document, 'entity.responsibleRole.unresolved');
    delete confirmation.responsibleRoleRef;
    expectIssue(document, 'entity.responsibleRole.unresolved');
  });
});
