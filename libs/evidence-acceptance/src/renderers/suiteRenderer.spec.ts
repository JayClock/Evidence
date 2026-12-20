import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { workspaceConfigSchema } from '@evidence/schema';
import { runAcceptanceSuite } from '../runner/index.js';
import { fingerprintFlow, selectAcceptanceFlows } from '../suite/selection.js';
import { createAcceptanceModel } from '@evidence/api/testing';
import {
  projectAcceptanceTests,
  compileAcceptancePlan,
  type SuiteFlow,
} from '@evidence/acceptance-compiler';
import { parseSuite, suiteManifest } from '../suite/schema.js';
import {
  nativeAcceptanceSuite,
  renderAcceptanceManifest,
  renderCompiledAcceptancePlan,
} from './suiteRenderer.js';
import { renderBruno } from './bruno/brunoRenderer.js';

it('serializes ordered flows with shared response schemas and rejects invalid manifests', () => {
  const model = createAcceptanceModel();
  const primary = model.stories[0]!;
  model.stories.push(
    { ...primary, id: 'sign-only', steps: [primary.steps[0]!] },
    {
      ...primary,
      id: 'a-fork',
      kind: 'breach_branch',
      forkedFrom: { storyId: primary.id, stepId: 'requested' },
      steps: [{ ...primary.steps[2]!, basedOn: ['payment#requested'] }],
    },
  );
  const project = () =>
    projectAcceptanceTests(model, undefined, undefined, undefined, {
      includeDerivedNegative: false,
    });
  const text = renderAcceptanceManifest(project());
  model.stories.reverse();
  expect(renderAcceptanceManifest(project())).toEqual(text);
  const manifest = JSON.parse(text);
  const parse = (flows: unknown[]) =>
    parseSuite(
      JSON.stringify({
        ...manifest,
        projection: { ...manifest.projection, flows },
      }),
    );
  const [smoke, parent, child] = manifest.projection.flows.filter(
    ({ id }: { id: string }) => !model.readStories.some((r) => r.id === id),
  );
  const parsed = parseSuite(text);
  const repeated = parsed.flows.map(({ steps }) => steps[0]);
  const key = repeated[0]!.responseSchemaRef!;
  expect(parsed.responseSchemas?.[key]).toEqual(expect.any(Object));
  for (const step of repeated) {
    expect(step).toMatchObject({
      responseSchemaRef: key,
      route: { operationId: expect.any(String) },
    });
    expect(step).not.toHaveProperty('responseSchema');
  }
  const missing = structuredClone(manifest);
  const firstStep = missing.projection.flows[0].steps[0];
  missing.stepDefinitions[firstStep].responseSchemaRef = 'missing';
  expect(() => parseSuite(JSON.stringify(missing))).toThrow(
    "Unknown response schema 'missing'",
  );
  expect(parsed.stages[0]).toEqual({
    tier: 'smoke',
    bailOnFailure: true,
  });
  expect(() => parse([parent!, smoke!])).toThrow(
    'Invalid acceptance tier order',
  );
  expect(() => parse([smoke!, child!, parent!])).toThrow(
    "Parent flow 'payment' must precede 'a-fork'",
  );
  expect(() => parse([smoke!, child!])).toThrow(
    "Parent flow 'payment' must precede 'a-fork'",
  );
  expect(() => parse([smoke!, smoke!])).toThrow('Duplicate acceptance flow ID');
});

it('rejects retired protocol fields and navigation in acceptance manifests', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const manifest = JSON.parse(renderAcceptanceManifest(projection));
  expect(() =>
    parseSuite(JSON.stringify({ ...manifest, version: 18 })),
  ).toThrow();
  expect(() =>
    parseSuite(
      JSON.stringify({
        ...manifest,
        projection: { ...manifest.projection, hypermediaFormat: 'hal' },
      }),
    ),
  ).toThrow();
  const [firstStep, secondStep] = manifest.projection.flows[0].steps;
  const step = manifest.stepDefinitions[secondStep];
  Object.assign(step, { requiredTemplateKeys: ['request-payment'] });
  expect(() => parseSuite(JSON.stringify(manifest))).toThrow();
  Reflect.deleteProperty(step, 'requiredTemplateKeys');
  Object.assign(step, {
    navigation: {
      kind: 'follow-template',
      fromStepRef: manifest.stepDefinitions[firstStep].ref,
      key: 'request-payment',
    },
  });
  expect(() => parseSuite(JSON.stringify(manifest))).toThrow();
});

