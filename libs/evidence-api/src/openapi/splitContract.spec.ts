import {
  splitOpenApiContract,
  bundleOpenApiContract,
} from './splitContract.js';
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
