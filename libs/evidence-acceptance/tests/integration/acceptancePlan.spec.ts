import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import { buildDelivery, HAL_MEDIA_TYPE } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import {
  acceptancePlanDigest,
  acceptancePlanSchemaId,
  buildAcceptancePlan,
  compileAcceptancePlan,
  consumeAcceptancePlan,
  generateAcceptancePlanSchema,
  projectAcceptanceTests,
  validateAcceptancePlan,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import {
  prepareAcceptancePlan,
  type AcceptancePlanRunOptions,
  type AuthProfiles,
} from '../../src/runner/index.js';
import { startContractStubs } from '../../src/runner/stubs/stubServer.js';
import {
  fixtureConfig,
  fixtureExecution,
} from '../support/renderRunnerFixture.js';
import {
  loadCommodityAuthProfiles,
  startCommodityReferenceServer,
} from '../support/commodityReferenceServer.js';
import {
  renderAcceptancePlan,
  renderCompiledAcceptancePlan,
} from '../../src/renderers/suiteRenderer.js';
import { parseSuite, suiteManifest } from '../../src/suite/schema.js';
import * as acceptance from '../../src/index.js';
import { exampleRoot, loadExample } from '../support/fulfillmentExamples.js';

const clock = {
  kind: 'live',
  generation: 'acceptance-plan-procurement',
  revision: 1,
} as const;
const key = '$["total_amount_minor"]';
const examples = [
  { id: 'direct-order', path: '/commodity-orders', total: 4500 },
  {
    id: 'order-from-quotation',
    path: '/inquiries/{inquiryId}/quotation/commodity-orders',
    total: 15000,
  },
] as const;
let fixture: Awaited<ReturnType<typeof loadExample>>;
let plan: AcceptancePlan;
let commodityAuthProfiles: AuthProfiles;
type Preflight = NonNullable<AcceptancePlanRunOptions['preflight']>;

beforeAll(async () => {
  [fixture, commodityAuthProfiles] = await Promise.all([
    loadExample('commodity-rfp'),
    loadCommodityAuthProfiles(),
  ]);
  plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
});

function readOrderTotals(input: unknown) {
  const original = validateAcceptancePlan(input);
  // A reader needs no HTTP response, tool scripting, or release directory to
  // resolve distinct occurrences and their expected business values.
  return examples.map(({ id }) => {
    const { obligationId, assertion, origin, occurrenceId, operationId } =
      original.data.obligations.find(
        (item) =>
          item.flowId === id &&
          item.assertion.target === key &&
          item.occurrenceId === `${id}#sign`,
      )!;
    return {
      obligationId,
      expected: assertion.expected,
      origin,
      occurrenceId,
      operationId,
    };
  });
}

it('persists a canonical plan and validates the generated versioned JSON Schema with Ajv', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'evidence-acceptance-plan-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'plan.json');
  await writeFile(path, JSON.stringify(plan));
  const persisted: unknown = JSON.parse(await readFile(path, 'utf8'));
  const schema = generateAcceptancePlanSchema();
  const checkedIn = await readFile(
    new URL(
      '../../../evidence-acceptance-compiler/schemas/acceptance-plan.v1.schema.json',
      import.meta.url,
    ),
    'utf8',
  );
  expect(JSON.parse(checkedIn)).toEqual(schema);
  expect(schema).toMatchObject({
    $id: acceptancePlanSchemaId,
    $schema: 'https://json-schema.org/draft/2020-12/schema',
  });
  const validate = new Ajv2020({
    strict: false,
    validateFormats: false,
  }).compile(schema);
  expect(validate(persisted), JSON.stringify(validate.errors)).toBe(true);
  const restored = validateAcceptancePlan(persisted, plan.source);
  expect(restored).toEqual(plan);
  expect(acceptancePlanDigest(restored)).toBe(acceptancePlanDigest(plan));
  const totals = readOrderTotals(restored);
  expect(totals.map(({ expected }) => expected)).toEqual([4500, 15000]);
  expect(new Set(totals.map(({ obligationId }) => obligationId)).size).toBe(2);
  expect(totals.map(({ origin }) => origin)).toEqual(
    examples.map(({ id }) =>
      expect.objectContaining({
        storyId: id,
        stepRef: 'sign',
        ruleRef: 'rule.order-total',
        field: expect.objectContaining({
          name: 'total_amount_minor',
          meaning: expect.stringContaining('人民币分'),
        }),
      }),
    ),
  );
  const inherited = restored.data.flows
    .find(({ id }) => id === 'order-from-quotation')!
    .steps.find(
      ({ provenance }) =>
        provenance.storyId !== 'order-from-quotation' &&
        provenance.kind === 'story',
    );
  expect(inherited?.provenance.storyId).toBeTruthy();
  expect(inherited?.occurrenceId).toContain('#');
  expect(Object.keys(restored.data.exampleValues)).toContain(
    'direct-order#sign',
  );
  expect([
    ...new Set(restored.data.obligations.flatMap(({ requires }) => requires)),
  ]).toEqual(
    expect.arrayContaining([
      'request.conditional-get',
      'request.idempotency',
      'request.concurrent',
    ]),
  );
  for (const invalid of [
    { ...restored, kind: 'OtherContract' },
    { ...restored, schemaVersion: 2 },
    { ...restored, source: { ...restored.source, token: 'unexpected' } },
    {
      ...restored,
      data: {
        ...restored.data,
        obligations: [
          {
            ...restored.data.obligations[0],
            requires: ['unregistered.capability'],
          },
        ],
      },
    },
  ]) {
    expect(validate(invalid)).toBe(false);
    expect(() => validateAcceptancePlan(invalid)).toThrow(
      /ACCEPTANCE_PLAN_(KIND|VERSION|SHAPE)/,
    );
  }
});

