import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import { VALUE_TYPE_NAMES } from '@evidence/schema';
import { compileSchema } from '../schemas/jsonSchema.js';
import { valueSchemaFor, z } from './zodSchemas.js';

it('projects unambiguous JSON scalar and object constraints', () => {
  const registry = new OpenAPIRegistry();
  for (const type of VALUE_TYPE_NAMES)
    registry.register(type, valueSchemaFor(type));
  registry.register(
    'requiredDynamic',
    z.object({ value: valueSchemaFor('dynamic') }),
  );
  const schemas = new OpenApiGeneratorV31(
    registry.definitions,
  ).generateComponents().components?.schemas;
  expect(schemas).toBeDefined();
  const check = (key: string, valid: unknown[], invalid: unknown[]) => {
    const { validate } = compileSchema(schemas![key]);
    for (const value of valid) expect(validate(value), key).toBe(true);
    for (const value of invalid) expect(validate(value), key).toBe(false);
  };
  check('int', [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER], ['-1', 1.5]);
  check('uint', [Number.MAX_SAFE_INTEGER, 0], [-1, '1']);
  expect(schemas!.int).toEqual({ type: 'integer' });
  expect(schemas!.uint).toEqual({ type: 'integer', minimum: 0 });
  for (const type of ['int', 'uint'])
    expect(
      valueSchemaFor(type).safeParse(Number.MAX_SAFE_INTEGER + 1).success,
    ).toBe(false);
  expect(schemas!.bytes).toEqual({ type: 'string', contentEncoding: 'base64' });
  check('decimal', [1.5], ['1.5']);
  check(
    'money',
    [{ minorUnits: 1, currency: 'CNY' }],
    [
      { minorUnits: 1, currency: '' },
      { minorUnits: 1, currency: 'CNY', note: 'extra' },
    ],
  );
  check('timestamp', ['2026-11-27T12:00:00+08:00'], ['2026-11-27']);
  check('list', [[null, 'a', { nested: true }]], [1]);
  check('map', [{ key: ['a'] }], [null, []]);
  check('requiredDynamic', [{ value: null }, { value: ['a'] }], [{}]);
});
