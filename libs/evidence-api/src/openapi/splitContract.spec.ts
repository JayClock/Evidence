import {
  splitOpenApiContract,
  bundleOpenApiContract,
  hoistOpenApiExamples,
} from './splitContract.js';
import {
  compactCanonicalJson,
  encodeUriJsonPointerSegment,
} from '@evidence/schema';
import { assertOpenApiContract } from './validateContract.js';
import type { DeliveryContract } from './contractBuilder.js';

const fixture: DeliveryContract = {
  openapi: '3.1.0',
  info: { title: 'Orders', description: 'Test', version: '1' },
  paths: {
    '/orders': {
      post: {
        responses: {
          '201': {
            description: 'Created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Order' },
                examples: {
                  created: { value: { $ref: '#/literal', id: 'one' } },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Order: {
        type: 'object',
        properties: {
          id: { $ref: '#/components/schemas/Identifier' },
          parent: { $ref: '#/components/schemas/Order' },
        },
      },
      Identifier: { type: 'string' },
    },
    examples: {},
  },
};

it('splits, validates and bundles standard OpenAPI units without rewriting literal examples', async () => {
  const split = splitOpenApiContract(fixture);
  const unit = (path: string) =>
    JSON.parse(split.files.find((file) => file.path === path)!.content);
  expect(unit('openapi.json').paths).toEqual({
    '/orders': { $ref: './paths/orders.json' },
  });
  const media =
    unit('paths/orders.json').post.responses['201'].content['application/json'];
  expect(media.schema.$ref).toBe('../components/schemas/Order.json');
  expect(media.examples.created.$ref).toMatch(/^\.\.\/components\/examples\//);
  expect(unit('components/schemas/Order.json').properties.id.$ref).toBe(
    './Identifier.json',
  );
  const example = split.files.find((file) =>
    file.path.startsWith('components/examples/'),
  )!;
  expect(JSON.parse(example.content).value).toEqual({
    $ref: '#/literal',
    id: 'one',
  });
  await assertOpenApiContract(split.files);
  await assertOpenApiContract(bundleOpenApiContract(split.files));
  await expect(
    assertOpenApiContract(
      split.files.filter(({ path }) => !path.endsWith('Identifier.json')),
    ),
  ).rejects.toThrow(/OPENAPI_INVALID.*Identifier/);
  const broken = split.files.map((file) =>
    file.path === 'paths/orders.json'
      ? { ...file, content: '{"post":{"responses":{"201":{}}}}' }
      : file,
  );
  await expect(assertOpenApiContract(broken)).rejects.toThrow(
    /OPENAPI_INVALID.*description/,
  );
});

it('assigns portable case-insensitive filenames independent of source ordering', () => {
  const paths = ['/Order', '/order', '/order/{id}', '/order--id', '/con', '/'];
  const make = (keys: string[]) =>
    splitOpenApiContract({
      ...fixture,
      paths: Object.fromEntries(keys.map((path) => [path, {}])),
    });
  const split = make(paths);
  const names = [...split.pathFileByPath.values()];
  expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(
    paths.length,
  );
  expect(names).not.toContain('paths/con.json');
  expect(make([...paths].reverse()).files).toEqual(split.files);
});

it.each(['CON', 'résumé/part~1', 'order'])(
  'retains the logical contract for escaped or colliding component name %s',
  (name) => {
    const source = structuredClone(fixture);
    const pointer = `#/components/schemas/${encodeUriJsonPointerSegment(name)}`;
    source.components.schemas[name] = { allOf: [{ $ref: pointer }] };
    source.paths['/Order'] = {
      get: {
        responses: {
          200: {
            description: 'Found',
            content: {
              'application/json': {
                schema: { $ref: pointer },
                examples: {
                  created: { value: { $ref: '#/example-string', id: 'two' } },
                },
              },
            },
          },
        },
      },
    };
    const before = structuredClone(source);
    const inline = compactCanonicalJson(hoistOpenApiExamples(source));
    const roundTrip = compactCanonicalJson(
      bundleOpenApiContract(splitOpenApiContract(source).files),
    );
    expect(inline).toBe(roundTrip);
    expect(source).toEqual(before);
  },
);

it.each([1, 2, 5])(
  'publishes %i names of a compact inline Example Object and preserves fragment targets',
  async (count) => {
    const source = structuredClone(fixture);
    const value = { value: { id: 'example', $ref: '#/literal' } };
    const names = Array.from({ length: count }, (_, i) => `sample-${i}`);
    source.components.examples = Object.fromEntries([
      ...names.map((name) => [name, { value, summary: 'Shared' }]),
      ['sample-fragment', { value, summary: 'Shared' }],
      ['sample-other', { value, summary: 'Different' }],
      ['sample-reference', { $ref: '#/components/examples/sample-0' }],
      ['value-ref', { $ref: '#/components/examples/sample-fragment/value' }],
    ]);
    const split = splitOpenApiContract(source);
    const files = new Map(
      split.files.map(({ path, content }) => [path, content]),
    );
    const example = (name: string) =>
      JSON.parse(files.get(`components/examples/${name}.json`)!);
    expect(example('sample-0')).toEqual({ value, summary: 'Shared' });
    for (const name of names)
      expect(files.get(`components/examples/${name}.json`)).toBe(
        `${compactCanonicalJson({ value, summary: 'Shared' })}\n`,
      );
    expect(example('sample-fragment')).toEqual(example('sample-0'));
    expect(example('sample-other')).toEqual({ value, summary: 'Different' });
    expect(example('sample-reference')).toEqual({ $ref: './sample-0.json' });
    expect(example('value-ref')).toEqual({
      $ref: './sample-fragment.json#/value',
    });
    const expected = compactCanonicalJson(hoistOpenApiExamples(source));
    const bundled = bundleOpenApiContract(split.files);
    const examples = (bundled.components as DeliveryContract['components'])
      .examples;
    expect(compactCanonicalJson(bundled)).toBe(expected);
    for (const name of names.slice(1)) {
      const { value: sample } = examples[name] as { value: unknown };
      const { value: original } = examples['sample-0'] as { value: unknown };
      expect(examples[name]).toEqual(examples['sample-0']);
      expect(sample).not.toBe(original);
    }
    const aliases = new Set(
      names.slice(1).map((name) => `components/examples/${name}.json`),
    );
    const referenced = split.files.map((file) =>
      aliases.has(file.path)
        ? { ...file, content: '{"$ref":"./sample-0.json#"}\n' }
        : file,
    );
    expect(compactCanonicalJson(bundleOpenApiContract(referenced))).toBe(
      expected,
    );
    source.components.examples = Object.fromEntries(
      Object.entries(source.components.examples).reverse(),
    );
    expect(splitOpenApiContract(source).files).toEqual(split.files);
    await assertOpenApiContract(split.files);
  },
);