it('checks compiled readiness against the expanded occurrence and authored step', () => {
  const validate = new Ajv2020({
    strict: false,
    validateFormats: false,
  }).compile(generateAcceptancePlanSchema());
  const firstStep = (wire: AcceptancePlan) =>
    wire.data.storyReadiness.find(({ storyId }) => storyId === 'direct-order')!
      .steps[0]!;
  expect(firstStep(plan)).toMatchObject({
    stepKey: 'direct-order#sign',
    status: 'compiled',
    stepSequence: 1,
  });

  const missing = structuredClone(plan);
  Reflect.deleteProperty(firstStep(missing), 'stepKey');
  expect(validate(missing)).toBe(false);
  expect(() => validateAcceptancePlan(missing)).toThrow(
    'ACCEPTANCE_PLAN_SHAPE',
  );

  for (const changes of [
    { stepKey: 'order-from-quotation#sign' },
    { stepId: 'another-author-step' },
    { stepSequence: 2 },
    { status: 'frontier' },
  ]) {
    const invalid = structuredClone(plan);
    Object.assign(firstStep(invalid), changes);
    expect(validate(invalid), JSON.stringify(changes)).toBe(true);
    expect(
      () => validateAcceptancePlan(invalid),
      JSON.stringify(changes),
    ).toThrow('ACCEPTANCE_PLAN_PROVENANCE');
  }

  const exceeded = structuredClone(plan);
  const report = exceeded.data.storyReadiness.find(
    ({ storyId }) => storyId === 'direct-order',
  )!;
  Object.assign(report, {
    steps: [],
    totalSteps: 0,
    modelingReadyPrefixLength: 0,
    fullyReady: false,
  });
  expect(() => validateAcceptancePlan(exceeded)).toThrow(
    'ACCEPTANCE_PLAN_PROVENANCE',
  );
});

it('validates a read-scoped plan without readiness for omitted business flows', () => {
  const { document, snapshot, deliveryPolicy, projection } = fixture;
  const storyId = document.readStories[0]!.id;
  const scoped = projectAcceptanceTests(
    document,
    snapshot.routes,
    storyId,
    snapshot.openapi,
    { delivery: snapshot, execution: projection.execution },
  );
  const wire = buildAcceptancePlan(document, scoped, undefined, deliveryPolicy);
  expect(validateAcceptancePlan(wire).data.flows.map(({ id }) => id)).toEqual([
    storyId,
  ]);
  expect(wire.data.storyReadiness).toEqual([]);
});

it('rejects missing resolved policy fields and out-of-range values at both wire boundaries', () => {
  const validate = new Ajv2020({
    strict: false,
    validateFormats: false,
  }).compile(generateAcceptancePlanSchema());
  const { execution, routePolicy } = plan.data;
  const fields: string[][] = [];
  function requiredFields(policy: Record<string, unknown>, path: string[]) {
    for (const [name, value] of Object.entries(policy)) {
      const location = [...path, name];
      fields.push(location);
      if (value && typeof value === 'object' && !Array.isArray(value))
        requiredFields(value as Record<string, unknown>, location);
    }
  }
  requiredFields({ auth: execution.auth, acceptance: execution.acceptance }, [
    'execution',
  ]);
  requiredFields(routePolicy, ['routePolicy']);
  for (const path of fields) {
    const invalid = structuredClone(plan);
    let parent: object = invalid.data;
    for (const segment of path.slice(0, -1))
      parent = Reflect.get(parent, segment);
    Reflect.deleteProperty(parent, path.at(-1)!);
    expect(validate(invalid), path.join('.')).toBe(false);
    expect(() => validateAcceptancePlan(invalid), path.join('.')).toThrow(
      'ACCEPTANCE_PLAN_SHAPE',
    );
  }
  for (const concurrency of [0, -1, 1.5, 33, '4', null]) {
    const invalid = structuredClone(plan);
    Reflect.set(invalid.data.execution.acceptance, 'concurrency', concurrency);
    expect(validate(invalid)).toBe(false);
    expect(() => validateAcceptancePlan(invalid)).toThrow(
      'ACCEPTANCE_PLAN_SHAPE',
    );
  }
});

