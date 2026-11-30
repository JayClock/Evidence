import { readdirSync, readFileSync } from 'node:fs';
import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '../../src/index.js';

const root = new URL(
  '../../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model/',
  import.meta.url,
);
const read = (file: URL) => JSON.parse(readFileSync(file, 'utf8'));
const sources = (tree: string) =>
  readdirSync(new URL(tree + '/', root))
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => read(new URL(`${tree}/${name}`, root)));
const model: DomainModelDocument = {
  manifest: read(new URL('model.json', root)),
  entities: sources('entities'),
  relationships: sources('relationships'),
  rules: sources('rules'),
  stories: sources('stories'),
};

describe('full-spectrum procurement golden model', () => {
  it('passes strict FM validation', () => {
    expect(strictValidateDomainModel(model).issues).toEqual([]);
  });

  it('covers all categories, kinds, capabilities, flows and CEL rule kinds', () => {
    expect(new Set(model.entities.map((e) => e.category))).toEqual(
      new Set(['context', 'participant', 'role', 'evidence']),
    );
    for (const [category, kinds] of Object.entries({
      context: ['pre_contract', 'contract', 'domain'],
      participant: ['party', 'thing'],
      role: ['party', 'domain', 'third_party', 'context', 'evidence'],
      evidence: [
        'rfp',
        'proposal',
        'contract',
        'fulfillment_request',
        'fulfillment_confirmation',
        'other_evidence',
      ],
    }))
      expect(
        new Set(
          model.entities
            .filter((e) => e.category === category)
            .map((e) => e.kind),
        ),
      ).toEqual(new Set(kinds));
    expect(
      new Set(
        model.entities.flatMap((e) =>
          e.category === 'participant' && e.domainRole ? [e.domainRole] : [],
        ),
      ),
    ).toEqual(new Set(['calculator', 'checker']));
    expect(new Set(model.relationships.map((r) => r.kind))).toEqual(
      new Set(['plays_role', 'references']),
    );
    expect(
      new Set(
        model.relationships.flatMap((r) => (r.flowKind ? [r.flowKind] : [])),
      ),
    ).toEqual(new Set(['primary', 'breach_compensation', 'escalation']));
    expect(new Set(model.rules.map((r) => r.kind))).toEqual(
      new Set([
        'eligibility',
        'precondition',
        'derivation',
        'invariant',
        'breach',
        'completion',
      ]),
    );
    const attributes = model.entities.flatMap((e) => e.attributes ?? []);
    for (const type of [
      'timestamp',
      'money',
      'decimal',
      'int',
      'string',
      'bool',
    ])
      expect(attributes.some((a) => a.valueType === type)).toBe(true);
    expect(attributes.every((a) => Boolean(a.meaning))).toBe(true);
    expect(
      model.entities.some(
        (e) => e.category === 'context' && e.parentContextRef,
      ),
    ).toBe(true);
    const plays = model.relationships.filter((r) => r.kind === 'plays_role');
    expect(plays).toHaveLength(7);
    expect(plays.some((r) => r.targetRef === 'role-technical-inspector')).toBe(
      false,
    );
    expect(
      plays.every((r) => !r.sourceCardinality && !r.targetCardinality),
    ).toBe(true);
    const boundaryRoles = new Set(
      model.entities
        .filter(
          (e) =>
            e.category === 'role' &&
            ['domain', 'third_party', 'context'].includes(e.kind),
        )
        .map((e) => e.id),
    );
    const references = model.relationships.filter(
      (r) => r.kind === 'references',
    );
    const associations = references.filter((r) =>
      boundaryRoles.has(r.targetRef),
    );
    expect(new Set(associations.map((r) => r.targetRef))).toEqual(
      boundaryRoles,
    );
    expect(
      associations.every((r) => !r.sourceCardinality && !r.targetCardinality),
    ).toBe(true);
    expect(
      references
        .filter((r) => !boundaryRoles.has(r.targetRef))
        .every((r) => r.sourceCardinality && r.targetCardinality),
    ).toBe(true);
    expect(references).toContainEqual(
      expect.objectContaining({
        sourceRef: 'doc-procurement-contract',
        targetRef: 'doc-sourcing-rfp',
      }),
    );
  });
});
