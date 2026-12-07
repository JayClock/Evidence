import { expect, it } from 'vitest';
import {
  inspectResponseDrift,
  loadResponseOperations,
  responseSchemaDocument,
} from './driftInspector.js';

async function inspector(schema: Record<string, unknown>) {
  const [operation] = await loadResponseOperations(
    responseSchemaDocument(schema, 200, 'application/json'),
  );
  return (body: unknown) =>
    inspectResponseDrift(operation!, {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body,
    });
}

it('reports nested extra fields, missing required values and types without mutation', async () => {
  const payload = { items: [{ 'secret/key': 1, amount: '12' }] };
  const before = structuredClone(payload);
  const inspect = await inspector({
    type: 'object',
    additionalProperties: false,
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'amount'],
          properties: { id: { type: 'string' }, amount: { type: 'number' } },
        },
      },
    },
  });
  expect(inspect(payload).issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: 'extraneous_field',
        path: '/items/0/secret~1key',
      }),
      expect.objectContaining({
        type: 'missing_required',
        path: '/items/0/id',
      }),
      expect.objectContaining({
        type: 'type_mismatch',
        path: '/items/0/amount',
      }),
    ]),
  );
  expect(payload).toEqual(before);
});

it('honors 2020-12 open maps, nullable values and local refs', async () => {
  const inspect = await inspector({
    $defs: { amount: { type: ['number', 'null'] } },
    allOf: [{ properties: { amount: { $ref: '#/$defs/amount' } } }],
    type: 'object',
    unevaluatedProperties: false,
  });
  expect(inspect({ amount: null }).hasDrift).toBe(false);
  expect(inspect({ amount: 12 }).hasDrift).toBe(false);
  expect(inspect({ extra: 1 }).issues[0]?.type).toBe('extraneous_field');
  const open = await inspector({
    type: 'object',
    additionalProperties: { type: 'integer' },
  });
  expect(open({ arbitrary: 1 }).hasDrift).toBe(false);
  expect(open({ arbitrary: '1' }).hasDrift).toBe(true);
});

it('fails closed for invalid schemas and non-local references', async () => {
  expect(
    (await inspector({ type: 'string', format: 'date-time' }))('not-a-time')
      .hasDrift,
  ).toBe(true);
  expect(
    (await inspector({ type: 'number', minimum: 1 }))(0).issues[0]?.keyword,
  ).toBe('minimum');
  await expect(
    inspector({ $ref: 'https://invalid.test/schema' }),
  ).rejects.toThrow('document-local');
  await expect(inspector({ type: 'not-a-type' })).rejects.toThrow();
  await expect(inspector({ $ref: '#/$defs/missing' })).rejects.toThrow();
});

it('validates the response status, media type, required headers and payload together', async () => {
  const document = responseSchemaDocument(
    { type: 'object' },
    201,
    'application/json',
  );
  const response = document.paths['/response'].get.responses[201]!;
  Object.assign(response, {
    headers: {
      Location: {
        required: true,
        schema: { type: 'string', pattern: '^/items/' },
      },
    },
  });
  const [operation] = await loadResponseOperations(document);
  const check = (statusCode: number, headers: Record<string, string>) =>
    inspectResponseDrift(operation!, { statusCode, headers, body: {} });
  expect(
    check(201, {
      'Content-Type': 'application/json; charset=utf-8',
      Location: '/items/1',
    }).hasDrift,
  ).toBe(false);
  expect(
    check(200, { 'content-type': 'application/json', location: '/items/1' })
      .issues[0]?.keyword,
  ).toBe('status');
  expect(
    check(201, { 'content-type': 'text/plain', location: '/items/1' }).issues[0]
      ?.keyword,
  ).toBe('content-type');
  expect(check(201, { 'content-type': 'application/json' }).hasDrift).toBe(
    true,
  );
  expect(
    check(201, { 'content-type': 'application/json', location: '/wrong' })
      .hasDrift,
  ).toBe(true);
});
