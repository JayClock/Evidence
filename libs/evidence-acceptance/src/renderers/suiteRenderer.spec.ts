import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFixtureModel } from '../../tests/support/fulfillmentExamples.js';
import { assert, expect, it, onTestFinished } from 'vitest';
import { buildDelivery } from '@evidence/api';

import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { prepareAcceptancePlan } from '../runner/index.js';
import { assertAcceptanceDelivery } from './acceptanceDelivery.js';
import { fingerprintFlow, selectAcceptanceFlows } from '../suite/selection.js';
import { createAcceptanceModel } from '@evidence/api/testing';
import {
  acceptancePlanDigest,
  compileAcceptancePlan,
  projectAcceptanceTests,
  type AcceptancePlanFlow,
} from '@evidence/acceptance-compiler';
import {
  consumeSuitePlan,
  parseSuite,
  suiteManifest,
} from '../suite/schema.js';
import {
  renderAcceptanceManifest,
  renderCompiledAcceptancePlan,
} from './suiteRenderer.js';
import { renderBruno } from './bruno/brunoRenderer.js';

it('writes the complete compiled plan and retains ordered flows, source, occurrences and obligations', () => {
  const model = createAcceptanceModel();
  const delivery = buildDelivery(model);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  const compiled = compileAcceptancePlan(model, projection, {
    kind: 'live',
    generation: 'native-manifest',
    revision: 4,
  });
  const files = renderCompiledAcceptancePlan(compiled, delivery);
  const text = files[suiteManifest]!;
  expect(JSON.parse(text)).toEqual(compiled.plan);
  const persisted = parseSuite(text);
  expect(acceptancePlanDigest(persisted)).toBe(
    acceptancePlanDigest(compiled.plan),
  );
  expect(persisted.data.flows.flatMap(({ steps }) => steps)).toEqual(
    compiled.plan.data.flows.flatMap(({ steps }) => steps),
  );
  expect(persisted.data.obligations.length).toBeGreaterThan(0);
  expect(Object.isFrozen(persisted.data.flows[0]!.steps[0])).toBe(true);
  assertAcceptanceDelivery(compiled, files);
  for (const malformed of [
    text.trimEnd(),
    text + '\n',
    text.slice(0, -2) + ' \n',
  ]) {
    expect(() =>
      assertAcceptanceDelivery(compiled, {
        ...files,
        [suiteManifest]: malformed,
      }),
    ).toThrow(
      `DEFAULT_PRODUCT_OUTPUT: required or invalid .evidence/acceptance/${suiteManifest}`,
    );
  }
  const altered = structuredClone(persisted);
  Object.values(altered.data.examples)[0]!.value.amount = 1;
  expect(() =>
    assertAcceptanceDelivery(compiled, {
      ...files,
      [suiteManifest]: renderAcceptanceManifest(altered),
    }),
  ).toThrow(
    `DEFAULT_PRODUCT_OUTPUT: required or invalid .evidence/acceptance/${suiteManifest}`,
  );
});

it('checks Bruno handoff and runnable requests without a separate index', () => {
  const model = createAcceptanceModel();
  const delivery = buildDelivery(model);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  const compiled = compileAcceptancePlan(model, projection);
  const files = renderCompiledAcceptancePlan(compiled, delivery);
  expect(
    Object.keys(files).filter((file) => file.startsWith('index/')),
  ).toEqual([]);
  expect(files['README.md']).toContain(
    '.evidence/delivery/implementation/manifest.json',
  );
  expect(files['README.md']).toContain(
    '.evidence/delivery/implementation/triage.json',
  );
  expect(files['README.md']).not.toContain('index/');
  assertAcceptanceDelivery(compiled, files);

  const request = Object.keys(files).find(
    (file) =>
      /\/\d{3,}-[^/]+\.bru$/.test(file) &&
      !files[file]!.includes('evidenceChecks.summary('),
  );
  assert(request);
  for (const [file, content] of [
    [request, ''],
    ['bruno-tool-binding.json', '{}'],
  ] as const) {
    expect(() =>
      assertAcceptanceDelivery(compiled, { ...files, [file]: content }),
    ).toThrow(
      `DEFAULT_PRODUCT_OUTPUT: required or invalid .evidence/acceptance/${file}`,
    );
  }
});

