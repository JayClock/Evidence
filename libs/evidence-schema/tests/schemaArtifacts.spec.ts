import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { generateSchemaArtifacts } from '../src/schemaArtifacts.js';
import { loadFixtureModel } from './support/fixtures.js';

const readSchema = (file: string) =>
  readFileSync(new URL(`../schemas/${file}`, import.meta.url), 'utf8');
const schemaId = (name: string) =>
  `https://jayclock.dev/fm/v11/${name}.schema.json`;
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

  it('validates a compiled snapshot using the released component schema IDs', () => {
    const validate = validatorFor('compiled-model');
    const { manifest: model, ...collections } = document;
    expect(
      validate({
        schemaVersion: '11.0',
        model,
        ...collections,
        stories: [story],
      }),
    ).toBe(true);
    expect(
      validate({
        schemaVersion: '11.0',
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
    expect(validate(withStep({ inputs: {}, expectedStatus: 422 }))).toBe(false);
    expect(validate(withStep({ asOf: '2026-01-15T09:30Z' }))).toBe(false);
    expect(validate({ ...story, kind: 'breach_branch' })).toBe(false);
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
      schemaVersion: '11.0',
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
        edges: [{ ...edge, sourceKind: 'domain-source' }],
      }),
    ).toBe(false);
  });
});
