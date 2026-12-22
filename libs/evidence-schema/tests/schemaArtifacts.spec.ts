import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import {
  DomainJourneyASTSchema,
  DomainStoryASTSchema,
  EntityASTSchema,
} from '../src/index.js';
import { generateSchemaArtifacts } from '../src/schemaArtifacts.js';
import { loadFixtureModel } from './support/fixtures.js';

const readSchema = (file: string) =>
  readFileSync(new URL(`../schemas/${file}`, import.meta.url), 'utf8');
const schemaId = (name: string) =>
  `https://jayclock.dev/fm/${name}.schema.json`;
const artifacts = generateSchemaArtifacts();
const ajv = new Ajv2020({ strict: false, validateFormats: false });
for (const file of Object.keys(artifacts))
  ajv.addSchema(JSON.parse(readSchema(file)));

const document = loadFixtureModel();
const [entity] = document.entities;
if (!entity) throw new Error('expected a fixture entity');
const validatorFor = (name: string) => ajv.compile({ $ref: schemaId(name) });
const step = {
  id: 'step',
  sequence: 1,
  actorRef: entity.id,
  workObjectRef: entity.id,
  activity: '签署',
  asOf: '2026-01-15T09:30:00+08:00',
  values: { date: '2026-01-15', items: [1, { name: 'example' }] },
};
const story = {
  type: 'story',
  id: 'story.example',
  title: 'Example',
  kind: 'primary',
  primaryContextRef: entity.id,
  steps: [step],
};

