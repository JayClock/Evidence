import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import {
  inspectResponseDrift,
  loadResponseOperations,
  responseSchemaDocument,
} from './driftInspector.js';
import { createSuiteDrift } from './suiteDrift.js';

async function inspector(schema: Record<string, unknown>) {
  const [operation] = await loadResponseOperations(
    responseSchemaDocument([{ schema, statuses: [200] }], 'application/json'),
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
  await expect(
    inspector({ $id: 'https://example.invalid/amount', type: 'integer' }),
  ).rejects.toThrow('embedded schema identifiers');
  await expect(inspector({ $ref: '#/$defs/missing' })).rejects.toThrow();
  await expect(inspector({ type: 'string', $async: true })).rejects.toThrow(
    'Asynchronous response schemas',
  );
});

it('validates the response status, media type, required headers and payload together', async () => {
  const document = responseSchemaDocument(
    [{ schema: { type: 'object' }, statuses: [201] }],
    'application/json',
  );
  const response = document.paths['/response']!.get.responses[201]!;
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

it('shares runtime schemas and header groups without sharing different validation rules', async () => {
  const statuses = [200, 201, 202];
  const [operation] = await loadResponseOperations({
    openapi: '3.1.0',
    info: { title: 'Response validators', version: '1' },
    paths: {
      '/response': {
        get: {
          responses: Object.fromEntries(
            statuses.map((status) => [
              status,
              {
                description: 'Repeated output',
                headers: {
                  'X-Count': {
                    required: status !== 202,
                    schema: { type: 'integer' },
                  },
                },
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: { count: { type: 'integer' } },
                      required: ['count'],
                    },
                  },
                },
              },
            ]),
          ),
        },
      },
    },
  });
  const [first, second, optional] = operation!.responses;
  expect(first!.contents?.[0]?.schema).toBe(second!.contents?.[0]?.schema);
  expect(first!.headers).toBe(second!.headers);
  expect(first!.headers).not.toBe(optional!.headers);
  for (const statusCode of statuses) {
    const check = (count: unknown, header?: string) =>
      inspectResponseDrift(operation!, {
        statusCode,
        headers: {
          'content-type': 'application/json',
          ...(header !== undefined && { 'x-count': header }),
        },
        body: { count },
      }).issues;
    expect(check(1, '1')).toEqual([]);
    expect(check('1', '1')).toMatchObject([
      { path: '/count', keyword: 'type' },
    ]);
    expect(check(1, 'invalid')).toMatchObject([
      { path: '/header/x-count', keyword: 'type' },
    ]);
    expect(check(1)).toEqual(
      statusCode === 202
        ? []
        : [
            expect.objectContaining({
              path: '/header/x-count',
              keyword: 'required',
            }),
          ],
    );
  }
});

it('keeps the expected status and local schemas isolated when one reference serves several statuses', async () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const flow = projection.flows[0]!;
  const [source] = flow.steps;
  const steps = [201, 202, 422].map((status) => ({
    ...source!,
    status,
    responseSchemaRef: 'shared',
  }));
  const inspect = await createSuiteDrift({
    ...projection,
    flows: [{ ...flow, steps }],
    responseSchemas: {
      shared: {
        type: 'object',
        properties: { amount: { $ref: '#/$defs/amount' } },
        $defs: { amount: { type: 'integer' } },
      },
    },
  });
  for (const step of steps) {
    for (const statusCode of [200, ...steps.map(({ status }) => status)]) {
      const response = {
        statusCode,
        headers: { 'content-type': 'application/hal+json' },
        body: { amount: 3 },
      };
      expect(inspect(step, response, '/', step.status, false)).toEqual(
        statusCode === step.status
          ? []
          : [expect.objectContaining({ keyword: 'status' })],
      );
      const issues = inspect(
        step,
        { ...response, body: { amount: '3' } },
        '/',
        200,
        true,
      );
      expect(issues).toEqual([
        expect.objectContaining({
          keyword: statusCode === 200 ? 'type' : 'status',
        }),
      ]);
    }
  }
});

it.each([false, true])(
  'keeps local definitions and repeated anchors isolated (reversed: %s)',
  async (reverse) => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const flow = projection.flows[0]!;
    const entries = [false, true].flatMap((identified) =>
      ['integer', 'string'].map((type) => ({
        ref: `${type}-${identified}`,
        schema: {
          ...(identified && { $anchor: 'response' }),
          type: 'object',
          required: ['amount'],
          properties: { amount: { $ref: '#/$defs/amount~1value' } },
          $defs: { 'amount/value': { type } },
        },
      })),
    );
    if (reverse) entries.reverse();
    const statuses = [201, 422];
    const steps = entries.flatMap(({ ref }) =>
      statuses.map((status) => ({
        ...flow.steps[0]!,
        status,
        responseSchemaRef: ref,
      })),
    );
    const inspect = await createSuiteDrift({
      ...projection,
      flows: [{ ...flow, steps }],
      responseSchemas: Object.fromEntries(
        entries.map(({ ref, schema }) => [ref, schema]),
      ),
    });
    for (const step of steps) {
      for (const read of [false, true]) {
        const expected = read ? 200 : step.status;
        for (const statusCode of [200, ...statuses]) {
          for (const amount of [1, '1']) {
            const response = {
              statusCode,
              headers: { 'content-type': 'application/hal+json' },
              body: { amount },
            };
            const correctType = step.responseSchemaRef.startsWith('integer')
              ? typeof amount === 'number'
              : typeof amount === 'string';
            expect(
              inspect(step, response, '/', expected, read),
              `${step.responseSchemaRef} expected ${expected}, status ${statusCode}, ${JSON.stringify(amount)}`,
            ).toEqual(
              statusCode !== expected
                ? [expect.objectContaining({ keyword: 'status' })]
                : correctType
                  ? []
                  : [
                      expect.objectContaining({
                        path: '/amount',
                        keyword: 'type',
                      }),
                    ],
            );
          }
        }
      }
    }
  },
);