it('rejects unknown nested wire fields while retaining arbitrary example JSON', () => {
  const validate = new Ajv2020({
    strict: false,
    validateFormats: false,
  }).compile(generateAcceptancePlanSchema());
  const wire = structuredClone(plan);
  const smoke = wire.data.stages.find(({ tier }) => tier === 'smoke')!;
  const example = Object.values(wire.data.exampleValues)[0]!;
  example.extra = { maxConcurreny: 1, result: [{ label: 'business value' }] };
  expect(validate(wire), JSON.stringify(validate.errors)).toBe(true);
  expect(validateAcceptancePlan(wire).data.exampleValues).toEqual(
    wire.data.exampleValues,
  );

  const navigations = wire.data.flows.flatMap(({ steps }) =>
    steps.map(({ navigation }) => navigation),
  );
  const records: [object, string, unknown][] = [
    [smoke, 'maxConcurreny', 1],
    [
      navigations.find(({ kind }) => kind === 'follow-location')!,
      'extra',
      true,
    ],
    [navigations.find(({ kind }) => kind === 'follow-hal')!, 'extra', true],
    [
      wire.data.flows.find(({ derivation }) => derivation)!.derivation!,
      'extra',
      true,
    ],
    [wire.data.networkCoverage, 'extra', true],
    [wire.data.networkCoverage.transition, 'extra', true],
  ];
  for (const [record, key, value] of records) {
    Reflect.set(record, key, value);
    expect(validate(wire)).toBe(false);
    expect(validate.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'additionalProperties',
        params: { additionalProperty: key },
      }),
    );
    expect(() => validateAcceptancePlan(wire)).toThrow('ACCEPTANCE_PLAN_SHAPE');
    Reflect.deleteProperty(record, key);
  }
});

it('keeps model and policy digests independent of each other and the snapshot category', () => {
  const published = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    { kind: 'published', artifactDigest: `sha256:${'a'.repeat(64)}` },
    fixture.deliveryPolicy,
  );
  const reordered = structuredClone(fixture.projection);
  reordered.execution.acceptance = {
    ...reordered.execution.acceptance,
    timeoutMs: 8000,
  };
  const changedPolicy = buildAcceptancePlan(
    fixture.document,
    reordered,
    clock,
    fixture.deliveryPolicy,
  );
  expect(changedPolicy.source.modelDigest).toBe(plan.source.modelDigest);
  expect(changedPolicy.source.policyDigest).not.toBe(plan.source.policyDigest);
  const changedStage = buildAcceptancePlan(
    fixture.document,
    {
      ...fixture.projection,
      stages: fixture.projection.stages.map((stage) =>
        stage.tier === 'smoke'
          ? { ...stage, bailOnFailure: false, maxConcurrency: 2 }
          : stage,
      ),
    },
    clock,
    fixture.deliveryPolicy,
  );
  expect(changedStage.source.policyDigest).not.toBe(plan.source.policyDigest);
  expect(changedStage.source.modelDigest).toBe(plan.source.modelDigest);
  expect(published.source).toMatchObject({
    modelDigest: plan.source.modelDigest,
    policyDigest: plan.source.policyDigest,
  });
  expect(acceptancePlanDigest(published)).not.toBe(acceptancePlanDigest(plan));
  expect(() => validateAcceptancePlan(published, plan.source)).toThrow(
    'ACCEPTANCE_PLAN_SNAPSHOT',
  );
  const differentModel = structuredClone(fixture.document);
  differentModel.manifest.name += ' comparison';
  expect(() =>
    buildAcceptancePlan(
      differentModel,
      fixture.projection,
      clock,
      fixture.deliveryPolicy,
    ),
  ).toThrow('ACCEPTANCE_PLAN_SNAPSHOT');
  const another = buildAcceptancePlan(
    differentModel,
    projectAcceptanceTests(
      differentModel,
      fixture.snapshot.routes,
      undefined,
      fixture.snapshot.openapi,
      { delivery: fixture.snapshot, execution: fixture.projection.execution },
    ),
    clock,
    fixture.deliveryPolicy,
  );
  expect(another.source.modelDigest).not.toBe(plan.source.modelDigest);
  expect(another.source.policyDigest).toBe(plan.source.policyDigest);
  expect(() => validateAcceptancePlan(another, plan.source)).toThrow(
    'ACCEPTANCE_PLAN_SNAPSHOT',
  );
});

