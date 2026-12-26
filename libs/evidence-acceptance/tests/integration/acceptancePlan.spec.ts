import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { bruToEnvJsonV2, bruToJsonV2 } from '@usebruno/lang';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import { buildDelivery, HAL_MEDIA_TYPE } from '@evidence/api';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { writeDirectoryAtomically } from '@evidence/model-io';
import { digestOf } from '@evidence/model-core';
import { createAcceptanceModel } from '@evidence/api/testing';
import {
  acceptanceObligationPrefix,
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
  acceptanceRevision,
  prepareAcceptancePlan,
  type AcceptancePlanRunOptions,
} from '../../src/runner/index.js';
import { startContractStubs } from '../../src/runner/stubs/stubServer.js';
import {
  fixtureConfig,
  fixtureExecution,
} from '../support/renderRunnerFixture.js';
import {
  paymentProfiles,
  startPaymentServer,
} from '../support/paymentServer.mjs';
import {
  renderAcceptancePlan,
  renderCompiledAcceptancePlan,
} from '../../src/renderers/suiteRenderer.js';
import { suiteManifest } from '../../src/suite/schema.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import * as acceptance from '../../src/index.js';
import {
  loadExample,
  loadPaymentFixture,
} from '../support/fulfillmentExamples.js';

if (process.env.CI) vi.setConfig({ testTimeout: 15_000 });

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
type Preflight = NonNullable<AcceptancePlanRunOptions['preflight']>;