it('rejects a reference to a definition in a different manifest schema', async () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const flow = projection.flows[0]!;
  await expect(
    createSuiteDrift({
      ...projection,
      flows: [
        {
          ...flow,
          steps: ['valid', 'invalid'].map((responseSchemaRef) => ({
            ...flow.steps[0]!,
            responseSchemaRef,
          })),
        },
      ],
      responseSchemas: {
        valid: {
          $defs: { amount: { type: 'integer' } },
          $ref: '#/$defs/amount',
        },
        invalid: { $ref: '#/$defs/amount' },
      },
    }),
  ).rejects.toThrow();
});

it.each([false, true])(
  'isolates reused local schema references across response contracts (published: %s)',
  async (published) => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const flow = projection.flows[0]!;
    const statuses = [200, 201];
    const steps = statuses.map((status) => ({
      ...flow.steps[0]!,
      route: {
        ...flow.steps[0]!.route,
        method: 'GET' as const,
        path: '/response',
        operationId: 'response',
      },
      status,
      responseSchemaRef: 'amount',
    }));
    const mediaType = 'application/hal+json';
    const cases = [false, true].flatMap((nested) =>
      ['integer', 'string'].map((type) => ({ type, nested })),
    );
    for (const { type, nested } of cases) {
      const properties = { amount: { $ref: '#/$defs/amount' } };
      const schema = {
        type: 'object',
        required: ['amount'],
        $defs: { amount: { type } },
        ...(nested ? { allOf: [{ properties }] } : { properties }),
      };
      const inspect = await createSuiteDrift(
        {
          ...projection,
          flows: [{ ...flow, steps }],
          responseSchemas: { amount: schema },
        },
        published
          ? responseSchemaDocument([{ schema, statuses }], mediaType)
          : undefined,
      );
      for (const step of steps) {
        for (const amount of [3, '3', 3]) {
          expect(
            inspect(
              step,
              {
                statusCode: step.status,
                headers: { 'content-type': mediaType },
                body: { amount },
              },
              '/response',
              step.status,
              false,
            ),
          ).toEqual(
            typeof amount === (type === 'integer' ? 'number' : 'string')
              ? []
              : [expect.objectContaining({ path: '/amount', keyword: 'type' })],
          );
        }
      }
    }
  },
);

it.each([false, true])(
  'keeps form and JSON validation independent of cache order (form first: %s)',
  async (formFirst) => {
    const [operation] = await loadResponseOperations(
      responseSchemaDocument(
        [
          {
            schema: {
              type: 'object',
              properties: { count: { type: 'integer' } },
            },
            statuses: [200],
          },
        ],
        'application/x-www-form-urlencoded',
      ),
    );
    const form = {
      statusCode: 200,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'count=3',
    };
    const json = {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: { count: '3' },
    };
    for (const response of formFirst
      ? [form, json, form]
      : [json, form, json]) {
      expect(inspectResponseDrift(operation!, response).issues).toEqual(
        response === form
          ? []
          : [
              expect.objectContaining({ keyword: 'content-type' }),
              expect.objectContaining({ keyword: 'type', path: '/count' }),
            ],
      );
      expect(json.body.count).toBe('3');
    }
  },
);

it.each([false, true])(
  'resolves concrete and templated read paths in either contract order (%s)',
  async (reverse) => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const [step] = projection.flows[0]!.steps;
    const response = (kind: string) => ({
      responses: {
        200: {
          description: kind,
          content: { 'application/json': { schema: { const: kind } } },
        },
      },
    });
    const paths = [
      [
        '/orders/current',
        { get: response('current'), post: response('created') },
      ],
      [
        '/orders/{id}',
        {
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          get: response('select'),
        },
      ],
      ['/orders/current/details', { get: response('details') }],
    ];
    const inspect = await createSuiteDrift(projection, {
      openapi: '3.1.0',
      info: { title: 'Read resolution', version: '1' },
      paths: Object.fromEntries(reverse ? paths.reverse() : paths),
    });
    for (const [path, body] of [
      ['/orders/current', 'current'],
      ['/orders/%63urrent', 'current'],
      ['/orders/tea%2Fcup', 'select'],
      ['/orders/current/details', 'details'],
    ] as const) {
      expect(
        inspect(
          step!,
          {
            statusCode: 200,
            headers: { 'content-type': 'application/json' },
            body,
          },
          path,
          200,
          true,
        ),
      ).toEqual([]);
    }
  },
);