it('rejects incorrect references, identities and contradictory bindings before either consumer acts', async () => {
  const preflight = vi.fn<Preflight>().mockResolvedValue(undefined);
  const invalidCases: [string, (sample: AcceptancePlan) => void][] = [
    [
      'REFERENCE',
      ({ data }) => data.flows[0]!.steps[0]!.dependencies.push('unknown-step'),
    ],
    ['REFERENCE', ({ data }) => data.flows.push(data.flows[0]!)],
    [
      'REFERENCE',
      ({ data }) => data.flows[0]!.steps.push(data.flows[0]!.steps[0]!),
    ],
    [
      'REFERENCE',
      ({ data }) =>
        (data.flows.find(
          ({ derivation }) => derivation,
        )!.derivation!.sourceStepRef = 'wrong'),
    ],
    [
      'BINDING',
      ({ data }) =>
        (data.flows
          .find(({ id }) => id === 'direct-order')!
          .steps.find(
            ({ occurrenceId }) => occurrenceId === 'direct-order#sign',
          )!.route.path = '/wrong-orders'),
    ],
    [
      'BINDING',
      ({ data }) =>
        (data.flows
          .find(({ id }) => id === 'direct-order')!
          .steps.find(
            ({ occurrenceId }) => occurrenceId === 'direct-order#sign',
          )!.assertions['$.total_amount_minor'] = 4501),
    ],
    ['OBLIGATION', ({ data }) => data.obligations.push(data.obligations[0]!)],
    ['OBLIGATION', ({ data }) => (data.obligations[0]!.occurrenceId = 'wrong')],
    [
      'OBLIGATION',
      ({ data }) => (data.obligations[0]!.requires = ['response.etag']),
    ],
    [
      'PROVENANCE',
      ({ data }) => {
        const flow = data.flows.find(
          ({ derivation }) =>
            derivation?.sourceFlowId === 'direct-order' &&
            derivation.distinguishingKey === 'total_amount_minor',
        )!;
        flow.derivation!.sourceStepRef = 'direct-order#pay';
      },
    ],
    ['SNAPSHOT', ({ data }) => data.execution.acceptance.concurrency++],
    [
      'SNAPSHOT',
      ({ data }) => {
        data.stages[0]!.bailOnFailure = false;
      },
    ],
    [
      'SNAPSHOT',
      ({ data }) => {
        data.stages[0]!.maxConcurrency = 2;
      },
    ],
    ['SHAPE', ({ data }) => data.stages.reverse()],
    [
      'PROVENANCE',
      ({ data }) => {
        data.flows.find(
          ({ derivation }) => derivation?.rule === 'auth.unauthenticated',
        )!.derivation!.rule = 'concurrency.singleton_race';
      },
    ],
    [
      'PROVENANCE',
      ({ data }) => {
        const flow = data.flows.find(
          ({ derivation }) => derivation?.rule === 'state.duplicate_singleton',
        )!;
        flow.derivation!.rule = 'state.deadline_expired';
      },
    ],
    [
      'PROVENANCE',
      ({ data }) => {
        const flow = data.flows.find(
          ({ derivation }) => derivation?.rule === 'idempotency.replay',
        )!;
        flow.derivation!.rule = 'idempotency.conflict';
      },
    ],
    [
      'PROVENANCE',
      ({ data }) => {
        const flow = data.flows.find(
          ({ derivation, steps }) => derivation && steps.length > 1,
        )!;
        flow.steps[0]!.asOf = '2001-01-01T00:00:00Z';
      },
    ],
    [
      'SHAPE',
      ({ data }) =>
        (data.exampleValues['invalid'] = { value: new Map() } as never),
    ],
    [
      'SHAPE',
      ({ data }) => (data.exampleValues['invalid'] = { value: Infinity }),
    ],
    [
      'SHAPE',
      ({ data }) =>
        Object.defineProperty(data.exampleValues, 'invalid', {
          value: () => 42,
        }),
    ],
  ];
  for (const [code, alter] of invalidCases) {
    const invalid = structuredClone(plan);
    alter(invalid);
    expect(() => renderAcceptancePlan(invalid), code).toThrow(
      `ACCEPTANCE_PLAN_${code}`,
    );
    await expect(
      prepareAcceptancePlan({
        current: { plan: invalid },
        suitePath: 'procurement',
        preflight,
      }),
      code,
    ).rejects.toThrow(`ACCEPTANCE_PLAN_${code}`);
  }
  await expect(
    prepareAcceptancePlan({
      current: {
        plan,
        expectedSource: {
          ...plan.source,
          modelDigest: `sha256:${'a'.repeat(64)}`,
        },
      },
      suitePath: 'procurement',
      preflight,
    }),
  ).rejects.toThrow('ACCEPTANCE_PLAN_SNAPSHOT');
  if (plan.source.kind !== 'live') throw Error('Missing live fixture identity');
  const differentRevision = {
    ...plan.source,
    revision: plan.source.revision + 1,
  };
  expect(() =>
    renderAcceptancePlan(plan, { expectedSource: differentRevision }),
  ).toThrow('ACCEPTANCE_PLAN_SNAPSHOT');
  const route = plan.data.flows[0]!.steps[0]!.route;
  const openapi = structuredClone(fixture.snapshot.openapi);
  delete openapi.paths[route.path];
  expect(() =>
    renderAcceptancePlan(plan, {
      indexContext: { delivery: { ...fixture.snapshot, openapi } },
    }),
  ).toThrow('ACCEPTANCE_PLAN_BINDING');
  await expect(
    prepareAcceptancePlan({
      current: { plan, openApi: openapi },
      suitePath: 'procurement',
      preflight,
    }),
  ).rejects.toThrow('ACCEPTANCE_PLAN_BINDING');
  expect(preflight).not.toHaveBeenCalled();
});

