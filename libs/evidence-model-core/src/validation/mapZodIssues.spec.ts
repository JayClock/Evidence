import { describe, expect, it } from 'vitest';
import {
  DomainModelDocumentSchema,
  strictValidateDomainModel,
  type ValidationCode,
} from '../index.js';
import { EntityASTSchema, type DomainModelDocument } from '@evidence/schema';
import {
  cloneDocument,
  loadFixtureModel,
  requireEntity,
  requireEvidence,
} from '../../tests/support/fixtures.js';

const base = () => cloneDocument(loadFixtureModel());
const first = <T>(items: readonly T[]): T => {
  const [item] = items;
  if (item === undefined) throw new Error('expected a fixture item');
  return item;
};
const raw = (value: unknown) => value as Record<string, unknown>;
const entity = (doc: DomainModelDocument) =>
  raw(requireEvidence(doc, '05d382d1-d743-5da3-8985-3f8277790a2c'));

const cases: [string, ValidationCode, (doc: DomainModelDocument) => void][] = [
  [
    'missing entity discriminator',
    'collection.item',
    (d) => {
      delete entity(d).type;
    },
  ],
  [
    'malformed collection item',
    'collection.item',
    (d) => {
      raw(d).entities = [null];
    },
  ],
  [
    'malformed relationship id',
    'id.invalid',
    (d) => {
      raw(d.relationships[0]).id = 123;
    },
  ],
  [
    'malformed rule id',
    'id.invalid',
    (d) => {
      raw(d.rules[0]).id = 'NOT VALID';
    },
  ],
  [
    'non-context target',
    'entity.contextRef.notContext',
    (d) => {
      entity(d).contextRef = '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634';
    },
  ],
  [
    'unknown context',
    'entity.contextRef.unresolved',
    (d) => {
      entity(d).contextRef = 'context.ghost';
    },
  ],
  [
    'unknown root',
    'relationship.endpoint.unresolved',
    (d) => {
      raw(requireEntity(d, 'f1ce3090-1166-55d6-ab37-36bcecda11bd')).rootRefs = [
        'thing.ghost',
      ];
    },
  ],
  [
    'unknown responsible role',
    'entity.responsibleRole.unresolved',
    (d) => {
      entity(d).responsibleRoleRef = '89f48eae-6dca-5d23-a96f-229fbd56c693';
    },
  ],
  [
    'foreign responsible role',
    'entity.responsibleRole.foreign',
    (d) => {
      entity(d).responsibleRoleRef = '60634e6a-d225-5aea-a71b-b25b6a6e7f63';
    },
  ],
  [
    'asynchronous acceptance on a confirmation',
    'entity.shape',
    (d) => {
      raw(
        requireEvidence(d, '3625d3a3-dedc-5dee-86b0-05af5d63dac2'),
      ).asyncAcceptance = true;
    },
  ],
  [
    'unknown contract role',
    'entity.roleRefs.unresolved',
    (d) => {
      raw(requireEntity(d, '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4')).roleRefs = [
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
        '89f48eae-6dca-5d23-a96f-229fbd56c693',
      ];
    },
  ],
  [
    'invalid cardinality shape',
    'relationship.cardinality',
    (d) => {
      raw(d.relationships[0]).sourceCardinality = { min: 0, max: 0 };
    },
  ],
  [
    'unknown relationship field',
    'entity.unknownField',
    (d) => {
      raw(d.relationships[0]).extra = true;
    },
  ],
  [
    'unknown rule field',
    'entity.unknownField',
    (d) => {
      raw(d.rules[0]).extra = true;
    },
  ],
  [
    'malformed rule target',
    'rule.target.unresolved',
    (d) => {
      const rule = raw(d.rules[0]);
      rule.kind = 'derivation';
      delete rule.trigger;
      rule.target = { attribute: 'x' };
    },
  ],
  [
    'unknown trigger event',
    'rule.trigger.invalidEvent',
    (d) => {
      raw(d.rules[0]).trigger = {
        event: 'timer',
        subjectRef: d.entities[0]!.id,
      };
    },
  ],
  [
    'missing result type',
    'rule.resultType',
    (d) => {
      delete raw(d.rules[0]).resultType;
    },
  ],
  [
    'invalid CEL alias',
    'rule.shape',
    (d) => {
      first(d.rules).bindings['not-a-variable'] = { type: 'bool' };
    },
  ],
  [
    'empty attribute label',
    'attribute.shape',
    (d) => {
      first(
        requireEvidence(d, '05d382d1-d743-5da3-8985-3f8277790a2c').attributes ??
          [],
      ).label = '';
    },
  ],
];

