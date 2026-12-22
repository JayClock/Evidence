import { describe, expect, it } from 'vitest';

import {
  MODEL_NON_SOURCE_TREES,
  modelSourcePaths,
  parseModelSourceFiles,
  serializeDomainModel,
  stringifyModelJson,
} from '../index.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';

/** Parsing follows file order, so compare collections as id-sorted sets. */
const canonical = (document: ReturnType<typeof createProcurementModel>) => ({
  ...document,
  entities: [...document.entities].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
  relationships: [...document.relationships].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
  rules: [...document.rules].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
});

describe('modelSourcePaths', () => {
  it('names entity, relationship and rule files from their identity', () => {
    const model = createProcurementModel();
    const paths = modelSourcePaths([
      ...model.entities,
      ...model.relationships,
      ...model.rules,
    ]);

    expect(paths.get('bec92c11-2455-5e8f-a8c0-07e6e3759259')).toBe(
      'entities/evidence-contract--procurement.json',
    );
    expect(paths.get('60db6e9d-fb72-5844-a565-ecfdfeabe61b')).toBe(
      'entities/role-party--buyer.json',
    );
    expect(paths.get('e4a0b7ea-fa3d-5340-a4f8-70167c8f9337')).toBe(
      'entities/participant-thing--product.json',
    );
    expect(paths.get('relation.request-references-contract')).toBe(
      'relationships/relation--request-references-contract.json',
    );
    expect(paths.get('rule.payment-completed')).toBe(
      'rules/rule--payment-completed.json',
    );
  });

  it('disambiguates colliding slugs deterministically', () => {
    const base = createProcurementModel();
    const template = base.entities.find(
      (entity) => entity.id === 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    )!;
    const paths = modelSourcePaths([
      {
        ...template,
        id: '736618e5-a218-5a22-ad61-4dda16a34fa0',
        key: 'thing.a-b',
      },
      {
        ...template,
        id: '084f6dc2-2a01-5bfb-ae3c-082fc906aa41',
        key: 'thing.a.b',
      },
    ]);

    expect(paths.get('736618e5-a218-5a22-ad61-4dda16a34fa0')).toBe(
      'entities/participant-thing--a-b.json',
    );
    expect(paths.get('084f6dc2-2a01-5bfb-ae3c-082fc906aa41')).toBe(
      'entities/participant-thing--a-b-2.json',
    );
    expect(
      modelSourcePaths([
        {
          ...template,
          id: '084f6dc2-2a01-5bfb-ae3c-082fc906aa41',
          key: 'thing.a.b',
        },
        {
          ...template,
          id: '736618e5-a218-5a22-ad61-4dda16a34fa0',
          key: 'thing.a-b',
        },
      ]).get('736618e5-a218-5a22-ad61-4dda16a34fa0'),
    ).toBe('entities/participant-thing--a-b.json');
  });
});

describe('stringifyModelJson', () => {
  it('writes two-space JSON with a trailing newline', () => {
    expect(stringifyModelJson({ b: 1, a: 2 })).toBe(
      '{\n  "b": 1,\n  "a": 2\n}\n',
    );
  });

  it('sorts keys only when asked', () => {
    expect(
      stringifyModelJson({ b: 1, a: { d: 1, c: 2 } }, { sortKeys: true }),
    ).toBe('{\n  "a": {\n    "c": 2,\n    "d": 1\n  },\n  "b": 1\n}\n');
  });
});

describe('serializeDomainModel', () => {
  it('writes the manifest first, then the three source trees', () => {
    const model = createProcurementModel();
    const files = serializeDomainModel(model);
    const relationshipsStart = 1 + model.entities.length;
    const rulesStart = relationshipsStart + model.relationships.length;
    const paths = files.map((file) => file.path);

    expect(paths[0]).toBe('model.json');
    expect(
      paths
        .slice(1, relationshipsStart)
        .every((path) => path.startsWith('entities/')),
    ).toBe(true);
    expect(paths.slice(1, relationshipsStart)).toEqual(
      [...paths.slice(1, relationshipsStart)].sort(),
    );
    expect(
      paths
        .slice(relationshipsStart, rulesStart)
        .every((path) => path.startsWith('relationships/')),
    ).toBe(true);
    expect(paths.slice(rulesStart)).toEqual([
      'rules/rule--contract-total.json',
      'rules/rule--payment-completed.json',
    ]);
  });

  it('is deterministic and newline terminated', () => {
    const model = createProcurementModel();
    const first = serializeDomainModel(model);
    const second = serializeDomainModel(structuredClone(model));

    expect(first).toEqual(second);
    expect(first.every((file) => file.content.endsWith('\n'))).toBe(true);
  });
});

