import { dereference } from '@scalar/openapi-parser';
import openapiTS, { astToString } from 'openapi-typescript';
import ts from 'typescript';

import { procurementEvolution } from '../testing/procurement.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';
import { compileSchema } from '../schemas/jsonSchema.js';
import { operationFor, type Operation } from '../testing/contract.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { readModelRoot } from '@evidence/model-io';
import { fullLifecycle } from '../testing/fixtures.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import {
  buildDeliveryContract,
  itemResponseSchemaOf,
} from '../projection/modelDelivery.js';
import { componentName } from '../shared/primitives.js';
import { assertOpenApiContract } from './validateContract.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { EVIDENCE_CURIE, HAL_MEDIA_TYPE } from '../hypermedia/format.js';
import { problemCodes } from '../hypermedia/problem.js';
import { rejectionBodyOf } from './rejectionExample.js';

const addSample = (
  model: ReturnType<typeof procurementEvolution>[number],
  workObjectRef: string,
  id: string,
  values: Record<string, unknown>,
  narration?: string,
) =>
  model.stories.push({
    type: 'story',
    id: 'sample',
    title: '样例',
    kind: 'primary',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    steps: [
      {
        id,
        sequence: 1,
        actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        activity: '记录',
        workObjectRef,
        narration,
        asOf: '2026-01-01T00:00:00Z',
        basedOn: [],
        values,
      },
    ],
  });

const compileTypes = (source: string): readonly ts.Diagnostic[] => {
  const filename = '/virtual/contract.ts';
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (
    name,
    languageVersion,
    onError,
    shouldCreateNewSourceFile,
  ) =>
    name === filename
      ? ts.createSourceFile(name, source, languageVersion, true)
      : original(name, languageVersion, onError, shouldCreateNewSourceFile);
  return ts.getPreEmitDiagnostics(ts.createProgram([filename], options, host));
};
const diagnosticText = (diagnostics: readonly ts.Diagnostic[]): string[] =>
  diagnostics.map((diagnostic) =>
    ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
  );

const withResolvedSchemas = (
  snapshot: EvidenceApiSnapshot,
): EvidenceApiSnapshot => {
  const { schema, errors } = dereference({ ...snapshot.openapi });
  if (!schema || errors?.length) throw new Error(JSON.stringify(errors));
  return {
    ...snapshot,
    openapi: schema as unknown as EvidenceApiSnapshot['openapi'],
  };
};

const stages = procurementEvolution();
const minimalContract = {
  openapi: '3.1.1',
  info: { title: 'Test', version: '1' },
  paths: {},
};