it('refuses indexed, mixed, unknown-version and incomplete plans at the disk boundary', () => {
  const model = createAcceptanceModel();
  const plan = compileAcceptancePlan(model, projectAcceptanceTests(model)).plan;
  const indexed = { projection: plan.data, stepDefinitions: [] };
  const missingStep = structuredClone(plan);
  Reflect.deleteProperty(missingStep.data.flows[0]!.steps[0]!, 'provenance');
  const wrongSchema = structuredClone(plan);
  wrongSchema.data.flows[0]!.steps[0]!.responseSchemaRef = 'missing';
  const ordinalStep = structuredClone(plan);
  Reflect.set(ordinalStep.data.flows[0]!.steps, '0', 0);
  const invalid = [
    [indexed, 'Expected AcceptancePlan'],
    [{ ...plan, ...indexed }, 'Invalid plan field'],
    [{ ...plan, schemaVersion: 18 }, 'Invalid plan field'],
    [missingStep, 'provenance'],
    [wrongSchema, 'Unknown response schema'],
    [ordinalStep, 'data.flows.0.steps.0'],
  ] as const;
  for (const [raw, error] of invalid)
    expect(() => parseSuite(JSON.stringify(raw))).toThrow(error);
});

it('rejects old or mixed plans, duplicate members and invalid example references', () => {
  const model = createAcceptanceModel();
  const plan = compileAcceptancePlan(model, projectAcceptanceTests(model)).plan;
  const { examples, ...oldData } = plan.data;
  for (const data of [oldData, plan.data])
    expect(() =>
      parseSuite(
        JSON.stringify({ ...plan, data: { ...data, exampleValues: {} } }),
      ),
    ).toThrow(/Run evidence export/);
  const bytes = JSON.stringify(plan);
  expect(() =>
    parseSuite(bytes.replace('"examples":', '"ex\\u0061mples":{},"examples":')),
  ).toThrow('Duplicate JSON member');
  const first = plan.data.flows[0]!.steps[0]!;
  const ref = first.exampleRef!;
  expect(() =>
    parseSuite(bytes.replace(`"${ref}":`, `"${ref}":{},"${ref}":`)),
  ).toThrow('Duplicate JSON member');
  const wrong = Object.keys(examples).find((key) => key !== ref)!;
  for (const exampleRef of [undefined, `sha256:${'0'.repeat(64)}`, wrong]) {
    const changed = structuredClone(plan);
    changed.data.flows[0]!.steps[0]!.exampleRef = exampleRef;
    expect(() => parseSuite(JSON.stringify(changed))).toThrow(
      /ACCEPTANCE_PLAN_(REFERENCE|PROVENANCE)/,
    );
  }
  const changed = structuredClone(plan);
  changed.data.examples[ref]!.value.amount = 123;
  expect(() => parseSuite(JSON.stringify(changed))).toThrow('Changed example');
});

it('refuses template injection in literal example data', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  projection.flows[0]!.steps[0]!.inputs['id'] = '${{env.host}}';
  expect(() => renderBruno(projection)).toThrow('TEST_TEMPLATE_UNSUPPORTED');
});

async function projectColumnSubscription(clockHeader?: null) {
  const document = await readFixtureModel('column-subscription');
  const { routes, openapi } = buildDelivery(document);
  const { delivery, acceptance } = workspaceConfigSchema.parse({
    acceptance: { clockHeader },
  });
  const projection = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
    {
      execution: { auth: delivery.auth, acceptance },
    },
  );
  return { projection, document, delivery };
}