describe('Zod pipeline and diagnostic contract', () => {
  it.each(cases)('preserves the code for %s', (_name, code, mutate) => {
    const doc = base();
    mutate(doc);
    expect(strictValidateDomainModel(doc)).toMatchObject({
      valid: false,
      issues: expect.arrayContaining([expect.objectContaining({ code })]),
    });
  });

  it('exposes graph checks from the public schema, not only the validation wrapper', () => {
    const doc = base();
    entity(doc).responsibleRoleRef = '89f48eae-6dca-5d23-a96f-229fbd56c693';
    const parsed = DomainModelDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(false);
    if (!parsed.success)
      expect(parsed.error.issues).toContainEqual(
        expect.objectContaining({
          code: 'custom',
          params: expect.objectContaining({
            validationCode: 'entity.responsibleRole.unresolved',
          }),
        }),
      );
  });

  it('does not silently default missing fields or strip unsupported fields', () => {
    expect(
      EntityASTSchema.safeParse({
        id: '450aea21-f2cb-5e2d-adbf-136b191c7ed4',
        category: 'participant',
        kind: 'party',
        name: 'Test',
        label: '测试',
      }).success,
    ).toBe(false);
    const doc = base();
    raw(doc).extra = true;
    expect(DomainModelDocumentSchema.safeParse(doc).success).toBe(false);
    expect(strictValidateDomainModel({ ...doc, rules: undefined }).valid).toBe(
      false,
    );
  });

  it('preserves array positions and object identity in syntax and graph diagnostics', () => {
    const doc = base();
    const position = doc.entities.findIndex(
      (item) => item.id === '05d382d1-d743-5da3-8985-3f8277790a2c',
    );
    entity(doc).responsibleRoleRef = '89f48eae-6dca-5d23-a96f-229fbd56c693';
    expect(strictValidateDomainModel(doc).issues).toContainEqual(
      expect.objectContaining({
        path: `entities[${position}].responsibleRoleRef`,
        objectId: '05d382d1-d743-5da3-8985-3f8277790a2c',
      }),
    );
    first(
      requireEvidence(doc, '05d382d1-d743-5da3-8985-3f8277790a2c').attributes ??
        [],
    ).label = '';
    expect(strictValidateDomainModel(doc).issues).toContainEqual(
      expect.objectContaining({
        code: 'attribute.shape',
        path: `entities[${position}].attributes[0].label`,
        objectId: '05d382d1-d743-5da3-8985-3f8277790a2c',
      }),
    );
  });

  it('accepts model notes but rejects an outer envelope or arbitrary extras', () => {
    const doc = { ...base(), readme: 'Model notes' };
    expect(DomainModelDocumentSchema.safeParse(doc).success).toBe(true);
    expect(
      strictValidateDomainModel({
        ...doc,
        type: 'fm_bundle',
      }).valid,
    ).toBe(false);
    expect(strictValidateDomainModel({ ...doc, readme: 42 }).valid).toBe(false);
    expect(strictValidateDomainModel({ ...doc, typo: true }).valid).toBe(false);
  });

  it('checks global ID collisions between all three collections', () => {
    const doc = base();
    first(doc.rules).id = first(doc.relationships).id;
    expect(strictValidateDomainModel(doc).issues).toContainEqual(
      expect.objectContaining({ code: 'id.duplicate', path: 'rules[0].id' }),
    );
  });

  it('collects independent graph failures without mutating the source', () => {
    const doc = base();
    entity(doc).responsibleRoleRef = '89f48eae-6dca-5d23-a96f-229fbd56c693';
    first(doc.relationships).sourceRef = 'party.ghost';
    const snapshot = structuredClone(doc);
    const codes = strictValidateDomainModel(doc).issues.map(
      (issue) => issue.code,
    );
    expect(codes).toEqual(
      expect.arrayContaining([
        'entity.responsibleRole.unresolved',
        'relationship.endpoint.unresolved',
      ]),
    );
    expect(doc).toEqual(snapshot);
  });
});