describe('OpenAPI consumer contract', () => {
  // Regression for 6ad22cc25. Authored assertions can only publish valid problem bodies.
  it('publishes valid rejection examples across problem codes and HTTP statuses', () => {
    const { openapi } = buildSelectedDelivery(createAcceptanceModel());
    const schema = compileSchema(openapi.components.schemas.ProblemDetails!);
    for (const status of [400, 403, 409, 422, 503]) {
      for (const code of problemCodes) {
        const assertions = {
          '$.code': code,
          '$.failedRuleRef': 'rule.rejected',
          '$.details.extra': 'unpublished',
        };
        const route = '/orders/{id}';
        const body = rejectionBodyOf(assertions, status, route);
        expect(body).toMatchObject({
          code,
          status,
          failedRuleRef: 'rule.rejected',
        });
        expect(schema.validate(body)).toBe(true);
        expect(body).not.toHaveProperty('details');
        const mismatch = status === 409 ? 422 : 409;
        expect(
          rejectionBodyOf(
            { ...assertions, '$.status': mismatch },
            status,
            route,
          ),
        ).toBeUndefined();
      }
    }
  });

  it('publishes the error schema in the contract without fixture headers', () => {
    const snapshot = buildSelectedDelivery(createAcceptanceModel());
    const schemas = snapshot.openapi.components.schemas;
    const error = compileSchema(schemas.ProblemDetails!);
    const problem = {
      type: 'https://example.org/bad-input',
      title: 'Invalid input',
      detail: 'Bad field',
      instance: '/orders',
      status: 422,
      code: 'input.invalid',
    };
    expect(
      error.validate({
        ...problem,
        errors: [{ pointer: '/field', code: 'input.invalid' }],
      }),
    ).toBe(true);
    expect(
      error.validate({
        ...problem,
        errors: [{ pointer: 'invalid', code: 'x' }],
      }),
    ).toBe(false);
    expect(error.validate({ message: 'missing code' })).toBe(false);
    expect(error.validate({ code: '' })).toBe(false);
    expect(
      error.validate({
        ...problem,
        code: 'capability.rejected',
        capabilityRef: { roleRef: 'provider' },
      }),
    ).toBe(false);
    const contract = snapshot.openapi;
    {
      for (const methods of Object.values(contract.paths)) {
        if (methods.post) expect(methods.post.responses?.['400']).toBeDefined();
        for (const operation of Object.values(methods)) {
          // Vary names the role header; it is not a required production API parameter.
          expect(JSON.stringify(operation.parameters ?? [])).not.toMatch(
            /x-evidence-(role|asof)/i,
          );
          for (const [status, response] of Object.entries(
            operation.responses ?? {},
          )) {
            if (Number(status) < 400) continue;
            expect(Object.keys(response.content ?? {})).toEqual([
              'application/problem+json',
            ]);
            expect(response).toMatchObject({
              content: {
                'application/problem+json': {
                  schema: { $ref: '#/components/schemas/ProblemDetails' },
                },
              },
            });
          }
        }
      }
    }
  });

  it('documents protocol errors while projecting only successful story examples', async () => {
    const model = createAcceptanceModel();
    const snapshot = buildSelectedDelivery(model);
    const route = snapshot.routes.find((r) => r.purpose === 'confirm')!;
    const operation = operationFor(snapshot, route.id);
    await assertOpenApiContract(snapshot.openapi);
    expect(
      Object.values(
        operation.responses['201']!.content!['application/hal+json']!.examples!,
      ),
    ).toMatchObject([
      { summary: 'payment#confirmed', value: { _links: expect.any(Object) } },
    ]);
    for (const status of [409, 422]) {
      expect(
        operation.responses[status]!.content!['application/problem+json'],
      ).toHaveProperty('schema');
      expect(
        operation.responses[status]!.content!['application/problem+json'],
      ).not.toHaveProperty('examples');
    }
    const read = snapshot.routes.find(
      (r) => r.id === `route.read.${route.entityRef}`,
    )!;
    expect(
      read.examples.map(({ label, expectedStatus }) => [label, expectedStatus]),
    ).toEqual([['payment#confirmed', 200]]);
  });
  it.each(stages.map((document, index) => [index + 1, document] as const))(
    'validates lifecycle stage %s with the bundled OpenAPI 3.1 meta-schema',
    async (_stage, document) => {
      const snapshot = buildSelectedDelivery(document);
      const original = JSON.stringify(snapshot);
      await assertOpenApiContract(snapshot.openapi);
      expect(snapshot.openapi.openapi).toMatch(/^3\.1\./);
      const resolved = withResolvedSchemas(snapshot);
      expect(JSON.stringify(snapshot)).toBe(original);
      // The whole generated surface must reject server-owned values, not just one sample route.
      for (const route of snapshot.routes.filter(
        (route) => route.method === 'POST',
      )) {
        const operation = operationFor(resolved, route.id);
        expect(operation.responses['403']).toMatchObject({
          description: '调用方业务角色无权执行此操作',
        });
        const input =
          operation.requestBody!.content['application/json']!.schema;
        expect(input.additionalProperties).toBe(false);
        expect(Object.keys(input.properties!).sort()).toEqual(
          route.fields.map((field) => field.name).sort(),
        );
        for (const field of [
          ...route.derived,
          ...route.stamped,
          ...route.serviceIds,
        ]) {
          expect(input.properties).not.toHaveProperty(field.name);
          const output =
            operation.responses['201']!.content!['application/hal+json']!
              .schema;
          expect(output.properties![field.name]).toMatchObject({
            readOnly: true,
          });
        }
      }
    },
  );

  it('also validates the full saved model through the same generation path', async () => {
    const { document } = await readModelRoot(fullLifecycle().modelRoot);
    const contract = buildSelectedDelivery(document).openapi;
    await assertOpenApiContract(contract);
  });

  it('projects entity examples into request, response and component examples', async () => {
    const document = structuredClone(stages[3]!);
    const baseline = buildSelectedDelivery(document);
    const route = baseline.routes.find(
      (item) =>
        item.id === 'route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    )!;
    const values = Object.fromEntries(
      route.outputFields.map((field) => [
        field.name,
        field.valueType === 'timestamp'
          ? '2026-01-01T00:00:00Z'
          : ['money', 'decimal', 'int', 'uint', 'double'].includes(
                field.valueType,
              )
            ? 42
            : 'sample',
      ]),
    );
    addSample(
      document,
      route.entityRef,
      'standard',
      values,
      'A complete business moment.',
    );

    const snapshot = buildSelectedDelivery(document);
    const operation = operationFor(snapshot, route.id);
    const requestExamples =
      operation.requestBody!.content['application/json']!.examples!;
    const responseExamples =
      operation.responses['201']!.content!['application/hal+json']!.examples!;
    const componentExamples = snapshot.openapi.components.examples;

    expect(
      snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(Object.values(requestExamples)).toHaveLength(1);
    expect(Object.values(requestExamples)[0]).toMatchObject({
      summary: 'sample#standard',
      value: Object.fromEntries(
        route.fields.map((field) => [field.name, values[field.name]]),
      ),
    });
    expect(Object.values(responseExamples)[0]).toMatchObject({
      summary: 'sample#standard',
    });
    expect(Object.values(componentExamples)).toHaveLength(1);
    await assertOpenApiContract(snapshot.openapi);
  });
  it.each([
    { label: 'missing', value: {} },
    {
      label: 'wrong-type',
      value: {
        id: 123,
        proof_id: 'p',
        total_amount: 'invalid',
        confirmed_at: 'not a timestamp',
      },
    },
    {
      label: 'extra',
      value: {
        id: 'a',
        proof_id: 'p',
        total_amount: 42,
        confirmed_at: '2026-01-01T00:00:00Z',
        unexpected: true,
      },
    },
  ])('rejects invalid example facts: $label', (example) => {
    const document = structuredClone(stages[3]!);
    addSample(
      document,
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      example.label,
      example.value,
    );
    expect(buildSelectedDelivery(document).diagnostics).toContainEqual(
      expect.objectContaining({ code: 'API_EXAMPLE_INVALID' }),
    );
  });

  it.each([
    {
      info: { title: 'Missing version' },
      error: /^OPENAPI_INVALID: .*version/,
    },
    {
      info: { title: 'Numeric version', version: 1 },
      error: /^OPENAPI_INVALID: .*version/,
    },
    { info: { version: '1' }, error: /^OPENAPI_INVALID: .*title/ },
  ])(
    'rejects invalid OpenAPI info $info without changing it',
    async ({ info, error }) => {
      const contract = { ...minimalContract, info };
      const original = structuredClone(contract);
      await expect(assertOpenApiContract(contract)).rejects.toThrow(error);
      expect(contract).toStrictEqual(original);
    },
  );

  it('accepts a 3.1 patch release and rejects other valid OpenAPI versions', async () => {
    await assertOpenApiContract(minimalContract);
    for (const openapi of ['3.0.3', '3.2.0']) {
      await expect(
        assertOpenApiContract({ ...minimalContract, openapi }),
      ).rejects.toThrow(/^OPENAPI_INVALID: .*3\.1/);
    }
  });

  it('rejects a local reference whose component is missing', async () => {
    const contract = {
      ...minimalContract,
      components: {
        schemas: { Broken: { $ref: '#/components/schemas/Absent' } },
      },
    };
    await expect(assertOpenApiContract(contract)).rejects.toThrow(
      /^OPENAPI_INVALID: .*#\/components\/schemas\/Absent/,
    );
  });

  it.each(['reference', 'duplicate-id', 'path-parameter', 'get-body'] as const)(
    'detects semantic corruption: %s',
    async (kind) => {
      const contract = structuredClone(
        buildSelectedDelivery(stages[3]!).openapi,
      );
      const operations = Object.values(contract.paths).flatMap((methods) =>
        Object.entries(methods).map(
          ([method, operation]) => [method, operation as Operation] as const,
        ),
      );
      const post = operations.find(([method]) => method === 'post')![1];
      const get = operations.find(
        ([method, operation]) =>
          method === 'get' && operation.parameters?.[0]?.in === 'path',
      )![1];
      if (kind === 'reference')
        contract.components.schemas['Broken'] = {
          $ref: '#/components/schemas/Absent',
        };
      if (kind === 'duplicate-id') get.operationId = post.operationId;
      if (kind === 'path-parameter') get.parameters[0]!.required = false;
      if (kind === 'get-body') get.requestBody = post.requestBody;
      await expect(assertOpenApiContract(contract)).rejects.toThrow(
        'OPENAPI_INVALID',
      );
    },
  );

  it('generates and strictly compiles real consumer types with no scalar type escape', async () => {
    const contract = buildSelectedDelivery(stages[3]!).openapi;
    // A local object with checked local refs: generation never fetches a document.
    await assertOpenApiContract(contract);
    const original = JSON.stringify(contract);
    const ast = await openapiTS(JSON.stringify(contract), { silent: true });
    const source = astToString(ast);
    expect(JSON.stringify(contract)).toBe(original);
    const escapes: string[] = [];
    const inspect = (node: ts.Node): void => {
      // HTTP response headers are an open transport map, not a payload type escape.
      if (ts.isPropertySignature(node) && node.name.getText() === 'headers')
        return;
      if (
        node.kind === ts.SyntaxKind.AnyKeyword ||
        node.kind === ts.SyntaxKind.UnknownKeyword
      )
        escapes.push(ts.SyntaxKind[node.kind]!);
      ts.forEachChild(node, inspect);
    };
    inspect(
      ts.createSourceFile('types.ts', source, ts.ScriptTarget.Latest, true),
    );
    expect(escapes).toEqual([]);
    const usage = `
      type Assert<T extends true> = T;
      type Concrete<T> = unknown extends T ? false : [T] extends [never] ? false : true;
      type Confirm = operations["confirmConfirmationPayment"];
      type Input = Confirm["requestBody"]["content"]["application/json"];
      type Output = Confirm["responses"][201]["content"]["application/hal+json"];
      type NoAmountInput = Assert<"total_amount" extends keyof Input ? false : true>;
      type NoTimeInput = Assert<"confirmed_at" extends keyof Input ? false : true>;
      type AmountOutput = Assert<Output["total_amount"] extends number ? true : false>;
      type TimeOutput = Assert<Output["confirmed_at"] extends string ? true : false>;
      type CallerProof = Assert<Input["proof_id"] extends string ? true : false>;
      type PathParameters = Assert<Confirm["parameters"]["path"]["contractId"] extends string ? true : false>;
      type Navigation = Assert<Output["_links"]["self"]["href"] extends string ? true : false>;
      type Root = paths["/"]["get"]["responses"][200]["content"]["application/hal+json"];
      type Discovery = Assert<Root["_links"]["service-desc"]["href"] extends string ? true : false>;
      type Page = paths["/agreements"]["get"]["responses"][200]["content"]["application/hal+json"];
      type Item = Page["_embedded"]["ev:agreements"][number];
      type Summary = Assert<Item["_links"]["self"]["href"] extends string ? true : false>;
      type LinkTitle = Assert<NonNullable<components["schemas"]["HALLink"]["title"]> extends string ? true : false>;
      type Failure = Confirm["responses"][422]["content"]["application/problem+json"];
      type Problem = Assert<Failure extends components["schemas"]["ProblemDetails"] ? true : false>;
      type Pointer = Assert<NonNullable<Failure["errors"]>[number]["pointer"] extends string ? true : false>;
      type TypedDiscovery = Assert<Concrete<Root["_links"]["service-desc"]["href"]>>;
      type TypedItem = Assert<Concrete<Item["_links"]["self"]["href"]>>;
      type TypedTitle = Assert<Concrete<components["schemas"]["HALLink"]["title"]>>;
      type TypedProblem = Assert<Concrete<Failure["code"]>>;
      type TypedPointer = Assert<Concrete<NonNullable<Failure["errors"]>[number]["pointer"]>>;
    `;
    expect(diagnosticText(compileTypes(source + usage))).toEqual([]);
    // Negative control: compiler diagnostics really run, and cannot accept a forged caller amount.
    expect(
      compileTypes(
        source +
          usage +
          '\nconst forged: Input = { id: "a", proof_id: "p", total_amount: 1 };',
      ).some((diagnostic) => diagnostic.code === 2353),
    ).toBe(true);
  }, 15000);
});

it('publishes distinct HAL collection schemas with linked summaries', () => {
  const model = structuredClone(stages[1]!);
  addSample(model, '99473381-f84a-57cd-a9e8-8d41c8866698', 'signed', {
    id: 'a',
    signed_at: '2026-01-01T00:00:00Z',
  });
  const snapshot = buildSelectedDelivery(model);
  const operation = operationFor(
    withResolvedSchemas(snapshot),
    'route.list.99473381-f84a-57cd-a9e8-8d41c8866698',
  );
  const media = operation.responses['200']!.content!['application/hal+json']!;
  const { schema } = media;
  expect(schema.required).toEqual([
    '_links',
    '_embedded',
    'total',
    'limit',
    'offset',
  ]);
  expect(schema.properties!._embedded!.properties).toHaveProperty(
    'ev:agreements',
  );
  expect(Object.values(media.examples!)[0]).toMatchObject({
    value: {
      _links: { self: { href: '/agreements' } },
      _embedded: {
        'ev:agreements': [
          { id: 'a', _links: { self: { href: '/agreements/{contractId}' } } },
        ],
      },
      total: 1,
    },
  });
  const embedded = schema.properties!._embedded!.properties!['ev:agreements']!;
  const summary = embedded.items!;
  expect(summary.required).toEqual(['_links', 'id']);
  expect(summary.properties!.signed_at).toMatchObject({ readOnly: true });
  expect(summary.additionalProperties).toBe(false);
  expect(snapshot.openapi.info.version).toBe('0.0.0');
});

it('publishes HAL response examples and schema from the same navigation and commands', async () => {
  const snapshot = buildSelectedDelivery(createAcceptanceModel());
  const { openapi } = snapshot;
  await assertOpenApiContract(openapi);
  const request = operationFor(
    snapshot,
    'route.read.186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  const content = request.responses['200']!.content!;
  expect(Object.keys(content)).toEqual([HAL_MEDIA_TYPE]);
  const media = content[HAL_MEDIA_TYPE]!;
  const schema = compileSchema(
    itemResponseSchemaOf(openapi, 'request.payment'),
  );
  const { value } = Object.values(media.examples!)[0] as {
    value: Record<string, unknown> & { _links: Record<string, unknown> };
  };
  expect(schema.validate(value)).toBe(true);
  expect(value._links.curies).toEqual([EVIDENCE_CURIE]);
  expect(
    schema.validate({
      ...value,
      _links: {
        ...value._links,
        'ev:forged': { href: '/target', method: 'POST' },
      },
    }),
  ).toBe(false);
  expect(value._links['ev:result']).toMatchObject({
    name: 'confirmation.payment',
  });

  expect(value._links['ev:confirm-payment']).toEqual({
    href: '/payment-requests/{paymentRequestId}/confirmation',
    templated: true,
    title: '登记货款支付确认',
  });
  expect(media).not.toHaveProperty('x-evidence-action-templates');
  const write = snapshot.routes.find(({ purpose }) => purpose === 'request')!;
  const ledger = snapshot.routes.find(
    ({ method, path }) => method === 'GET' && path === write.path,
  )!;
  const sign = snapshot.routes.find(({ purpose }) => purpose === 'sign')!;
  const signMedia = operationFor(snapshot, sign.id).responses['201']!.content![
    HAL_MEDIA_TYPE
  ]!;
  expect(Object.values(signMedia.examples!)[0]).toMatchObject({
    value: {
      _links: { 'ev:child-payments': { href: ledger.path, templated: true } },
    },
  });
  const ledgerResponse = operationFor(withResolvedSchemas(snapshot), ledger.id)
    .responses['200']!.content![HAL_MEDIA_TYPE]!;
  expect(
    ledgerResponse.schema.properties!._embedded!.properties!['ev:payments']!
      .items!.properties,
  ).toHaveProperty('requestState');
});

it('registers schemas even when an entity key would shadow an object prototype key', async () => {
  const model = stages[1]!;
  const snapshot = buildSelectedDelivery(model);
  const entityKey = 'constructor';
  const route = snapshot.routes.find(
    ({ id }) => id === 'route.read.99473381-f84a-57cd-a9e8-8d41c8866698',
  );
  if (!route) throw new Error('Missing item route');
  const contract = buildDeliveryContract(model, [
    {
      ...route,
      entityKey,
    },
  ]);
  expect(
    Object.hasOwn(contract.components.schemas, componentName(entityKey)),
  ).toBe(true);
  await assertOpenApiContract(contract);
});

it('preserves shared-confirmation input constraints and async acceptance headers', async () => {
  const model = await sharedConfirmationModel();
  const request = model.entities.find(
    ({ id }) => id === '05d382d1-d743-5da3-8985-3f8277790a2c',
  );
  if (request?.category !== 'evidence') throw new Error('Missing request');
  request.asyncAcceptance = true;
  const snapshot = buildSelectedDelivery(model);
  const confirm = operationFor(
    snapshot,
    'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
  );
  const input = confirm.requestBody!.content['application/json']!.schema;
  expect(input.required).toContain('request_ids');
  const { validate } = compileSchema(input.properties!.request_ids);
  expect(validate(['request-1', 'request-2'])).toBe(true);
  for (const rejected of [[], [''], ['request-1', 'request-1']])
    expect(validate(rejected)).toBe(false);

  const submit = operationFor(
    snapshot,
    'route.request.05d382d1-d743-5da3-8985-3f8277790a2c',
  );
  expect(submit.responses['201']).toBeUndefined();
  expect(submit.responses['202']?.headers?.['Location']).toMatchObject({
    required: true,
    schema: { type: 'string', format: 'uri-reference' },
  });
  await assertOpenApiContract(snapshot.openapi);
});