describe('parseModelSourceFiles', () => {
  it.each([false, true])(
    'locates retired fields in a custom story file with validate=%s',
    (validate) => {
      const story = createPaymentStory();
      const path = 'stories/custom-name.json';
      const request = { ...story.steps[1]!, observations: [] };
      const legacy = { ...story, steps: story.steps.with(1, request) };
      const files = [
        ...serializeDomainModel(createProcurementModel()),
        { path, content: JSON.stringify(legacy) },
      ];
      expect(parseModelSourceFiles(files, { validate }).issues).toEqual([
        {
          path,
          code: 'story.shape',
          message: expect.stringMatching(
            /steps\[1\]\.observations.*request.*downstream tests.*remove observations/,
          ),
        },
      ]);
    },
  );

  it('round-trips a story with HTTP assertions and diagnoses unrecognized manifest fields', () => {
    const model = createProcurementModel();
    model.stories.push({
      type: 'story',
      id: 'payment',
      title: '付款',
      kind: 'primary',
      primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      steps: [
        {
          id: 'pay',
          sequence: 1,
          actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          activity: '申请',
          workObjectRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
          asOf: '2026-03-31T10:00:00Z',
          basedOn: [],
          values: {
            expired_at: '2026-04-01T10:00:00Z',
            requested_minor_units: 100,
          },
          expect: { '$.requested_minor_units': 100 },
        },
      ],
    });
    const files = serializeDomainModel(model);
    expect(files.at(-1)?.path).toBe('stories/story--payment.json');
    expect(parseModelSourceFiles(files, { validate: true }).issues).toEqual([]);
    expect(parseModelSourceFiles(files).document.stories).toEqual(
      model.stories,
    );
    model.journeys.push({
      type: 'journey',
      id: 'checkout',
      title: '支付旅程',
      rootStoryId: 'payment',
      prerequisiteBindings: [],
      roleBindings: [],
    });
    const composed = serializeDomainModel(model);
    expect(composed.at(-1)?.path).toBe('journeys/journey--checkout.json');
    expect(parseModelSourceFiles(composed, { validate: true })).toMatchObject({
      issues: [],
      document: { journeys: model.journeys },
    });
    files[0]!.content = JSON.stringify({
      ...model.manifest,
      version: '1.0.0',
    });
    expect(parseModelSourceFiles(files).issues).toEqual([
      { path: 'model.json', message: 'Unrecognized key: "version"' },
    ]);
  });

  it('round-trips a serialized model', () => {
    const model = createProcurementModel();
    const parsed = parseModelSourceFiles(serializeDomainModel(model));

    expect(parsed.issues).toEqual([]);
    expect(canonical(parsed.document)).toEqual(canonical(model));
  });

  it('reports malformed JSON without throwing', () => {
    const parsed = parseModelSourceFiles([
      ...serializeDomainModel(createProcurementModel()),
      { path: 'entities/broken.json', content: '{ nope' },
    ]);

    expect(parsed.issues.map((issue) => issue.path)).toContain(
      'entities/broken.json',
    );
    expect(parsed.document.entities.length).toBeGreaterThan(0);
  });

  it('reports a missing manifest', () => {
    const parsed = parseModelSourceFiles([]);

    expect(parsed.issues.map((issue) => issue.message)).toEqual([
      'model.json is required at the model root.',
    ]);
  });

  it('reports duplicate ids and unsupported document types', () => {
    const model = createProcurementModel();
    const files = serializeDomainModel(model);

    const parsed = parseModelSourceFiles([
      ...files,
      { path: 'entities/duplicate.json', content: files[1]!.content },
      {
        path: 'rules/other.json',
        content: '{"type":"scenario","id":"scenario.x"}',
      },
    ]);

    expect(parsed.issues.map((issue) => issue.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          `duplicate id '${JSON.parse(files[1]!.content).id}'`,
        ),
        expect.stringContaining('unsupported document type "scenario"'),
      ]),
    );
  });

  it('checks entity identity even without full document validation', () => {
    const files = serializeDomainModel(createProcurementModel());
    const entity = JSON.parse(files[1]!.content);
    const { issues } = parseModelSourceFiles([
      ...files,
      {
        path: 'entities/duplicate-key.json',
        content: JSON.stringify({
          ...entity,
          id: '01234567-0000-5000-8000-000000000000',
        }),
      },
      {
        path: 'entities/invalid-id.json',
        content: JSON.stringify({
          ...entity,
          id: 'legacy.entity',
          key: 'example.other',
        }),
      },
      {
        path: 'entities/missing-key.json',
        content: JSON.stringify({
          ...entity,
          id: '01234567-0000-5000-8000-000000000001',
          key: undefined,
        }),
      },
    ]);
    expect(issues.map(({ path, code }) => [path, code])).toEqual([
      ['entities/duplicate-key.json', 'key.duplicate'],
      ['entities/invalid-id.json', 'id.invalid'],
      ['entities/missing-key.json', 'entity.shape'],
    ]);
  });

  it('ignores non-source trees and non-JSON files', () => {
    const model = createProcurementModel();
    const files = serializeDomainModel(model);
    const parsed = parseModelSourceFiles([
      ...files,
      {
        path: 'generated/scenario--x.json',
        content: '{"type":"scenario","id":"scenario.x"}',
      },
      { path: 'entities/notes.md', content: '# notes' },
      { path: '.hidden/secret.json', content: '{}' },
    ]);

    expect(parsed.issues).toEqual([]);
    expect(canonical(parsed.document)).toEqual(canonical(model));
    expect(MODEL_NON_SOURCE_TREES).not.toContain('validation');
  });

  it('can run the static FM checks inline', () => {
    const model = createProcurementModel();

    model.entities = model.entities.filter(
      (entity) => entity.id !== '186b3e07-8be8-5cea-ad93-f899c416d066',
    );

    const parsed = parseModelSourceFiles(serializeDomainModel(model), {
      validate: true,
    });

    expect(parsed.issues.map((issue) => issue.code)).toContain(
      'relationship.endpoint.unresolved',
    );
  });
});
