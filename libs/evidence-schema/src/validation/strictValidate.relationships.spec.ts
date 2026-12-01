import { describe, expect, it } from 'vitest';
import { RelationshipASTSchema, type RelationshipAST } from '../index.js';
import {
  requireContext,
  requireEvidence,
  requireParticipant,
} from '../../tests/support/fixtures.js';
import {
  baseDocument,
  expectIssue,
  publishedSchema,
  validate,
} from '../../tests/support/strictValidation.js';

const procurement = 'context.product-procurement';
const catalogue = 'context.product-catalog';
const sourcing = 'context.product-sourcing';
const payment = 'context.wechat-payment';
const model = () => {
  const document = baseDocument();
  for (const [kind, name, label] of [
    ['context', 'Payment Service', '支付服务'],
    ['domain', 'Price Assessment', '价格评估'],
    ['third_party', 'Auditor', '审计员'],
  ] as const) {
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind,
      contextRef: procurement,
      id: `role.${kind.replace('_', '-')}`,
      name,
      label,
    });
  }
  for (const [id, name, label] of [
    ['thing.batch', 'Batch', '批次'],
    ['thing.package', 'Package', '包装'],
  ]) {
    document.entities.push({
      type: 'entity',
      id,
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
  it.each(['role.domain', 'role.third-party'])(
    'forbids every entity category from playing %s',
    (targetRef) => {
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
    },
  );

  it.each([
    ['party.buyer-agent', 'role.seller', undefined],
    [
      'party.buyer-agent',
      'role.third-party',
      'relationship.playsRole.endpoints',
    ],
    ['role.seller', 'role.buyer', 'relationship.playsRole.endpoints'],
    [payment, 'role.context', undefined],
    [procurement, 'role.context', 'relationship.playsRole.endpoints'],
    [catalogue, 'role.context', 'relationship.playsRole.endpoints'],
    [sourcing, 'role.context', 'relationship.playsRole.endpoints'],
    ['contract.wechat-payment', 'role.payment-proof', undefined],
    ['role.context', 'role.payment-proof', undefined],
    ['role.domain', 'role.payment-proof', 'relationship.playsRole.endpoints'],
    [
      'confirmation.payment',
      'role.payment-proof',
      'relationship.playsRole.endpoints',
    ],
    [
      'request.wechat-payment',
      'role.payment-proof',
      'relationship.playsRole.momentOnly',
    ],
    [
      'proposal.product-quotation',
      'role.payment-proof',
      'relationship.playsRole.momentOnly',
    ],
    ['thing.product', 'role.domain', 'relationship.playsRole.endpoints'],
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
      id: 'role.external',
      name: 'External',
      label: '外部业务',
      contextRef: payment,
    });
    document.relationships.push(
      edge('plays_role', 'role.external', 'role.payment-proof'),
    );
    expectIssue(document, 'relationship.playsRole.endpoints');
  });

  it('identifies the repeated edge even when its id and label differ', () => {
    const document = model();
    document.relationships.push(
      edge('plays_role', 'party.buyer-agent', 'role.buyer'),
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
      ...edge('plays_role', 'party.buyer-agent', 'role.seller'),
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
      ...edge('references', 'request.payment', 'thing.product'),
      [field]: value,
    };
    expect(RelationshipASTSchema.safeParse(ref).success).toBe(true);
    expect(validateJson(ref)).toBe(true);
  });
  it('accepts an explicit primary plays_role flow', () => {
    const play = {
      ...edge('plays_role', 'party.buyer-agent', 'role.seller'),
      flowKind: 'primary',
    };
    expect(validateJson(play)).toBe(true);
    expect(RelationshipASTSchema.parse(play)).toEqual(play);
  });
  it('rejects an inverted cardinality on a reference', () => {
    const document = model();
    document.relationships.push({
      ...edge('references', 'request.payment', 'thing.product'),
      sourceCardinality: { min: 2, max: 1 },
    });
    expectIssue(document, 'relationship.cardinality');
  });
});