it('validates and round-trips skipped derivation sources in manifest and report JSON', async () => {
  const { projection, document, delivery } =
    await projectColumnSubscription(null);
  const compiled = compileAcceptancePlan(
    document,
    projection,
    undefined,
    delivery,
  );
  const parsed = parseSuite(renderAcceptanceManifest(compiled.plan));
  const skips = projection.skippedDerivations!;
  const deadline = skips.find(({ rule }) => rule === 'state.deadline_expired')!;
  expect(parsed.data.skippedDerivations).toEqual(skips);

  const server = createServer((_request, response) =>
    response.writeHead(204).end(),
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => server[Symbol.asyncDispose]());
  const address = server.address();
  assert(address && typeof address !== 'string');
  const prepared = await prepareAcceptancePlan({
    suitePath: suiteManifest,
    targetUrl: `http://127.0.0.1:${address.port}`,
    current: { plan: parsed },
    baseline: { plan: parsed },
    gate: 'dod',
  });
  const report = await prepared.execute();
  expect(report.steps).toEqual([]);
  expect(JSON.parse(JSON.stringify(report)).skippedDerivations).toEqual(skips);

  const other = parsed.data.flows.find(
    ({ origin, steps }) =>
      origin === 'authored' &&
      !steps.some(
        ({ occurrenceId }) => occurrenceId === deadline.sourceStepRef,
      ),
  )!;
  const invalid: [Partial<typeof deadline>, string][] = [
    [{ sourceFlowId: undefined }, 'sourceFlowId'],
    [{ sourceStepRef: undefined }, 'sourceStepRef'],
    [
      { sourceFlowId: 'missing' },
      "Acceptance source flow 'missing' must be authored",
    ],
    [{ sourceStepRef: 'missing' }, "Unknown acceptance source step 'missing'"],
    [
      { sourceFlowId: other.id },
      `Unknown acceptance source step '${deadline.sourceStepRef}' in flow '${other.id}'`,
    ],
  ];
  for (const origin of ['derived', 'rule_counterexample'] as const) {
    const { id, steps } = parsed.data.flows.find(
      (flow) => flow.origin === origin,
    )!;
    invalid.push([
      { sourceFlowId: id, sourceStepRef: steps[0]!.occurrenceId },
      `Acceptance source flow '${id}' must be authored`,
    ]);
  }
  const manifest = structuredClone(parsed);
  for (const [changes, error] of invalid) {
    manifest.data.skippedDerivations = [{ ...deadline, ...changes }];
    expect(() => parseSuite(JSON.stringify(manifest))).toThrow(error);
  }
}, 45_000);

it('round-trips derived rejections and selects them without running their parent flow', async () => {
  const { projection, document, delivery } = await projectColumnSubscription();
  const files = renderCompiledAcceptancePlan(
    compileAcceptancePlan(document, projection, undefined, delivery),
  );
  const { suite: parsed } = consumeSuitePlan(parseSuite(files[suiteManifest]!));
  const flows = selectAcceptanceFlows(parsed, {
    tiers: ['derived_negative'],
  }).flows;
  expect(flows.map(({ id }) => id)).toEqual(
    projection.flows
      .filter(({ tier }) => tier === 'derived_negative')
      .map(({ id }) => id),
  );
  expect(flows.length).toBeGreaterThan(0);
  for (const flow of flows) {
    expect(fingerprintFlow({ ...flow, origin: 'authored' })).not.toBe(
      fingerprintFlow(flow),
    );
  }
  expect(parsed.flows).toHaveLength(projection.flows.length);
  expect(files['30-derived-neg/folder.bru']).toBeDefined();
  const negatives = flows.filter(
    ({ steps }) =>
      !steps.some((step) => step.idempotencyMode || step.raceCount),
  );
  expect(
    Object.keys(files).filter(
      (path) =>
        path.startsWith('30-') && /^30[^/]+\/[^/]+\/folder\.bru$/.test(path),
    ),
  ).toEqual(
    negatives.map(
      ({ id }) => `30-derived-neg/${encodeURIComponent(id)}/folder.bru`,
    ),
  );
}, 45_000);