it('binds response definitions and the transitive content of local references before either consumer acts', async () => {
  const route = plan.data.flows
    .find(({ id }) => id === 'direct-order')!
    .steps.find(
      ({ occurrenceId }) => occurrenceId === 'direct-order#sign',
    )!.route;
  const openApi = structuredClone(fixture.snapshot.openapi);
  function response(document: typeof openApi) {
    const entry = document.paths[route.path]!.post!.responses!['201']!;
    if ('$ref' in entry) throw Error('Expected a concrete response');
    return entry.content![HAL_MEDIA_TYPE]!;
  }
  const changed = structuredClone(openApi);
  response(changed).schema = { type: 'string' };

  const parent = '#/components/schemas/TestResponse';
  const child = '#/components/schemas/Result~1value';
  response(openApi).schema = { $ref: parent };
  openApi.components.schemas.TestResponse = {
    type: 'object',
    properties: { value: { $ref: child } },
  };
  openApi.components.schemas['Result/value'] = {
    anyOf: [{ type: 'integer' }, { $ref: parent }],
  };
  const referenced = buildAcceptancePlan(
    fixture.document,
    { ...fixture.projection, openApi },
    clock,
    fixture.deliveryPolicy,
  );
  const equivalent = structuredClone(openApi);
  equivalent.components.schemas.TestResponse = {
    properties: { value: { $ref: child } },
    type: 'object',
  };
  equivalent.paths['/retired'] = {
    get: {
      operationId: 'retired',
      deprecated: true,
      responses: { 200: { description: 'Retired' } },
    },
  };
  expect(
    renderAcceptancePlan(referenced, {
      indexContext: { delivery: { ...fixture.snapshot, openapi: equivalent } },
    })[suiteManifest],
  ).toBeDefined();
  const mutated = structuredClone(openApi);
  mutated.components.schemas['Result/value'] = { type: 'string' };
  const unresolved = structuredClone(openApi);
  delete unresolved.components.schemas['Result/value'];
  const preflight = vi.fn<Preflight>().mockResolvedValue(undefined);
  for (const [candidate, document] of [
    [plan, changed],
    [referenced, mutated],
    [referenced, unresolved],
  ] as const) {
    expect(() =>
      renderAcceptancePlan(candidate, {
        indexContext: { delivery: { ...fixture.snapshot, openapi: document } },
      }),
    ).toThrow('ACCEPTANCE_PLAN_BINDING');
    await expect(
      prepareAcceptancePlan({
        current: { plan: candidate, openApi: document },
        suitePath: 'procurement',
        preflight,
      }),
    ).rejects.toThrow('ACCEPTANCE_PLAN_BINDING');
  }
  expect(preflight).not.toHaveBeenCalled();
  const mutableDocument = structuredClone(fixture.snapshot.openapi);
  const pending = prepareAcceptancePlan({
    current: { plan, openApi: mutableDocument },
    suitePath: 'procurement',
    exactFlowId: 'direct-order',
    authProfiles: commodityAuthProfiles,
    preflight,
  });
  response(mutableDocument).schema = {
    $ref: 'https://example.invalid/later.json',
  };
  const prepared = await pending;
  expect(() => {
    prepared.verificationPlan.data.policy.concurrency++;
  }).toThrow(TypeError);
  expect(preflight).not.toHaveBeenCalled();
});