it.each([
  [1, Number.MAX_SAFE_INTEGER],
  [2, '9223372036854775807'],
  [3, '-9223372036854775808'],
  [5, '18446744073709551615'],
] as const)(
  'shares definitions across %i repeated flows and preserves the exact value %s',
  (count, amount) => {
    const projection = projectAcceptanceTests(
      createAcceptanceModel(),
      undefined,
      'payment',
      undefined,
      { includeDerivedNegative: false },
    );
    const first = projection.flows[0]!;
    first.steps[0]!.inputs = {
      amount,
      hints: { exact: true, note: 'precision matters' },
    };
    first.steps[0]!.assertions = { '$.amount': amount };
    for (let i = 0; i < count; i++)
      projection.flows.push({
        ...structuredClone(first),
        id: `repetition-${i}`,
        tier: 'happy',
      });
    if (count > 1)
      projection.flows[1]!.steps[0]!.inputs = {
        hints: { note: 'precision matters', exact: true },
        amount,
      };
    // A different value for the same ref must produce its own table entry.
    projection.flows.at(-1)!.steps[0]!.inputs.amount = String(amount) + '0';
    const text = renderAcceptanceManifest(projection);
    const packed = JSON.parse(text);
    expect(packed.stepDefinitions).toHaveLength(first.steps.length + 1);
    expect(
      text.split('\n').filter((line) => line.startsWith('    {"')),
    ).toHaveLength(packed.stepDefinitions.length);
    expect(packed.projection.flows[0].steps[0]).not.toBe(
      packed.projection.flows.at(-1).steps[0],
    );
    const parsed = parseSuite(text);
    expect(parsed.flows).toMatchObject(
      projection.flows.map(({ id, steps }) => ({
        id,
        steps: steps.map(({ ref, inputs, assertions }) => ({
          ref,
          inputs,
          assertions,
        })),
      })),
    );
    const baseline = parseSuite(JSON.stringify(packed, null, 2));
    expect(parsed).toEqual(baseline);
    expect(
      selectAcceptanceFlows(parsed, { gate: 'dod', baseline }).flows,
    ).toEqual([]);
    Reflect.set(
      parsed.flows[0]!.steps[0]!.inputs['hints'] as object,
      'exact',
      false,
    );
    expect(parsed.flows[1]!.steps[0]!.inputs['hints']).toEqual({
      exact: true,
      note: 'precision matters',
    });
  },
);

it('rejects invalid indexes and a valid step used outside its causal prefix', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const packed = JSON.parse(renderAcceptanceManifest(projection));
  for (const index of [
    -1,
    1.5,
    '0',
    packed.stepDefinitions.length,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    const invalid = structuredClone(packed);
    invalid.projection.flows[0].steps[0] = index;
    expect(() => parseSuite(JSON.stringify(invalid))).toThrow();
  }
  const flow = packed.projection.flows[0];
  flow.steps = flow.steps.slice(1);
  expect(() => parseSuite(JSON.stringify(packed))).toThrow(
    'Invalid navigation source',
  );
});

it('refuses template injection in literal example data', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  projection.flows[0]!.steps[0]!.inputs['id'] = '${{env.host}}';
  expect(() => renderBruno(projection)).toThrow('TEST_TEMPLATE_UNSUPPORTED');
});

