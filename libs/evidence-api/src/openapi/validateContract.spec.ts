import { openApiFile } from './contractDocument.js';
import { openApiOperationPointer, pointerTarget } from './operationExcerpt.js';
import { assertOpenApiContract } from './validateContract.js';
import { withoutContractExamples } from './contractReferences.js';

const route = '/orders/~archive';
const literal = {
  $ref: 'https://example.invalid/example-data.json',
  externalValue: 'examples/order.json',
  operationRef: 'operations.json#/paths/~1orders/get',
  id: 'one',
};
const schema = { $ref: '#/components/schemas/Order' };
const fixture = {
  openapi: '3.1.0',
  info: { title: 'Orders', version: '1' },
  paths: {
    [route]: {
      get: {
        operationId: 'listOrders',
        responses: { 200: { description: 'OK' } },
      },
      post: {
        operationId: 'createOrder',
        responses: {
          201: {
            description: 'Created',
            links: {
              list: {
                operationRef: '#/paths/~1orders~1~0archive/get',
                requestBody: literal,
              },
              shared: { $ref: '#/components/links/Shared' },
            },
            content: {
              'application/json': {
                schema,
                example: literal,
              },
              'application/hal+json': {
                schema,
                examples: {
                  inline: { value: literal },
                  shared: { $ref: '#/components/examples/Shared' },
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
          $ref: { type: 'string' },
          parent: schema,
        },
        examples: [literal],
        default: literal,
        discriminator: {
          propertyName: 'kind',
          mapping: { named: 'Order', local: '#/components/schemas/Order' },
        },
      },
    },
    examples: { Shared: { value: literal } },
    links: {
      Shared: {
        operationId: 'listOrders',
        parameters: { filter: '$request.query.filter' },
      },
    },
  },
};

it('ignores OpenAPI samples without dropping schema fields named examples', async () => {
  const literal = { examples: ['fixed'] };
  const schema = {
    properties: {
      examples: { const: literal, examples: ['sample'] },
      example: { type: 'string', example: 'shown' },
    },
    examples: [literal],
  };
  const projected = withoutContractExamples({
    components: {
      schemas: { examples: schema },
      examples: { shared: literal },
    },
    paths: {
      '/a': { get: { parameters: [{ name: 'q', schema, example: 'demo' }] } },
    },
  });
  const expected = {
    properties: { examples: { const: literal }, example: { type: 'string' } },
  };
  expect(projected).toEqual({
    components: { schemas: { examples: expected } },
    paths: { '/a': { get: { parameters: [{ name: 'q', schema: expected }] } } },
  });
  expect(schema.properties.examples.examples).toEqual(['sample']);
});

it('keeps recursive refs, literal examples and both methods of an escaped path in one document', async () => {
  const file = openApiFile(fixture);
  expect(file.path).toBe('openapi.json');
  const parsed = JSON.parse(file.content);
  expect(parsed).toEqual(fixture);
  await assertOpenApiContract(parsed);
  expect(parsed).toEqual(fixture);
  for (const [method, operationId] of [
    ['get', 'listOrders'],
    ['post', 'createOrder'],
  ] as const) {
    const pointer = openApiOperationPointer(route, method);
    expect(pointer).toBe(`#/paths/~1orders~1~0archive/${method}`);
    expect(pointerTarget(parsed, pointer)).toMatchObject({ operationId });
  }
});

it.each([
  ['wrong version', { openapi: '3.0.3' }, /expected a single OpenAPI 3\.1/],
  [
    'invalid Path Item',
    { paths: { '/orders': { get: { responses: { 200: {} } } } } },
    /OPENAPI_INVALID.*description/,
  ],
  [
    'invalid referenced Path Item',
    {
      paths: { '/orders': { $ref: '#/x-invalid-path' } },
      'x-invalid-path': { unknownMethod: {} },
    },
    /OPENAPI_INVALID/,
  ],
  [
    'GET body',
    {
      paths: {
        '/orders': {
          get: {
            requestBody: {
              content: { 'application/json': { schema: { type: 'string' } } },
            },
            responses: { 200: { description: 'OK' } },
          },
        },
      },
    },
    /GET request body/,
  ],
  [
    'GET body in a referenced Path Item',
    {
      paths: { '/orders': { $ref: '#/components/pathItems/Orders' } },
      components: {
        pathItems: {
          Orders: {
            get: {
              requestBody: {
                content: { 'application/json': { schema: { type: 'string' } } },
              },
              responses: { 200: { description: 'OK' } },
            },
          },
        },
      },
    },
    /GET request body/,
  ],
  [
    'external reference hidden inside a local Path Item target',
    {
      paths: { '/orders': { $ref: '#/x-orders' } },
      'x-orders': { $ref: 'https://example.invalid/orders.json' },
    },
    /external reference/,
  ],
  [
    'missing component',
    { components: { ...fixture.components, schemas: {} } },
    /unresolved local reference .*Order/,
  ],
  [
    'remote reference',
    { paths: { '/orders': { $ref: 'https://example.invalid/orders.json' } } },
    /external reference/,
  ],
  [
    'relative external reference',
    { paths: { '/orders': { $ref: '../neighbor.json' } } },
    /external reference/,
  ],
  [
    'remote component example value',
    {
      components: {
        ...fixture.components,
        examples: {
          Shared: { externalValue: 'https://example.invalid/order.json' },
        },
      },
    },
    /external reference in Example.externalValue/,
  ],
  [
    'embedded example pointing to a neighboring file',
    {
      paths: {
        [route]: {
          post: {
            requestBody: {
              content: {
                'application/json': {
                  examples: { raw: { externalValue: '../order.json' } },
                },
              },
            },
            responses: { 201: { description: 'Created' } },
          },
        },
      },
    },
    /external reference in Example.externalValue/,
  ],
  [
    'cross-file response Link operationRef',
    {
      paths: {
        [route]: {
          get: {
            responses: {
              200: {
                description: 'OK',
                links: {
                  list: { operationRef: 'other.json#/paths/~1orders/get' },
                },
              },
            },
          },
        },
      },
    },
    /external reference other.json/,
  ],
  [
    'remote component Link operationRef reached through a local reference',
    {
      components: {
        ...fixture.components,
        links: {
          Shared: {
            operationRef:
              'https://example.invalid/other.json#/paths/~1orders/get',
          },
        },
      },
    },
    /external reference https:/,
  ],
  [
    'unresolved local Link operationRef',
    {
      components: {
        ...fixture.components,
        links: { Shared: { operationRef: '#/paths/~1missing/get' } },
      },
    },
    /unresolved local reference .*missing/,
  ],
  [
    'external discriminator schema mapping',
    {
      components: {
        ...fixture.components,
        schemas: {
          Order: {
            discriminator: {
              propertyName: 'kind',
              mapping: { invoice: './invoice.json' },
            },
          },
        },
      },
    },
    /external reference .*invoice.json/,
  ],
  [
    'external dynamic schema reference',
    {
      components: {
        ...fixture.components,
        schemas: { Order: { $dynamicRef: './order.json#order' } },
      },
    },
    /external reference .*order.json/,
  ],
  [
    'obsolete split reference',
    { paths: { '/orders': { $ref: './paths/orders.json' } } },
    /OPENAPI_SPLIT_OBSOLETE.*corresponding published model version/,
  ],
] as const)('rejects %s', async (_label, patch, error) => {
  await expect(assertOpenApiContract({ ...fixture, ...patch })).rejects.toThrow(
    error,
  );
});