describe('references endpoints', () => {
  it.each(['role.domain', 'role.third-party', 'role.context'])(
    'permits only local, unquantified Evidence references to %s',
    (role) => {
      const document = model();
      const reference = edge('references', 'request.payment', role);
      document.relationships.push(reference);
      expect(validate(document).issues).toEqual([]);
      for (const field of ['sourceCardinality', 'targetCardinality'] as const) {
        reference[field] = { min: 1, max: 1 };
        expectIssue(document, 'relationship.cardinality');
        delete reference[field];
      }
      reference.sourceRef = 'contract.wechat-payment';
      expectIssue(document, 'relationship.references.crossContext');
      document.entities.push({
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'draft',
        name: 'Draft',
        label: '草稿',
      });
      reference.sourceRef = 'draft';
      expectIssue(document, 'relationship.references.crossContext');
    },
  );

  it.each(['rfp.product-inquiry', 'proposal.product-quotation'])(
    'traces a contract back to %s only through its own signing channel',
    (target) => {
      const document = model();
      const reference = edge(
        'references',
        'contract.product-procurement',
        target,
      );
      document.relationships.push(reference);
      expect(validate(document).issues).toEqual([]);
      const channel = requireContext(document, sourcing);
      for (const parent of [undefined, payment]) {
        channel.parentContextRef = parent;
        expect(validate(document).issues).toContainEqual(
          expect.objectContaining({
            code: 'relationship.references.crossContext',
            objectId: reference.id,
          }),
        );
      }
    },
  );

  it.each([
    ['request.ghost', 'thing.product', 'relationship.endpoint.unresolved'],
    ['request.payment', 'request.payment', 'relationship.self'],
    [
      'contract.product-procurement',
      'contract.wechat-payment',
      'relationship.contractPair',
    ],
    ['role.buyer', 'request.payment', 'relationship.references.endpoints'],
    [procurement, 'role.payment-proof', 'relationship.references.endpoints'],
    ['party.buyer-agent', 'thing.product', 'relationship.references.endpoints'],
    ['thing.product', 'request.payment', 'relationship.references.endpoints'],
    ['request.payment', 'role.buyer', 'relationship.references.endpoints'],
    [
      'request.payment',
      'request.wechat-payment',
      'relationship.references.crossContext',
    ],
    ['request.payment', 'thing.product', undefined],
    ['confirmation.payment', 'role.payment-proof', undefined],
    ['thing.product', 'thing.batch', undefined],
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
      id: 'context.catalogue',
      name: 'Catalogue',
      label: '目录',
    });
    requireParticipant(document, 'thing.batch').contextRef =
      'context.catalogue';
    document.relationships.push(
      edge('references', 'thing.product', 'thing.batch'),
    );
    expectIssue(document, 'relationship.references.endpoints');
  });

  it('accepts a same-domain Party parent and evidence referencing that Party', () => {
    const document = model();
    requireParticipant(document, 'party.buyer-agent').contextRef = catalogue;
    requireContext(document, catalogue).rootRefs = ['party.buyer-agent'];
    document.relationships.push(
      edge('references', 'thing.product', 'party.buyer-agent'),
      {
        ...edge('references', 'request.payment', 'party.buyer-agent'),
        id: 'relation.test.party',
      },
    );
    expect(validate(document).issues).toEqual([]);
  });

  it('reports ambiguous parents and cycles among non-root participants', () => {
    const document = model();
    document.relationships.push(
      edge('references', 'thing.batch', 'thing.product'),
      {
        ...edge('references', 'thing.batch', 'thing.package'),
        id: 'relation.test.package',
      },
      {
        ...edge('references', 'thing.package', 'thing.batch'),
        id: 'relation.test.batch',
      },
    );
    expectIssue(document, 'entity.domainHierarchy.ambiguousParent');
    expectIssue(document, 'entity.domainHierarchy.cycle');
    requireContext(document, catalogue).rootRefs = [
      'thing.product',
      'thing.batch',
    ];
    expect(validate(document).issues).toEqual([]);
  });

  it('checks the responsible parties once both sides of a fulfillment pair are known', () => {
    const document = baseDocument();
    const confirmation = requireEvidence(document, 'confirmation.payment');
    const request = requireEvidence(document, 'request.payment');
    expect(validate(document).issues).toEqual([]);
    confirmation.responsibleRoleRef = request.responsibleRoleRef;
    expectIssue(document, 'relationship.fulfillment.sameResponsibleRole');
    const invalidRemedy = {
      ...edge('references', confirmation.id, request.id),
      flowKind: 'escalation',
      terminalRemedyKind: 'lawsuit',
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
    delete request.responsibleRoleRef;
    expect(validate(document).issues).toEqual([]);
    delete confirmation.responsibleRoleRef;
    expect(validate(document).issues).toEqual([]);
  });
});