it('reuses compiler-owned input while public readers reject later mutations to wire plans', () => {
  const compiled = compileAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
  expect(renderCompiledAcceptancePlan(compiled)).toEqual(
    renderAcceptancePlan(plan),
  );
  expect(() => {
    compiled.plan.data.stages[0]!.bailOnFailure = false;
  }).toThrow(TypeError);
  expect(() => renderCompiledAcceptancePlan({ ...compiled })).toThrow(
    'ACCEPTANCE_PLAN_SHAPE',
  );
  const mutable = structuredClone(plan);
  renderAcceptancePlan(mutable);
  mutable.data.stages[0]!.bailOnFailure = false;
  expect(() => renderAcceptancePlan(mutable)).toThrow(
    'ACCEPTANCE_PLAN_SNAPSHOT',
  );
});

it('rejects a separate Bruno suite and derives the collection target from the verified plan', () => {
  const { suite } = consumeAcceptancePlan(plan);
  const host = new URL(suite.execution.acceptance.targetHost).origin;
  const mismatched = structuredClone(suite);
  const differentHost = 'https://different-target.example';
  mismatched.execution.acceptance.targetHost = differentHost;
  expect(() =>
    Reflect.apply(acceptance.renderBrunoPlan, undefined, [plan, mismatched]),
  ).toThrow('ACCEPTANCE_PLAN_BINDING');
  expect(acceptance).not.toHaveProperty('renderAcceptanceSuite');

  const bruno = acceptance.renderBrunoPlan(plan, fixture.snapshot);
  expect(bruno.result.data.binding.data.planDigest).toBe(
    acceptancePlanDigest(plan),
  );
  const environment =
    bruno.result.data.files[bruno.result.data.binding.data.environmentFile];
  expect(environment).toContain(host);
  expect(environment).not.toContain(differentHost);
});