beforeAll(async () => {
  fixture = await loadExample('commodity-rfp');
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

it('persists a canonical plan and validates the generated JSON Schema with Ajv', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'evidence-acceptance-plan-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'plan.json');
  await writeFile(path, JSON.stringify(plan));
  const persisted: unknown = JSON.parse(await readFile(path, 'utf8'));
  const schema = generateAcceptancePlanSchema();
  const checkedIn = await readFile(
    new URL(
      '../../../evidence-acceptance-compiler/schemas/acceptance-plan.schema.json',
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
  const direct = restored.data.flows.find(({ id }) => id === 'direct-order')!;
  const sign = direct.steps.find(
    ({ occurrenceId }) => occurrenceId === 'direct-order#sign',
  )!;
  expect(restored.data.examples[sign.exampleRef!]).toMatchObject({
    origin: sign.provenance,
    value: { id: sign.generatedId, total_amount_minor: 4500 },
  });
  expect([
    ...new Set(restored.data.obligations.flatMap(({ requires }) => requires)),
  ]).toEqual(
    expect.arrayContaining([
      'request.conditional-get',
      'request.idempotency',
      'request.concurrent',
    ]),
  );
  expect(() =>
    validateAcceptancePlan({ ...restored, schemaVersion: 2 }),
  ).toThrow('ACCEPTANCE_PLAN_SHAPE');
  for (const invalid of [
    { ...restored, kind: 'OtherContract' },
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
      /ACCEPTANCE_PLAN_(KIND|SHAPE)/,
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
  const model = createAcceptanceModel();
  const policyPlan = buildAcceptancePlan(model, projectAcceptanceTests(model));
  const { execution, routePolicy } = policyPlan.data;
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
    const invalid = structuredClone(policyPlan);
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
    const invalid = structuredClone(policyPlan);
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
  const [original, example] = Object.entries(wire.data.examples).find(
    ([, fact]) =>
      fact.origin.storyId === 'direct-order' && fact.origin.stepRef === 'sign',
  )!;
  example.value.extra = {
    maxConcurreny: 1,
    result: [{ label: 'business value' }],
  };
  const updated = digestOf(example);
  delete wire.data.examples[original];
  wire.data.examples[updated] = example;
  for (const flow of wire.data.flows)
    for (const step of flow.steps)
      if (step.exampleRef === original) step.exampleRef = updated;
  expect(validate(wire), JSON.stringify(validate.errors)).toBe(true);
  const parsed = validateAcceptancePlan(wire);
  expect(parsed.data.examples).toEqual(wire.data.examples);
  expect(acceptancePlanDigest(parsed)).not.toBe(acceptancePlanDigest(plan));
  expect(acceptanceRevision({ plan: parsed }).revision).toEqual(
    acceptanceRevision({ plan }).revision,
  );
  expect(consumeAcceptancePlan(parsed).suite).toEqual(
    consumeAcceptancePlan(plan).suite,
  );
  const openApi = fixture.snapshot.openapi;
  const revised = structuredClone(openApi);
  revised.components.examples = {};
  const candidate = acceptanceRevision({ plan, openApi }).revision;
  expect(
    acceptanceRevision({ plan: parsed, openApi: revised }).revision,
  ).toEqual(candidate);
  revised.info.title += ' (new version)';
  expect(acceptanceRevision({ plan, openApi: revised }).revision).not.toEqual(
    candidate,
  );

  const navigations = wire.data.flows.flatMap(({ steps }) =>
    steps.map(({ navigation }) => navigation),
  );
  const records: [object, string, unknown][] = [
    [smoke, 'maxConcurreny', 1],
    [example, 'maxConcurreny', 1],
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
        (Object.values(data.examples)[0]!.value.invalid = new Map() as never),
    ],
    [
      'SHAPE',
      ({ data }) => (Object.values(data.examples)[0]!.value.invalid = Infinity),
    ],
    [
      'SHAPE',
      ({ data }) =>
        Object.defineProperty(data.examples, 'invalid', {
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
      delivery: { ...fixture.snapshot, openapi },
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
      delivery: { ...fixture.snapshot, openapi: equivalent },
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
        delivery: { ...fixture.snapshot, openapi: document },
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
    authProfiles: {
      primary: Object.fromEntries(
        fixture
          .flow('direct-order')
          .steps.map(({ actingRoleRef }) => [
            actingRoleRef,
            { actor: 'fixture-a' },
          ]),
      ),
    },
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
  expect(() =>
    consumeAcceptancePlan(compiled.plan, {
      ...compiled.plan.source,
      modelId: 'different-model',
    }),
  ).toThrow('ACCEPTANCE_PLAN_SNAPSHOT');
  expect(acceptancePlanDigest(compiled.plan)).toBe(digestOf(plan));
  const mutable = Object.freeze(structuredClone(plan));
  const before = acceptancePlanDigest(mutable);
  renderAcceptancePlan(mutable);
  mutable.data.stages[0]!.bailOnFailure = false;
  expect(acceptancePlanDigest(mutable)).not.toBe(before);
  expect(() => renderAcceptancePlan(mutable)).toThrow(
    'ACCEPTANCE_PLAN_SNAPSHOT',
  );
});

it('binds published operations and required obligations to exact Bruno occurrences', () => {
  const binding = acceptance.renderBrunoPlan(plan, fixture.snapshot).result.data
    .binding;
  const selections = [
    ['direct-order', 'sign'],
    ['order-from-quotation', 'sign'],
    ['direct-order', 'bill#discover'],
    [
      'direct-order__neg__sign__input-forbidden-field-total_amount_minor',
      'reject',
    ],
    ['direct-order__neg__bill__state-duplicate-singleton', 'reject'],
  ].map(([flowId, suffix]) => {
    const occurrenceId = `${flowId}#${suffix}`;
    const mapped = binding.data.flows
      .find((flow) => flow.flowId === flowId)!
      .steps.find((step) => step.occurrenceId === occurrenceId)!;
    const operation =
      fixture.snapshot.openapi.paths[mapped.path]![
        mapped.method.toLowerCase() as 'get' | 'post'
      ]!;
    const obligations = plan.data.obligations.filter(
      (item) => item.flowId === flowId && item.occurrenceId === occurrenceId,
    );
    const prefix = acceptanceObligationPrefix(flowId, occurrenceId);
    return { operation, mapped, obligations, prefix };
  });
  for (const { operation, mapped, obligations, prefix } of selections) {
    expect(operation.operationId).toBe(mapped.operationId);
    expect(obligations.length).toBeGreaterThan(0);
    expect(mapped.obligations.map((id) => `${prefix}${id}`)).toEqual(
      obligations.map(({ obligationId }) => obligationId).sort(),
    );
  }
  const [direct, quote] = selections;
  expect(direct!.mapped.path).not.toBe(quote!.mapped.path);
  expect(direct!.prefix).not.toBe(quote!.prefix);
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
  const direct = bruno.result.data.binding.data.flows.find(
    ({ flowId }) => flowId === 'direct-order',
  );
  const sign = direct?.steps.find(
    ({ occurrenceId }) => occurrenceId === 'direct-order#sign',
  );
  assert(sign);
  expect(sign.unsupported).toEqual(
    expect.arrayContaining(['location', 'identity']),
  );
  const amount = sign.obligations.find((id) =>
    id.includes('total_amount_minor'),
  );
  assert(amount);
  expect(sign.unsupported).not.toContain(amount);
});

it.each([
  ['clean', true, [], 'passed'],
  ['schema only', true, ['schema'], 'error'],
  ['schema only', false, ['schema'], 'failed'],
  ['wrong ID', true, ['identity'], 'failed'],
  ['schema and wrong ID', true, ['schema', 'identity'], 'error'],
  ['schema and wrong ID', false, ['schema', 'identity'], 'failed'],
  ['missing ID', true, ['schema', 'identity'], 'error'],
  ['missing ID', false, ['schema', 'identity'], 'failed'],
  ['wrong amount', true, ['amount'], 'failed'],
  ['fragmented self', true, ['identity'], 'failed'],
  ['malformed Location', true, ['identity'], 'failed'],
  ['invalid Location escape', true, ['schema', 'identity'], 'error'],
  [
    'schema and fragmented self',
    true,
    ['schema', 'identity', 'amount'],
    'error',
  ],
  [
    'schema and malformed Location',
    true,
    ['schema', 'identity', 'amount'],
    'error',
  ],
  [
    'schema and invalid Location escape',
    true,
    ['schema', 'identity', 'amount'],
    'error',
  ],
] as const)(
  'reports generated identity independently for a 201 response with %s (strict drift: %s)',
  async (mutation, strictDrift, failedKinds, conclusion) => {
    const extraCurrency = mutation.startsWith('schema');
    const malformedLocation = mutation.endsWith('malformed Location');
    const invalidLocationEscape = mutation.endsWith('invalid Location escape');
    const fragmentedSelf = mutation.endsWith('fragmented self');
    const wrongAmount =
      mutation === 'wrong amount' ||
      (extraCurrency &&
        (malformedLocation || invalidLocationEscape || fragmentedSelf));
    const fixture = await loadPaymentFixture();
    const plan = buildAcceptancePlan(
      fixture.document,
      fixture.projection,
      clock,
      fixture.deliveryPolicy,
    );
    const server = await startPaymentServer('none', {
      strictAuth: true,
      idempotency: true,
      change(call, status, body) {
        if (
          mutation === 'clean' ||
          call.method !== 'POST' ||
          !call.path.endsWith('/confirmation') ||
          status !== 201
        )
          return;
        const created: {
          id?: string;
          currency?: number;
          total_amount: number;
          _links: { self: { href: string } };
        } = JSON.parse(body.toString());
        if (extraCurrency) created.currency = 13;
        if (mutation.endsWith('wrong ID')) {
          const { id } = created;
          assert(id);
          created.id = `${id.slice(0, -1)}${id.endsWith('0') ? '1' : '0'}`;
        }
        if (mutation === 'missing ID') delete created.id;
        if (wrongAmount) created.total_amount = 499;
        const { self } = created._links;
        if (fragmentedSelf) self.href += '#fragment';
        if (malformedLocation) {
          // A valid escape for an incomplete UTF-8 sequence isolates ID decoding.
          self.href = self.href.replace(/[^/]+$/, '%C3');
        }
        if (invalidLocationEscape) self.href += '?bad=%ZZ';
        return {
          status,
          body: Buffer.from(JSON.stringify(created)),
          ...((malformedLocation || invalidLocationEscape) && {
            headers: { location: self.href },
          }),
        };
      },
    });
    onTestFinished(server.close);
    const report = await (
      await prepareAcceptancePlan({
        current: { plan, openApi: fixture.snapshot.openapi },
        suitePath: 'procurement',
        targetUrl: server.url,
        exactFlowId: 'payment',
        authProfiles: paymentProfiles(),
        concurrency: 1,
        strictDrift,
      })
    ).execute();
    const confirmation = report.steps.find(
      ({ occurrenceId }) => occurrenceId === 'payment#confirmed',
    );
    assert(confirmation);
    expect(
      server.calls.filter(
        ({ method, path }) =>
          method === 'POST' && path.endsWith('/confirmation'),
      ),
    ).toHaveLength(1);
    expect(confirmation).toMatchObject({
      occurrenceId: 'payment#confirmed',
      status: 201,
      errored: false,
    });
    expect(confirmation.failureDetails).toBeUndefined();
    const obligations = plan.data.obligations.filter(
      ({ flowId, occurrenceId }) =>
        flowId === 'payment' && occurrenceId === confirmation.occurrenceId,
    );
    const idEquality = obligations.find(
      ({ assertion }) =>
        assertion.kind === 'json-equal' && assertion.target === '$["id"]',
    );
    const amountEquality = obligations.find(
      ({ assertion }) =>
        assertion.kind === 'json-equal' &&
        assertion.target === '$["total_amount"]',
    );
    assert(idEquality && amountEquality);
    expect(
      confirmation.assertions.find(
        ({ obligationId }) => obligationId === amountEquality.obligationId,
      ),
    ).toMatchObject({
      expected: 500,
      actual: wrongAmount ? 499 : 500,
      passed: !wrongAmount,
    });
    const expectedFailures = obligations
      .filter(
        ({ assertion, obligationId }) =>
          failedKinds.some((kind) => kind === assertion.kind) ||
          (wrongAmount && obligationId === amountEquality.obligationId),
      )
      .map(({ obligationId }) => obligationId);
    const { items, evidence, disposition, findings } = report.validation.data;
    const identityFailed = failedKinds.some((kind) => kind === 'identity');
    expect(
      items
        .filter(({ observation }) => observation === 'failed')
        .map(({ obligationId }) => obligationId),
    ).toEqual(expectedFailures);
    expect(
      items
        .filter(({ observation }) => observation === 'missing')
        .map(({ obligationId }) => obligationId),
    ).toEqual(identityFailed ? [idEquality.obligationId] : []);
    expect(
      evidence.find(
        ({ obligationId }) => obligationId === idEquality.obligationId,
      )?.observation,
    ).toBe(identityFailed ? undefined : 'passed');
    const driftPaths = extraCurrency ? ['/currency'] : [];
    if (invalidLocationEscape) driftPaths.push('/header/location');
    if (mutation === 'missing ID') driftPaths.push('/id');
    expect(confirmation.driftIssues?.map(({ path }) => path) ?? []).toEqual(
      driftPaths,
    );
    expect(report.validation.data.conclusion).toBe(conclusion);
    expect(findings.map(({ code }) => code)).toEqual(
      conclusion === 'error' ? ['ACCEPTANCE_STRICT_DRIFT'] : [],
    );
    const flowPassed =
      !identityFailed && !wrongAmount && conclusion !== 'error';
    expect(report.passed).toBe(flowPassed);
    expect(disposition.allowContinue).toBe(conclusion === 'passed');
  },
);

it('reports an invalid replay Location alongside response schema drift', async () => {
  const fixture = await loadPaymentFixture();
  const plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
  const flow = plan.data.flows.find(
    ({ derivation }) =>
      derivation?.rule === 'idempotency.replay' &&
      derivation.sourceFlowId === 'payment' &&
      derivation.sourceStepRef === 'payment#signed',
  );
  assert(flow);
  let signResponses = 0;
  const server = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
    change(call, status, body) {
      if (
        call.method !== 'POST' ||
        call.path !== '/agreements' ||
        status !== 201 ||
        ++signResponses !== 2
      )
        return;
      const created = JSON.parse(body.toString());
      created.currency = 13;
      return {
        status,
        body: Buffer.from(JSON.stringify(created)),
        headers: { location: `${created._links.self.href}#fragment` },
      };
    },
  });
  onTestFinished(server.close);
  const report = await (
    await prepareAcceptancePlan({
      current: { plan, openApi: fixture.snapshot.openapi },
      suitePath: 'procurement',
      targetUrl: server.url,
      exactFlowId: flow.id,
      authProfiles: paymentProfiles(),
      concurrency: 1,
      strictDrift: true,
    })
  ).execute();
  expect(signResponses).toBe(2);
  const [sign] = report.steps;
  assert(sign);
  expect(sign).toMatchObject({ status: 201, passed: false, errored: false });
  expect(
    sign.assertions.filter(({ passed }) => !passed).map(({ path }) => path),
  ).toEqual(['replay.Location', 'Location', 'schema']);
  expect(sign.assertions).toContainEqual(
    expect.objectContaining({ path: 'replay.id', passed: true }),
  );
  expect(report.validation.data.findings.map(({ code }) => code)).toEqual([
    'ACCEPTANCE_STRICT_DRIFT',
  ]);
});

it('skips payment writes when signing returns an invalid Location', async () => {
  const fixture = await loadPaymentFixture();
  const plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
  const server = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
    change({ method, path }, status, body) {
      if (method === 'POST' && path === '/agreements' && status === 201) {
        return { status, body, headers: { location: '/agreements/%C3' } };
      }
      return undefined;
    },
  });
  onTestFinished(server.close);
  const report = await (
    await prepareAcceptancePlan({
      current: { plan, openApi: fixture.snapshot.openapi },
      suitePath: 'procurement',
      targetUrl: server.url,
      exactFlowId: 'payment',
      authProfiles: paymentProfiles(),
    })
  ).execute();
  expect(report.passed).toBe(false);
  expect(
    report.steps.find(
      ({ occurrenceId }) => occurrenceId === 'payment#requested',
    ),
  ).toMatchObject({ skipped: true, assertions: [] });
  expect(report.validation.data.items).toContainEqual(
    expect.objectContaining({
      observation: 'skipped',
      code: 'ACCEPTANCE_DEPENDENCY_SKIPPED',
      reason: expect.stringContaining('payment#signed'),
    }),
  );
  expect(server.calls).toEqual([{ method: 'POST', path: '/agreements' }]);
});

it('aborts an in-flight generated-ID response without returning a partial validation decision', async () => {
  const fixture = await loadPaymentFixture();
  const plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
  const controller = new AbortController();
  const reason = new Error('cancelled during signing');
  const server = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
    change({ method, path }, status) {
      if (method === 'POST' && path === '/agreements' && status === 201)
        controller.abort(reason);
    },
  });
  onTestFinished(server.close);
  const prepared = await prepareAcceptancePlan({
    current: { plan, openApi: fixture.snapshot.openapi },
    suitePath: 'procurement',
    targetUrl: server.url,
    exactFlowId: 'payment',
    authProfiles: paymentProfiles(),
    concurrency: 1,
    signal: controller.signal,
  });
  await expect(prepared.execute()).rejects.toBe(reason);
  expect(server.calls.filter(({ method }) => method === 'POST')).toEqual([
    { method: 'POST', path: '/agreements' },
  ]);
});

it.each(['bearer', 'apiKey'] as const)(
  'maps the actual %s request placeholders to each role and identity slot',
  (scheme) => {
    const { delivery: policy, acceptance: config } =
      workspaceConfigSchema.parse({
        delivery: { ...fixture.deliveryPolicy, auth: { scheme } },
        acceptance: fixture.projection.execution.acceptance,
      });
    const delivery = buildDelivery(fixture.document, policy);
    const projection = projectAcceptanceTests(
      fixture.document,
      delivery.routes,
      undefined,
      delivery.openapi,
      { delivery, execution: { auth: policy.auth, acceptance: config } },
    );
    const compiled = compileAcceptancePlan(
      fixture.document,
      projection,
      clock,
      policy,
    );
    const { result, layout } = acceptance.renderBrunoPlan(compiled, delivery);
    const { binding, files } = result.data;
    const environment = files[binding.data.environmentFile];
    assert(environment);
    const { variables } = bruToEnvJsonV2(environment);
    const credentials = variables.filter(({ name }) =>
      name.startsWith('auth_'),
    );
    const readme = files['README.md'];
    assert(readme);
    const roles = new Set<string>();
    const mapped = new Map<string, string>();
    const covered = new Set<string>();
    const header =
      policy.auth.scheme === 'apiKey'
        ? policy.auth.apiKeyHeader
        : 'Authorization';
    for (const { flow, requestPaths } of layout) {
      for (const [index, step] of flow.steps.entries()) {
        const actorSlot = step.actorSlot ?? 'primary';
        const role = step.actingRoleRef;
        const authenticated =
          !step.omitAuth && step.route.requiresAuth !== false;
        const key = JSON.stringify([role, actorSlot, authenticated]);
        if (covered.has(key)) continue;
        covered.add(key);
        const path = requestPaths[index];
        assert(path);
        const source = files[path];
        assert(source);
        const request = bruToJsonV2(source);
        const value = request.headers?.find(
          ({ name }) => name === header,
        )?.value;
        if (!authenticated) {
          expect(value).toBeUndefined();
          continue;
        }
        const variable = /^(?:Bearer )?\{\{(auth_\w+)\}\}$/.exec(
          value ?? '',
        )?.[1];
        assert(variable);
        expect(value).toBe(
          `${scheme === 'bearer' ? 'Bearer ' : ''}{{${variable}}}`,
        );
        roles.add(role);
        const row = `| \`${variable}\` | ${role} | \`${actorSlot}\` |`;
        expect(readme).toContain(row);
        expect(mapped.has(variable)).toBe(false);
        mapped.set(variable, row);
      }
    }
    expect(roles.size).toBeGreaterThan(1);
    expect(
      [...mapped.values()].some((row) => row.endsWith('| `foreign` |')),
    ).toBe(true);
    expect(credentials).toEqual(
      [...mapped.keys()]
        .sort()
        .map((name) => ({ name, value: '', enabled: true, secret: true })),
    );
    expect(
      binding.data.environmentPlaceholders.filter((name) =>
        name.startsWith('auth_'),
      ),
    ).toEqual(credentials.map(({ name }) => name));
    expect(readme.match(/^\| `auth_.+$/gm)?.sort()).toEqual(
      [...mapped.values()].sort(),
    );
  },
);

it('runs a published payment plan and its HTTP defenses after reading the Bruno collection from disk', async () => {
  const fixture = await loadPaymentFixture();
  const plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    clock,
    fixture.deliveryPolicy,
  );
  const files = renderAcceptancePlan(plan, { delivery: fixture.snapshot });
  const suitePath = await mkdtemp(join(tmpdir(), 'evidence-payment-plan-'));
  onTestFinished(() => rm(suitePath, { recursive: true, force: true }));
  writeDirectoryAtomically(suitePath, files);
  const diskPlan = await readAcceptanceSuite(suitePath);
  expect(diskPlan).toEqual(plan);
  const binding = acceptance.projectBrunoImplementation(plan, fixture.snapshot)
    .data.binding;
  expect(
    JSON.parse(
      await readFile(join(suitePath, 'bruno-tool-binding.json'), 'utf8'),
    ),
  ).toEqual(binding);
  expect(files['README.md']).toContain(acceptancePlanDigest(plan));
  expect(files['README.md']).toContain('--env-var "host=$BRUNO_TEST_HOST"');
  const requests = Object.keys(files).filter((file) =>
    /\/\d{3,}-[^/]+\.bru$/.test(file),
  );
  expect(requests.length).toBeGreaterThan(0);
  for (const file of requests) {
    const { meta, http } = bruToJsonV2(
      await readFile(join(suitePath, file), 'utf8'),
    );
    expect(meta?.name, file).toBeTruthy();
    expect(http?.url, file).toMatch(/^\{\{[A-Za-z_][A-Za-z0-9_]*\}\}/);
  }
  const payment = binding.data.flows.find(({ flowId }) => flowId === 'payment');
  assert(payment?.entry.status === 'available');
  const confirmation = payment.steps.find(
    ({ occurrenceId }) => occurrenceId === 'payment#confirmed',
  );
  assert(confirmation?.requestCount);
  const path = payment.entry.requestFiles[confirmation.requestCount - 1];
  assert(path);
  const request = await readFile(
    join(suitePath, payment.entry.folder, path),
    'utf8',
  );
  expect(bruToJsonV2(request).http?.method.toUpperCase()).toBe('POST');
  expect(request).toContain('res.body?.total_amount: eq 500');

  const server = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
  });
  onTestFinished(server.close);
  const authProfiles = paymentProfiles();
  const runtime = {
    current: { plan: diskPlan, openApi: fixture.snapshot.openapi },
    suitePath,
    targetUrl: server.url,
    authProfiles: {
      ...authProfiles,
      primary: {
        ...authProfiles.primary,
        // The generated forbidden-role case reuses a valid actor with the wrong role header.
        'role.unauthorized': Object.values(authProfiles.primary)[0]!,
      },
    },
  };
  const report = await (
    await prepareAcceptancePlan({ ...runtime, exactFlowId: 'payment' })
  ).execute();
  expect(
    report.passed,
    JSON.stringify(report.steps.filter(({ passed }) => !passed)),
  ).toBe(true);
  expect(report.planDigest).toBe(acceptancePlanDigest(plan));
  expect(report.validation.data.conclusion).toBe('passed');
  expect(
    report.steps.find(
      ({ occurrenceId }) => occurrenceId === 'payment#confirmed',
    )?.assertions,
  ).toContainEqual(
    expect.objectContaining({
      path: 'jsonpath.$["total_amount"]',
      expected: 500,
      actual: 500,
      passed: true,
    }),
  );
  expect(server.calls).toEqual([
    { method: 'POST', path: '/agreements' },
    { method: 'GET', path: expect.stringMatching(/^\/agreements\/[^/]+$/) },
    {
      method: 'POST',
      path: expect.stringMatching(/^\/agreements\/[^/]+\/payments$/),
    },
    {
      method: 'GET',
      path: expect.stringMatching(/^\/payment-requests\/[^/]+$/),
    },
    {
      method: 'POST',
      path: expect.stringMatching(/^\/payment-requests\/[^/]+\/confirmation$/),
    },
  ]);

  for (const rule of [
    'input.forbidden_field',
    'idempotency.replay',
    'idempotency.conflict',
    'concurrency.singleton_race',
    'cache.conditional_get',
    'auth.unauthenticated',
    'auth.forbidden_role',
    'auth.foreign_instance',
  ] as const) {
    const flow = plan.data.flows.find(
      ({ derivation }) =>
        derivation?.rule === rule &&
        (rule !== 'input.forbidden_field' ||
          derivation.distinguishingKey === 'total_amount'),
    );
    assert(flow, rule);
    const result = await (
      await prepareAcceptancePlan({ ...runtime, exactFlowId: flow.id })
    ).execute();
    expect(
      result.passed,
      `${rule}: ${JSON.stringify(result.steps.filter(({ passed }) => !passed))}`,
    ).toBe(true);
    expect(result.validation.data.conclusion).toBe('passed');
    const resultStep = result.steps.at(-1)!;
    if (rule === 'input.forbidden_field') {
      expect(resultStep.status).toBe(422);
      expect(resultStep.assertions).toContainEqual(
        expect.objectContaining({
          path: 'jsonpath.$.type',
          actual: expect.stringMatching(
            /^https:\/\/evidence\.local\/problems\/.*forbidden/i,
          ),
          obligationId: expect.any(String),
          passed: true,
        }),
      );
    }
    if (rule === 'concurrency.singleton_race') {
      const checks = resultStep.assertions.filter(
        ({ path }) => path === 'race.winners' || path === 'race.conflicts',
      );
      expect(checks).toHaveLength(2);
      expect(new Set(checks.map(({ obligationId }) => obligationId)).size).toBe(
        2,
      );
    }
  }
}, 30_000);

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