describe('published FM JSON Schemas', () => {
  it.each(Object.entries(artifacts))(
    'keeps %s in sync with Zod',
    (file, generated) => {
      expect(readSchema(file)).toBe(generated);
    },
  );

  it('limits development products to distinct targets in the workspace schema', () => {
    const validate = validatorFor('workspace-config');
    expect(validate({})).toBe(true);
    expect(
      validate({
        delivery: {
          development: { types: ['typescript'], mock: ['msw', 'http'] },
        },
      }),
    ).toBe(true);
    for (const development of [
      { types: ['typescript', 'typescript'] },
      { mock: ['http', 'http'] },
      { mock: ['other'] },
      { types: ['msw'] },
      { service: true },
    ]) {
      expect(validate({ delivery: { development } })).toBe(false);
    }
  });

  it('validates a compiled snapshot using the released component schema IDs', () => {
    const validate = validatorFor('compiled-model');
    const { manifest: model, ...collections } = document;
    expect(
      validate({
        model,
        ...collections,
        stories: [story],
      }),
    ).toBe(true);
    expect(
      validate({
        model,
        ...collections,
        rules: [
          {
            ...collections.rules[0],
            bindings: { 'invalid alias': { type: 'int' } },
          },
        ],
      }),
    ).toBe(false);
  });

  it('accepts only the simplified attribute source kinds in both schema formats', () => {
    const validate = validatorFor('entity');
    const request = document.entities.find(
      ({ category, kind }) =>
        category === 'evidence' && kind === 'fulfillment_request',
    )!;
    const upstreamField = { entityRef: entity.id, attribute: 'amount' };
    for (const [source, valid] of [
      [{ kind: 'fact' }, true],
      [{ kind: 'reference', ...upstreamField }, true],
      [
        {
          kind: 'capability-output',
          roleRef: entity.id,
          operation: 'price',
          output: 'amount',
        },
        true,
      ],
      [{ kind: 'request-input' }, false],
      [{ kind: 'result-fact' }, false],
      [{ kind: 'contract-term', ...upstreamField }, false],
      [{ kind: 'domain-source', ...upstreamField }, false],
      [{ kind: 'preceding-evidence', ...upstreamField }, false],
      [{ kind: 'fact', ...upstreamField }, false],
      [{ kind: 'reference' }, false],
    ] as const) {
      const input = {
        ...request,
        attributes: [
          ...('attributes' in request ? (request.attributes ?? []) : []),
          {
            name: 'amount',
            label: 'Amount',
            meaning: 'Requested amount',
            valueType: 'money',
            required: false,
            source,
          },
        ],
      };
      expect(validate(input), source.kind).toBe(valid);
      expect(EntityASTSchema.safeParse(input).success, source.kind).toBe(valid);
    }
  });

  it('publishes business-only counterexamples on rejecting rules', () => {
    const validate = validatorFor('rule');
    const example = {
      id: 'missing',
      title: 'No evidence',
      storyId: story.id,
      atStepId: step.id,
    };
    const guard = document.rules.find(({ kind }) => kind === 'precondition');
    const completion = document.rules.find(({ kind }) => kind === 'completion');
    expect(validate({ ...guard, counterexamples: [example] })).toBe(true);
    expect(validate({ ...completion, counterexamples: [example] })).toBe(false);
    for (const extra of [
      { expectedStatus: 409 },
      { expect: { '$.status': 409 } },
      { expect: { '$.code': 'guard.rejected' } },
      { expect: { '$.failedRuleRef': guard!.id } },
      { expect: { '$["status"]': 409 } },
      { expect: { "$['code']": 'guard.rejected' } },
      { expect: { '$["failedRuleRef"]': guard!.id } },
      { expect: { code: 'guard.rejected' } },
    ])
      expect(
        validate({ ...guard, counterexamples: [{ ...example, ...extra }] }),
      ).toBe(false);
  });

  it('preserves story input defaults and story dependency and JSONPath constraints', () => {
    const validate = validatorFor('story');
    const withStep = (override: object) => ({
      ...story,
      steps: [{ ...step, ...override }],
    });
    expect(validate(withStep({ expect: { '$.items[0]': 1 } }))).toBe(true);
    expect(validate(withStep({ expect: { items: 1 } }))).toBe(false);
    expect(validate(withStep({ values: [] }))).toBe(false);
    expect(validate(withStep({ inputs: {} }))).toBe(false);
    expect(validate(withStep({ observations: [] }))).toBe(false);
    expect(validate(withStep({ inputs: {}, expectedStatus: 422 }))).toBe(false);
    expect(validate(withStep({ asOf: '2026-01-15T09:30Z' }))).toBe(false);
    expect(validate({ ...story, kind: 'breach_branch' })).toBe(false);
  });

  it('keeps rehearsal options exclusive to journey bindings in both schema formats', () => {
    const validateJourney = validatorFor('journey');
    const validateStory = validatorFor('story');
    const journey = {
      type: 'journey',
      id: 'checkout',
      title: 'Checkout',
      rootStoryId: story.id,
    };
    const instanceOverrides = {
      label: 'Buyer',
      timeShift: '+P2D',
      steps: { step: { asOf: step.asOf } },
    };
    const prerequisite = { storyId: 'payment', alias: 'bill' };
    for (const valid of [true, false]) {
      const source = {
        ...story,
        prerequisites: [
          valid ? prerequisite : { ...prerequisite, instanceOverrides },
        ],
      };
      expect(validateStory(source)).toBe(valid);
      expect(DomainStoryASTSchema.safeParse(source).success).toBe(valid);
    }
    expect(DomainJourneyASTSchema.parse(journey).prerequisiteBindings).toEqual(
      [],
    );
    for (const [binding, valid] of [
      [{ targetRef: 'bill' }, false],
      [{ targetRef: 'bill', stepId: 'step' }, true],
      [{ targetRef: 'nested#bill', instanceOverrides }, true],
      [{ targetRef: 'nested#bill', providerStoryId: 'alternate' }, true],
      [{ targetRef: 'nested#bill#step', instanceOverrides }, false],
    ] as const) {
      const source = { ...journey, prerequisiteBindings: [binding] };
      expect(validateJourney(source)).toBe(valid);
      expect(DomainJourneyASTSchema.safeParse(source).success).toBe(valid);
    }
  });

  it('preserves lineage node and edge alternatives', () => {
    const validate = validatorFor('traceability');
    const path = `${step.workObjectRef}#total`;
    const node = {
      path,
      entityRef: step.workObjectRef,
      attribute: 'total',
      keyData: true,
      origin: 'derived',
    };
    const edge = { source: path, target: path, ruleRef: 'rule.total' };
    const report = {
      modelId: document.manifest.id,
      nodes: [{ ...node, derivedByRuleRef: 'rule.total' }],
      edges: [edge],
      constraints: [],
    };
    expect(validate(report)).toBe(true);
    expect(validate({ ...report, nodes: [node] })).toBe(false);
    expect(
      validate({
        ...report,
        edges: [{ ...edge, sourceKind: 'reference' }],
      }),
    ).toBe(false);
    expect(
      validate({
        ...report,
        edges: [{ source: path, target: path, sourceKind: 'reference' }],
      }),
    ).toBe(true);
    expect(
      validate({
        ...report,
        edges: [
          { source: path, target: path, sourceKind: 'preceding-evidence' },
        ],
      }),
    ).toBe(false);
  });
});