it('preserves the published indexed suite and Bruno requests, then runs the plan against the procurement reference server', async () => {
  const indexContext = { delivery: fixture.snapshot, model: fixture.document };
  const files = renderAcceptancePlan(plan, { indexContext });
  const published = join(
    exampleRoot('commodity-rfp'),
    '.evidence',
    'acceptance',
  );
  for (const [file, bytes] of Object.entries(files))
    if (!file.startsWith('index/'))
      expect(bytes, file).toBe(await readFile(join(published, file), 'utf8'));
  expect(parseSuite(files[suiteManifest]!).flows).toHaveLength(
    plan.data.flows.length,
  );
  for (const { id, total } of examples) {
    const request = Object.entries(files).find(
      ([path, text]) =>
        path.endsWith('.bru') && text.includes(`name: ${id}#sign\n`),
    );
    expect(request?.[1]).toContain(`res.body?.total_amount_minor: eq ${total}`);
  }
  const server = await startCommodityReferenceServer();
  onTestFinished(server.close);
  const runtime = {
    current: { plan, openApi: fixture.snapshot.openapi },
    suitePath: 'procurement',
    targetUrl: server.url,
    authProfiles: commodityAuthProfiles,
  };
  const expected = readOrderTotals(plan);
  for (const [i, { id, total }] of examples.entries()) {
    const report = await (
      await prepareAcceptancePlan({ ...runtime, exactFlowId: id })
    ).execute();
    expect(
      report.passed,
      JSON.stringify(report.steps.filter(({ passed }) => !passed)),
    ).toBe(true);
    expect(report.planDigest).toBe(acceptancePlanDigest(plan));
    expect(
      report.validation?.data.conclusion,
      JSON.stringify(
        report.validation?.data.items.filter(
          ({ observation }) => observation !== 'passed',
        ),
      ),
    ).toBe('passed');
    const step = report.steps.find(
      ({ occurrenceId }) => occurrenceId === `${id}#sign`,
    )!;
    expect(
      step.assertions.find(
        ({ obligationId }) => obligationId === expected[i]!.obligationId,
      ),
    ).toMatchObject({ expected: total, actual: total, passed: true });
  }
  const negative = plan.data.flows.find(
    ({ derivation }) =>
      derivation?.rule === 'input.forbidden_field' &&
      derivation.sourceFlowId === 'direct-order' &&
      derivation.distinguishingKey === 'total_amount_minor',
  )!;
  const rejected = await (
    await prepareAcceptancePlan({ ...runtime, exactFlowId: negative.id })
  ).execute();
  expect(rejected.passed).toBe(true);
  expect(rejected.validation?.data.conclusion).toBe('passed');
  expect(rejected.steps.at(-1)).toMatchObject({
    status: 422,
    assertions: expect.arrayContaining([
      expect.objectContaining({
        path: 'jsonpath.$.type',
        actual: expect.stringMatching(/^https:\/\/evidence\.local\/problems\//),
        obligationId: expect.any(String),
        passed: true,
      }),
    ]),
  });
  for (const rule of [
    'idempotency.replay',
    'idempotency.conflict',
    'concurrency.singleton_race',
    'cache.conditional_get',
  ] as const) {
    const flow = plan.data.flows.find(
      ({ derivation }) => derivation?.rule === rule,
    )!;
    const result = await (
      await prepareAcceptancePlan({ ...runtime, exactFlowId: flow.id })
    ).execute();
    expect(
      result.passed,
      `${rule}: ${JSON.stringify(result.steps.filter(({ passed }) => !passed))}`,
    ).toBe(true);
    expect(
      result.validation?.data.conclusion,
      JSON.stringify(
        result.validation?.data.items.filter(
          ({ observation }) => observation !== 'passed',
        ),
      ),
    ).toBe('passed');
    if (rule === 'concurrency.singleton_race') {
      const checks = result.steps
        .at(-1)!
        .assertions.filter(
          ({ path }) => path === 'race.winners' || path === 'race.conflicts',
        );
      expect(checks.map(({ obligationId }) => obligationId)).toEqual([
        expect.any(String),
        expect.any(String),
      ]);
      expect(checks[0]!.obligationId).not.toBe(checks[1]!.obligationId);
    }
  }
}, 15_000);

it('attributes a failed named payment read to the initiating poll obligation', async () => {
  const model = createAcceptanceModel();
  const request = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  if (request?.category !== 'evidence')
    throw Error('Missing async request fixture');
  request.asyncAcceptance = true;
  const delivery = buildDelivery(model, fixtureConfig.delivery);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery, execution: fixtureExecution },
  );
  const compiled = compileAcceptancePlan(
    model,
    projection,
    undefined,
    fixtureConfig.delivery,
  );
  const flow = compiled.suite.flows.find(({ id }) => id === 'payment')!;
  const submit = flow.steps.find(({ asyncPoll }) => asyncPoll)!;
  const result = submit.asyncPoll!.results.find(
    ({ name }) => name === 'confirmation.payment',
  )!;
  const obligation = compiled.plan.data.obligations.find(
    ({ flowId, occurrenceId, assertion }) =>
      flowId === flow.id &&
      occurrenceId === submit.ref &&
      assertion.kind === 'poll' &&
      assertion.target === result.name,
  )!;
  const stubs = await startContractStubs(
    {
      model,
      document: delivery.openapi,
      routes: delivery.routes,
      hypermedia: delivery.hypermedia,
      affordances: delivery.affordances,
      contextIds: [...new Set(flow.steps.map(({ contextRef }) => contextRef))],
    },
    flow,
  );
  let confirmationLocation: string | null = null;
  const writes = flow.steps.filter(({ route }) => route.method !== 'GET');
  let nextWrite = 0;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://localhost');
    if (req.method === 'GET' && url.pathname === confirmationLocation) {
      res.writeHead(404).end();
      return;
    }
    const write = req.method === 'GET' ? undefined : writes[nextWrite++];
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers))
      if (typeof value === 'string' && name !== 'host' && name !== 'connection')
        headers.set(name, value);
    if (write) headers.set('x-evidence-step', write.ref);
    const response = await fetch(
      stubs.address(
        write?.contextRef ?? submit.contextRef,
        url.pathname,
        url.search,
      ),
      {
        method: req.method,
        headers,
        ...(write && { body: await text(req) }),
      },
    );
    if (write?.ref === result.afterStepRef)
      confirmationLocation = response.headers.get('location');
    res
      .writeHead(response.status, Object.fromEntries(response.headers))
      .end(await response.text());
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    const closed = Promise.withResolvers<void>();
    server.close((error) => (error ? closed.reject(error) : closed.resolve()));
    server.closeAllConnections();
    await Promise.all([closed.promise, stubs.close()]);
  });
  const address = server.address();
  if (!address || typeof address === 'string')
    throw Error('Missing test server address');
  const report = await (
    await prepareAcceptancePlan({
      current: { plan: compiled.plan },
      suitePath: 'payment',
      exactFlowId: flow.id,
      targetUrl: `http://127.0.0.1:${address.port}`,
    })
  ).execute();
  expect(
    report.steps.find(({ occurrenceId }) => occurrenceId === submit.ref),
  ).toMatchObject({ passed: true });
  expect(
    report.steps.find(
      ({ occurrenceId }) => occurrenceId === result.afterStepRef,
    ),
  ).toMatchObject({
    passed: false,
    assertions: expect.arrayContaining([
      expect.objectContaining({
        path: 'result.ev:result[confirmation.payment].res.status',
        expected: 200,
        actual: 404,
        passed: false,
        initiatingOccurrenceId: submit.ref,
        obligationId: obligation.obligationId,
      }),
    ]),
  });
  expect(report.validation?.data.items).toContainEqual(
    expect.objectContaining({
      obligationId: obligation.obligationId,
      observation: 'failed',
      occurrence: { flowId: flow.id, occurrenceId: submit.ref },
    }),
  );
});

