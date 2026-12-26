import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { generateSchemaArtifacts } from './schemaArtifacts.js';
const filename = 'workspace-config.schema.json';
const released = readFileSync(
  new URL('../schemas/' + filename, import.meta.url),
  'utf8',
);
describe('published workspace configuration', () => {
  it('keeps the workspace schema in sync with Zod', () => {
    expect(generateSchemaArtifacts()[filename]).toBe(released);
  });
  it('limits development products to distinct targets in the workspace schema', () => {
    const validate = new Ajv2020({
      strict: false,
      validateFormats: false,
    }).compile(JSON.parse(released));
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
});