it('validates negative provenance within the named authored flow', async () => {
  const { document, projection, delivery } = await projectColumnSubscription();
  const compiled = compileAcceptancePlan(
    document,
    projection,
    undefined,
    delivery,
  );
  const parsed = parseSuite(renderAcceptanceManifest(compiled.plan));
  const { flows } = parsed.data;
  const read = flows.find(
    ({ id }) => id === 'read.context-content-subscription-7a9541634335',
  )!;
  const derived = flows.find(
    ({ derivation }) => derivation && derivation.sourceFlowId !== read.id,
  )!;
  const checked = flows.find(
    ({ counterexample }) =>
      counterexample?.sourceFlowId === 'journey-subscribe-prepaid',
  )!;
  const derivation = derived.derivation!;
  const counterexample = checked.counterexample!;
  const source = flows.find(({ id }) => id === derivation.sourceFlowId)!;
  const journey = flows.find(({ id }) => id === counterexample.sourceFlowId)!;
  for (const { steps } of [journey, read]) {
    expect(
      steps.filter(
        ({ occurrenceId }) => occurrenceId === counterexample.sourceStepRef,
      ),
    ).toHaveLength(1);
  }
  const sourceRefs = new Set(
    source.steps.map(({ occurrenceId }) => occurrenceId),
  );
  const foreignRef = read.steps.find(
    ({ occurrenceId }) => !sourceRefs.has(occurrenceId),
  )!.occurrenceId;
  const invalidMetadata = 'Invalid acceptance provenance metadata';
  const invalidTier = 'Invalid acceptance origin for tier';
  const mismatchedParent = 'must match parent flow';
  const unknownStep = 'Unknown acceptance source step';
  const invalidCases: [
    AcceptancePlanFlow,
    Partial<AcceptancePlanFlow>,
    string,
  ][] = [
    [source, { derivation }, invalidMetadata],
    [source, { counterexample }, invalidMetadata],
    [derived, { derivation: undefined }, invalidMetadata],
    [checked, { counterexample: undefined }, invalidMetadata],
    [derived, { derivation: undefined, counterexample }, invalidMetadata],
    [checked, { derivation }, invalidMetadata],
    [derived, { origin: 'authored', derivation: undefined }, invalidTier],
    [
      checked,
      { origin: 'derived', counterexample: undefined, derivation },
      invalidTier,
    ],
    [derived, { parentFlowId: undefined }, mismatchedParent],
    [
      derived,
      { derivation: { ...derivation, sourceFlowId: read.id } },
      mismatchedParent,
    ],
    [
      checked,
      { counterexample: { ...counterexample, sourceStepRef: 'missing' } },
      unknownStep,
    ],
    [
      derived,
      { derivation: { ...derivation, sourceStepRef: foreignRef } },
      unknownStep,
    ],
    [
      derived,
      {
        parentFlowId: checked.id,
        derivation: {
          ...derivation,
          sourceFlowId: checked.id,
          sourceStepRef: checked.steps[0]!.occurrenceId,
        },
      },
      `Acceptance source flow '${checked.id}' must be authored`,
    ],
  ];
  const manifest = structuredClone(parsed);
  for (const [flow, changes, error] of invalidCases) {
    const index = flows.indexOf(flow);
    const original = manifest.data.flows[index]!;
    manifest.data.flows[index] = { ...original, ...changes };
    expect(() => parseSuite(JSON.stringify(manifest))).toThrow(error);
    manifest.data.flows[index] = original;
  }
  const sourceFlow = manifest.data.flows[flows.indexOf(source)]!;
  const duplicate = sourceFlow.steps.find(
    ({ occurrenceId }) => occurrenceId === derivation.sourceStepRef,
  )!;
  sourceFlow.steps.push({ ...duplicate, captures: {} });
  expect(() => parseSuite(JSON.stringify(manifest))).toThrow(
    `Invalid step reference in ${duplicate.occurrenceId}`,
  );
}, 60_000);

it('checks embedded summaries at the collection URL resolved by the authored write', () => {
  const model = createAcceptanceModel();
  const delivery = buildDelivery(model);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
  );
  const files = renderCompiledAcceptancePlan(
    compileAcceptancePlan(model, projection),
    delivery,
  );
  const read = Object.values(files).find((text) =>
    text.includes('evidenceChecks.summary('),
  );
  expect(
    Object.values(files).some((text) =>
      text.includes('address_1_1_1: res.headers.location'),
    ),
  ).toBe(true);
  expect(read).toContain('url: {{collection_1_1}}');
  expect(read).toContain('ev:agreements');
  expect(read).toContain('additionalProperties');
  expect(files['collection.bru']).toContain('to.have.jsonSchema(schema');
});