it('preserves async result bindings, version checks, counterexamples and skipped derivations through JSON', async () => {
  const model = createAcceptanceModel();
  const request = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  if (request?.category !== 'evidence')
    throw Error('Missing async request fixture');
  request.asyncAcceptance = true;
  const asyncPlan = buildAcceptancePlan(model, projectAcceptanceTests(model));
  const restored = validateAcceptancePlan(
    JSON.parse(JSON.stringify(asyncPlan)),
  );
  const flow = restored.data.flows.find(({ id }) => id === 'payment')!;
  const submit = flow.steps.find(({ asyncPoll }) => asyncPoll)!;
  expect(submit.asyncPoll?.results).toEqual([
    expect.objectContaining({
      name: 'confirmation.payment',
      afterStepRef: 'payment#confirmed',
      readerRoleRef: expect.any(String),
    }),
  ]);
  expect(
    restored.data.obligations.find(
      ({ flowId, occurrenceId, assertion }) =>
        flowId === flow.id &&
        occurrenceId === submit.occurrenceId &&
        assertion.kind === 'poll' &&
        assertion.target,
    ),
  ).toMatchObject({ assertion: { target: 'confirmation.payment' } });
  const result = submit.asyncPoll!.results[0]!;
  Reflect.set(result, 'readerRole', result.readerRoleRef);
  expect(() => validateAcceptancePlan(restored)).toThrow(
    'ACCEPTANCE_PLAN_SHAPE',
  );
  Reflect.deleteProperty(result, 'readerRole');
  submit.asyncPoll!.results[0]!.afterStepRef = 'missing';
  expect(() => validateAcceptancePlan(restored)).toThrow(
    'ACCEPTANCE_PLAN_REFERENCE',
  );

  const subscription = await loadExample('column-subscription');
  const compiled = projectAcceptanceTests(
    subscription.document,
    subscription.snapshot.routes,
    undefined,
    subscription.snapshot.openapi,
    {
      delivery: subscription.snapshot,
      execution: {
        ...subscription.projection.execution,
        acceptance: {
          ...subscription.projection.execution.acceptance,
          clockHeader: null,
        },
      },
    },
  );
  const subscriptionPlan = validateAcceptancePlan(
    JSON.parse(
      JSON.stringify(
        buildAcceptancePlan(
          subscription.document,
          compiled,
          undefined,
          subscription.deliveryPolicy,
        ),
      ),
    ),
  );
  expect(subscriptionPlan.data.skippedDerivations).toEqual(
    compiled.skippedDerivations,
  );
  expect(subscriptionPlan.data.skippedDerivations?.[0]).toMatchObject({
    sourceFlowId: expect.any(String),
    sourceStepRef: expect.any(String),
  });
  expect(
    subscriptionPlan.data.obligations.some(
      ({ assertion }) =>
        assertion.kind === 'if-match' && assertion.expected === 'stale',
    ),
  ).toBe(true);
  const counterexample = subscriptionPlan.data.flows.find(
    ({ counterexample }) => counterexample,
  )!;
  expect(counterexample.steps.at(-1)?.provenance).toMatchObject({
    purpose: 'negative',
  });
  expect(
    subscriptionPlan.data.obligations.find(
      ({ flowId, origin }) => flowId === counterexample.id && origin.caseId,
    ),
  ).toMatchObject({
    origin: {
      caseId: counterexample.counterexample!.counterexampleId,
      ruleRef: counterexample.counterexample!.ruleRef,
    },
  });
});