async function projectColumnSubscription(clockHeader?: null) {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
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
  const { projection } = await projectColumnSubscription(null);
  const { canonical, parsed } = nativeAcceptanceSuite(projection);
  const skips = projection.skippedDerivations!;
  const deadline = skips.find(({ rule }) => rule === 'state.deadline_expired')!;
  const manifest = JSON.parse(JSON.stringify(canonical));
  expect(manifest.projection.skippedDerivations).toEqual(skips);
  expect(parseSuite(JSON.stringify(manifest)).skippedDerivations).toEqual(
    skips,
  );

  const report = await runAcceptanceSuite({
    suitePath: suiteManifest,
    current: { suite: parsed },
    baseline: { suite: parsed },
    gate: 'dod',
  });
  expect(report.steps).toEqual([]);
  expect(JSON.parse(JSON.stringify(report)).skippedDerivations).toEqual(skips);

  const other = parsed.flows.find(
    ({ origin, steps }) =>
      origin === 'authored' &&
      !steps.some(({ ref }) => ref === deadline.sourceStepRef),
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
    const { id, steps } = parsed.flows.find((flow) => flow.origin === origin)!;
    invalid.push([
      { sourceFlowId: id, sourceStepRef: steps[0]!.ref },
      `Acceptance source flow '${id}' must be authored`,
    ]);
  }
  for (const [changes, error] of invalid) {
    manifest.projection.skippedDerivations = [{ ...deadline, ...changes }];
    expect(() => parseSuite(JSON.stringify(manifest))).toThrow(error);
  }
}, 15_000);

it('round-trips derived rejections and selects them without running their parent flow', async () => {
  const { projection, document, delivery } = await projectColumnSubscription();
  const files = renderCompiledAcceptancePlan(
    compileAcceptancePlan(document, projection, undefined, delivery),
  );
  const parsed = parseSuite(files[suiteManifest]!);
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
}, 15_000);

it('validates negative provenance within the named authored flow', async () => {
  const { canonical, parsed } = nativeAcceptanceSuite(
    (await projectColumnSubscription()).projection,
  );
  const read = parsed.flows.find(
    ({ id }) => id === 'read.context-content-subscription-7a9541634335',
  )!;
  const derived = parsed.flows.find(
    ({ derivation }) => derivation && derivation.sourceFlowId !== read.id,
  )!;
  const checked = parsed.flows.find(
    ({ counterexample }) =>
      counterexample?.sourceFlowId === 'journey-subscribe-prepaid',
  )!;
  const derivation = derived.derivation!;
  const counterexample = checked.counterexample!;
  const source = parsed.flows.find(({ id }) => id === derivation.sourceFlowId)!;
  const journey = parsed.flows.find(
    ({ id }) => id === counterexample.sourceFlowId,
  )!;
  for (const { steps } of [journey, read]) {
    expect(
      steps.filter(({ ref }) => ref === counterexample.sourceStepRef),
    ).toHaveLength(1);
  }
  const sourceRefs = new Set(source.steps.map(({ ref }) => ref));
  const foreignRef = read.steps.find(({ ref }) => !sourceRefs.has(ref))!.ref;
  const invalidMetadata = 'Invalid acceptance provenance metadata';
  const invalidTier = 'Invalid acceptance origin for tier';
  const mismatchedParent = 'must match parent flow';
  const unknownStep = 'Unknown acceptance source step';
  const invalidCases: [SuiteFlow, Partial<SuiteFlow>, string][] = [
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
          sourceStepRef: checked.steps[0]!.ref,
        },
      },
      `Acceptance source flow '${checked.id}' must be authored`,
    ],
  ];
  const manifest = JSON.parse(JSON.stringify(canonical));
  for (const [flow, changes, error] of invalidCases) {
    const index = parsed.flows.indexOf(flow);
    const original = manifest.projection.flows[index];
    manifest.projection.flows[index] = { ...original, ...changes };
    expect(() => parseSuite(JSON.stringify(manifest))).toThrow(error);
    manifest.projection.flows[index] = original;
  }
  const sourceFlow = manifest.projection.flows[parsed.flows.indexOf(source)];
  const sourcePosition = source.steps.findIndex(
    ({ ref }) => ref === derivation.sourceStepRef,
  );
  const duplicate = manifest.stepDefinitions[sourceFlow.steps[sourcePosition]];
  sourceFlow.steps.push(manifest.stepDefinitions.length);
  manifest.stepDefinitions.push({ ...duplicate, captures: {} });
  expect(() => parseSuite(JSON.stringify(manifest))).toThrow(
    `Invalid step reference in ${duplicate.ref}`,
  );
}, 15_000);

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
    { delivery, model },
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
