import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { beforeAll, expect, it } from 'vitest';
import {
  acceptanceObligationId,
  buildAcceptancePlan,
  buildImplementationContext,
  generateImplementationSliceSchema,
  implementationBatches,
  implementationOccurrenceKey,
  implementationPrefixObligations,
  implementationSemanticDigest,
  implementationSliceKey,
  projectAcceptanceTests,
  projectCompiledExample,
  readImplementationContext,
  validateAcceptancePlan,
  validateImplementationSlice,
  type ImplementationContext,
  type ImplementationContextInput,
} from '@evidence/acceptance-compiler';
import { buildDeliveryWithExamples, createHttpDispatcher } from '@evidence/api';
import {
  buildDeliveryContract,
  buildDeliveryRoutes,
  excerptOpenApiOperation,
} from '@evidence/api/delivery';
import { createFulfillmentRuntime } from '@evidence/fulfillment';
import { digestOf } from '@evidence/model-core';
import {
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import { prettyCanonicalJson } from '@evidence/schema';
import {
  compareImplementationImpact,
  generateBrunoToolBindingSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationManifestSchema,
  generateImplementationProtocolSchema,
  generateImplementationTriageSchema,
  generatePublishedImplementationSliceSchema,
  implementationByteDigest,
  lookupImplementationSlices,
  projectBrunoImplementation,
  projectImplementationArtifacts,
  readPublishedImplementation,
  validateBrunoToolBinding,
  validateImplementationManifest,
  validatePublishedImplementationSlice,
  verifyImplementationArtifacts,
  type ImplementationArtifactReader,
  type ImplementationArtifacts,
} from '../../src/index.js';
import { implementationVerificationDigest } from '../../src/implementationManifest.js';
import { loadExample } from '../support/fulfillmentExamples.js';

const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
const quote = {
  flowId: 'order-from-quotation',
  occurrenceId: 'order-from-quotation#sign',
};
const total = '/total_amount_minor';
let input: ImplementationContextInput;
let context: ImplementationContext;
let artifacts: ImplementationArtifacts;

beforeAll(async () => {
  const fixture = await loadExample('commodity-rfp');
  const plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    { kind: 'workspace' },
    fixture.deliveryPolicy,
  );
  input = {
    model: fixture.document,
    delivery: fixture.snapshot,
    plan: JSON.parse(JSON.stringify(plan)),
  };
  context = buildImplementationContext(input);
  artifacts = projectImplementationArtifacts(input);
});

function memoryReader(
  source: ImplementationArtifacts,
): ImplementationArtifactReader {
  return {
    readImplementation: (file) => source.files[file],
    listImplementation: () => Object.keys(source.files),
    readBruno: (file) => source.brunoFiles[file],
    readOpenApi: (file) =>
      file === 'openapi.json' ? source.openApi : undefined,
  };
}

function compileEditedModel(
  model: ImplementationContextInput['model'],
  execution: NonNullable<
    Parameters<typeof projectAcceptanceTests>[4]
  >['execution'],
  policy: Parameters<typeof buildAcceptancePlan>[3],
) {
  const { delivery, value } = buildDeliveryWithExamples(
    model,
    { policy },
    (candidate) => {
      const value = projectAcceptanceTests(
        model,
        candidate.routes,
        undefined,
        candidate.openapi,
        { delivery: candidate, execution },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  return {
    delivery,
    plan: buildAcceptancePlan(model, value, { kind: 'workspace' }, policy),
  };
}

it('preserves the protocol validation order when multiple request inputs are invalid', () => {
  const sign = readImplementationContext(context, direct).occurrence!.step;
  const routes = input.delivery.routes;
  const runtime = createFulfillmentRuntime(input.model, {
    clock: () => sign.asOf,
    idGenerator: () => 'must-not-write',
  });
  const { handle } = createHttpDispatcher({
    document: input.model,
    runtime,
    routes,
    hypermedia: {
      links: input.delivery.hypermedia,
      affordances: input.delivery.affordances,
    },
  });
  const body = { quantity: 'invalid', total_amount_minor: -1 };
  const invalid = { method: 'POST', body };
  const headers = { 'x-evidence-role': sign.actingRoleRef };
  expect(handle({ ...invalid, path: '/missing', headers: {} }).status).toBe(
    404,
  );
  expect(
    handle({
      ...invalid,
      path: sign.route.path,
      headers: { ...headers, 'x-evidence-role': 'wrong-role' },
    }).body.code,
  ).toBe('role.forbidden');
  expect(handle({ ...invalid, path: sign.route.path, headers }).body.code).toBe(
    'input.forbiddenField',
  );
  expect(
    handle({
      ...invalid,
      body: { quantity: 'invalid' },
      path: sign.route.path,
      headers,
    }).body.code,
  ).toBe('input.invalid');
  expect(runtime.instances()).toEqual([]);
});

it('reads two signed examples through the live and offline interfaces and preserves both routes', () => {
  const first = readImplementationContext(context, direct);
  const second = readImplementationContext(context, quote);
  expect(first.slice.data.sliceKey).toBe(second.slice.data.sliceKey);
  const obligation = second.occurrence!.obligations[0]!;
  expect(
    lookupImplementationSlices(artifacts.manifest, {
      obligationId: obligation.obligationId,
    }).map(({ sliceKey }) => sliceKey),
  ).toEqual([first.slice.data.sliceKey]);
  expect(
    lookupImplementationSlices(artifacts.manifest, {
      storyId: quote.flowId,
    }).map(({ sliceKey }) => sliceKey),
  ).toContain(first.slice.data.sliceKey);
  expect(first.slice.data.operations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        method: 'POST',
        path: '/commodity-orders',
        pointer: '#/paths/~1commodity-orders/post',
      }),
      expect.objectContaining({
        method: 'POST',
        path: '/inquiries/{inquiryId}/quotation/commodity-orders',
      }),
    ]),
  );
  const calls: string[] = [];
  const reader = memoryReader(artifacts);
  const published = readPublishedImplementation(
    {
      readImplementation(file) {
        calls.push(file);
        return reader.readImplementation(file);
      },
    },
    quote,
  );
  const { bindings, ...semantic } = published;
  expect(semantic).toEqual(first.slice);
  const forbiddenPrefixes = context.slices.flatMap(({ data }) =>
    data.derivedPrefixes.filter(({ flowId }) =>
      flowId.includes('input-forbidden-field-total_amount_minor'),
    ),
  );
  expect(forbiddenPrefixes.length).toBeGreaterThanOrEqual(4);
  expect(
    readImplementationContext(context, {
      flowId: forbiddenPrefixes[0]!.flowId,
      occurrenceId: forbiddenPrefixes[0]!.occurrenceId,
    }).prefixOccurrence,
  ).toBeDefined();
  expect(calls).toEqual([
    'manifest.json',
    `slices/${first.slice.data.sliceKey}.json`,
  ]);
  expect(
    first.slice.data.supportingReads.some(({ method }) => method === 'GET'),
  ).toBe(true);
  expect(first.slice.data.rules).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: 'rule.order-total',
        definition: expect.objectContaining({
          expression: expect.stringContaining('*'),
        }),
        reads: expect.arrayContaining([
          expect.objectContaining({ attribute: 'quantity' }),
        ]),
      }),
    ]),
  );
  const { occurrence: directCase } = first;
  const { occurrence: quoteCase } = second;
  for (const [instance, expected] of [
    [directCase, 4500],
    [quoteCase, 15000],
  ] as const) {
    expect(instance?.obligations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          assertion: expect.objectContaining({
            target: expect.stringContaining(total.slice(1)),
            expected,
          }),
          origin: expect.objectContaining({ ruleRef: 'rule.order-total' }),
        }),
      ]),
    );
    expect(instance?.step.status).toBe(201);
    expect(instance?.step.actingRoleRef).toBeTruthy();
  }
  expect(directCase?.step.inputs).toMatchObject({
    quantity: 3,
    unit_price_minor: 1500,
  });
  expect(directCase?.calculations).toContainEqual(
    expect.objectContaining({
      display: expect.stringContaining('3 × 1500 = 4500'),
    }),
  );
  expect(directCase?.dependsOn).toEqual([]);
  expect(quoteCase?.dependsOn.length).toBeGreaterThan(0);
  const directBinding = bindings.bruno.cases.find(
    ({ binding }) =>
      binding.flowId === direct.flowId &&
      binding.occurrenceId === direct.occurrenceId,
  )!;
  const quoteBinding = bindings.bruno.cases.find(
    ({ binding }) =>
      binding.flowId === quote.flowId &&
      binding.occurrenceId === quote.occurrenceId,
  )!;
  expect(directBinding.binding.entry).toMatchObject({
    status: 'available',
    command: expect.stringContaining('--bail'),
  });
  expect(quoteBinding.binding.entry).toMatchObject({
    status: 'available',
    command: expect.stringContaining('--bail'),
  });
  expect(directBinding.binding.entry).not.toEqual(quoteBinding.binding.entry);
  const forbidden = published.data.cases.find(
    ({ negativeOf, step }) =>
      negativeOf?.flowId === direct.flowId &&
      step.status === 422 &&
      step.inputs.total_amount_minor !== undefined,
  )!;
  expect(forbidden.obligations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        assertion: expect.objectContaining({ expected: 422 }),
      }),
    ]),
  );
  expect(directBinding.inPlaceNegatives).toContainEqual(
    expect.objectContaining({
      flowId: forbidden.flowId,
      occurrenceId: forbidden.occurrenceId,
    }),
  );
  expect(
    directBinding.otherNegatives.some(
      ({ negativeOf }) => negativeOf?.flowId === quote.flowId,
    ),
  ).toBe(true);
  expect(() =>
    readPublishedImplementation(reader, {
      ...quote,
      occurrenceId: direct.occurrenceId,
    }),
  ).toThrow('IMPLEMENTATION_MANIFEST_TARGET');
});

it('resolves every occurrence of the five-step forbidden-field flow by occurrence and obligation', () => {
  const plan = validateAcceptancePlan(input.plan);
  const flowId =
    'order-from-quotation__neg__sign__input-forbidden-field-total_amount_minor';
  const flow = plan.data.flows.find(({ id }) => id === flowId)!;
  expect(flow.steps).toHaveLength(5);
  expect(
    flow.steps
      .filter(({ occurrenceId }) => occurrenceId.endsWith('#discover'))
      .map(({ occurrenceId }) => occurrenceId),
  ).toEqual([
    'order-from-quotation-procurement-negotiation#quote#discover',
    'order-from-quotation#sign#discover',
  ]);
  const reader = memoryReader(artifacts);
  for (const [index, step] of flow.steps.entries()) {
    const { occurrenceId } = step;
    const target = { flowId, occurrenceId };
    const expected = plan.data.obligations.filter(
      (item) =>
        implementationOccurrenceKey(item) ===
        implementationOccurrenceKey(target),
    );
    const live = readImplementationContext(context, target);
    const published = readPublishedImplementation(reader, target);
    const match = live.occurrence ?? live.prefixOccurrence;
    expect(match).toMatchObject(target);
    expect(published.data).toEqual(live.slice.data);
    const bindings = [
      ...published.bindings.bruno.cases.map(({ binding }) => binding),
      ...published.bindings.bruno.prefixes,
    ];
    const key = implementationOccurrenceKey(target);
    const binding = bindings.find(
      (item) => implementationOccurrenceKey(item) === key,
    )!;
    expect(binding.obligationIds).toEqual(
      expected.map(({ obligationId }) => obligationId).sort(),
    );
    const raw = JSON.parse(
      artifacts.files[`slices/${published.data.sliceKey}.json`]!,
    );
    const command = raw.bindings.bruno.prefixCommands[key];
    if (binding.entry.status !== 'available')
      throw new Error(`expected executable ${occurrenceId}`);
    const { folder, prefixFiles } = binding.entry;
    expect(prefixFiles).toHaveLength(index + 1);
    const targets = prefixFiles.map(
      (file) => `"$p/${file.slice(folder.length + 1)}"`,
    );
    expect(command).toBe(
      `(cd .evidence/acceptance && p=${folder} && npx @usebruno/cli run ${targets.join(' ')} --env test --bail)`,
    );
    expect(binding.entry.command).toBe(command);
    expect(
      match?.obligations.map(({ obligationId }) => obligationId).sort(),
    ).toEqual(expected.map(({ obligationId }) => obligationId).sort());
    expect(expected.length).toBeGreaterThan(0);
    for (const { obligationId } of expected) {
      const byObligation = { obligationId };
      expect(
        lookupImplementationSlices(artifacts.manifest, byObligation).map(
          ({ sliceKey }) => sliceKey,
        ),
      ).toEqual([published.data.sliceKey]);
      const selected = readImplementationContext(context, byObligation);
      expect(selected.occurrence ?? selected.prefixOccurrence).toMatchObject(
        target,
      );
    }
    for (const { obligationId } of [expected[0]!, expected.at(-1)!])
      expect(
        readPublishedImplementation(reader, { obligationId }).data,
      ).toEqual(published.data);
    const nonexistent = {
      obligationId: acceptanceObligationId(flowId, occurrenceId, {
        kind: 'json-equal',
        target: '$["missing/key"]',
      }),
    };
    expect(lookupImplementationSlices(artifacts.manifest, nonexistent)).toEqual(
      [],
    );
    expect(() => readPublishedImplementation(reader, nonexistent)).toThrow(
      'IMPLEMENTATION_MANIFEST_TARGET',
    );
    expect(() => readImplementationContext(context, nonexistent)).toThrow(
      'SLICE_TARGET',
    );
  }
});

it('keeps the lab-testing manifest compact and rejects a step indexed under the wrong card', async () => {
  const {
    document: model,
    projection,
    snapshot: delivery,
    deliveryPolicy,
  } = await loadExample('lab-testing-commission');
  const plan = buildAcceptancePlan(
    model,
    projection,
    { kind: 'workspace' },
    deliveryPolicy,
  );
  const output = projectImplementationArtifacts({ model, delivery, plan });
  expect(Buffer.byteLength(output.files['manifest.json']!)).toBeLessThan(
    500_000,
  );
  const manifest = structuredClone(output.manifest);
  const { flows, occurrenceIds } = manifest.data.occurrenceIndex;
  const multiSlice = flows.find(
    ({ steps }) => new Set(steps.map(([, slice]) => slice)).size > 1,
  )!;
  const [first, second] = multiSlice.steps;
  const other = multiSlice.steps.find(([, slice]) => slice !== first![1])!;
  expect(second).toBeDefined();
  first![1] = other[1];
  expect(() =>
    readPublishedImplementation(
      memoryReader({
        ...output,
        files: {
          ...output.files,
          'manifest.json': prettyCanonicalJson(manifest),
        },
      }),
      {
        flowId: multiSlice.id,
        occurrenceId: occurrenceIds[first![0]]!,
      },
    ),
  ).toThrow('IMPLEMENTATION_ASSET_IDENTITY');
}, 15_000);

it('honors API-root exposure in live and publication projections', async () => {
  const fixture = await loadExample('commodity-rfp');
  const policy = {
    ...fixture.deliveryPolicy,
    hypermedia: { ...fixture.deliveryPolicy.hypermedia, exposeApiRoot: false },
  };
  const { delivery, value } = buildDeliveryWithExamples(
    fixture.document,
    { policy },
    (candidate) => {
      const value = projectAcceptanceTests(
        fixture.document,
        candidate.routes,
        undefined,
        candidate.openapi,
        {
          delivery: candidate,
          execution: {
            auth: policy.auth,
            acceptance: fixture.projection.execution.acceptance,
          },
        },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  const plan = buildAcceptancePlan(
    fixture.document,
    value,
    { kind: 'workspace' },
    policy,
  );
  const live = buildImplementationContext({
    model: fixture.document,
    delivery,
    plan,
  });
  const publication = projectImplementationArtifacts({
    model: fixture.document,
    delivery,
    plan,
  });
  expect(live.excludedOperations).toEqual([]);
  expect(publication.manifest.data.excludedOperations).toEqual([]);
  expect(
    live.slices
      .flatMap(({ data }) => data.operations)
      .some(({ path }) => path === '/'),
  ).toBe(false);
}, 15_000);

it('carries a concrete house fixture through the preflight read into the brief', async () => {
  const root = fileURLToPath(
    new URL('../../../../examples/home-renovation', import.meta.url),
  );
  const { document: model, issues } = await readModelDirectory(
    `${root}/.evidence/model`,
  );
  expect(issues).toEqual([]);
  const { delivery: policy, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const { delivery, plan } = compileEditedModel(
    model,
    { auth: policy.auth, acceptance },
    policy,
  );
  const local = buildImplementationContext({ model, delivery, plan });
  const flowId = 'design-bidding';
  const house = readImplementationContext(local, {
    flowId,
    occurrenceId: 'design-bidding#read-house',
  }).occurrence!;
  const brief = readImplementationContext(local, {
    flowId,
    occurrenceId: 'design-bidding#open-brief',
  }).occurrence!;
  expect(house.step.dependencies).toEqual([]);
  expect(house.seeds).toMatchObject([
    {
      ref: house.occurrenceId,
      instanceId: 'house-wutong-18',
    },
  ]);
  expect(house.seeds[0]!.captures).toEqual({});
  expect(Object.values(house.step.captures)).toContain('$.id');
  expect(brief.seeds).toEqual(house.seeds);
  expect(brief.dependsOn).toEqual([]);
});

it('enumerates independent reads, seed-based domain stories and optional non-POST writes', async () => {
  const fixture = await loadExample('column-subscription');
  const model = fixture.document;
  const plan = buildAcceptancePlan(
    model,
    fixture.projection,
    { kind: 'workspace' },
    fixture.deliveryPolicy,
  );
  const projected = new Set(fixture.snapshot.routes.map(({ id }) => id));
  // Expose one real optional aggregate operation without adding a new journey.
  const optional = buildDeliveryRoutes(model).find(
    ({ id, method, domainWrite }) =>
      domainWrite && method === 'PUT' && !projected.has(id),
  )!;
  const optionalApi = buildDeliveryContract(model, [optional]);
  const { openapi } = fixture.snapshot;
  const delivery = {
    ...fixture.snapshot,
    routes: [...fixture.snapshot.routes, optional],
    openapi: {
      ...openapi,
      paths: {
        ...openapi.paths,
        [optional.path]: {
          ...openapi.paths[optional.path],
          put: optionalApi.paths[optional.path]!.put,
        },
      },
      components: {
        ...openapi.components,
        schemas: {
          ...optionalApi.components.schemas,
          ...openapi.components.schemas,
        },
      },
    },
  };
  const local = buildImplementationContext({ model, delivery, plan });
  const subscribe = readImplementationContext(local, {
    flowId: 'journey-subscribe-third-party',
    occurrenceId: 'subscribe-core#subscribe-1',
  }).occurrence!;
  const publish = readImplementationContext(local, {
    flowId: 'column-lifecycle',
    occurrenceId: 'column-lifecycle#publish',
  }).slice.data.sliceKey;
  expect(subscribe.dependsOn).toContain(publish);
  expect(subscribe.seeds).not.toContainEqual(
    expect.objectContaining({ ref: 'subscribe-core#register-column' }),
  );
  expect(local.domainResources.seeds.length).toBeGreaterThan(0);
  expect(local.domainResources.reads.length).toBeGreaterThan(0);
  for (const read of local.domainResources.reads) {
    const { slice } = readImplementationContext(local, {
      operationId: read.operationId,
    });
    expect(slice.data.identity.kind).toBe('read');
    expect(slice.data.sliceKey).toBe(read.sliceKey);
  }
  const all = local.slices.flatMap(({ data }) => data.operations);
  expect(all.map(({ routeId }) => routeId).sort()).toEqual(
    delivery.routes.map(({ id }) => id).sort(),
  );
  expect(
    all.some(
      ({ method }) =>
        method === 'PATCH' || method === 'PUT' || method === 'DELETE',
    ),
  ).toBe(true);
  expect(
    all.some(
      ({ method, status }) =>
        method !== 'GET' && method !== 'POST' && status === 'unexercised',
    ),
  ).toBe(true);
  expect(
    local.slices
      .flatMap(({ data }) => data.cases)
      .some(({ seeds }) => seeds.length > 0),
  ).toBe(true);
  const output = projectImplementationArtifacts({ model, delivery, plan });
  const chapterSlice = readImplementationContext(local, {
    flowId: 'column-lifecycle',
    occurrenceId: 'column-lifecycle#chapter',
  }).slice;
  const chapterCard = readPublishedImplementation(memoryReader(output), {
    sliceKey: chapterSlice.data.sliceKey,
  });
  const chapterDetails = chapterCard.bindings.bruno.cases.find(
    ({ binding }) =>
      binding.flowId === 'column-lifecycle' &&
      binding.occurrenceId === 'column-lifecycle#chapter',
  )!;
  const temporaryDetails = chapterCard.bindings.bruno.cases.find(
    ({ binding }) =>
      binding.flowId === 'column-lifecycle' &&
      binding.occurrenceId === 'column-lifecycle#chapter-temp',
  )!;
  expect(chapterDetails.detailReads).toContainEqual(
    expect.objectContaining({
      occurrenceId: 'column-lifecycle#verify-chapter',
    }),
  );
  expect(temporaryDetails.detailReads).not.toContainEqual(
    expect.objectContaining({
      occurrenceId: 'column-lifecycle#verify-chapter',
    }),
  );
  expect(Buffer.byteLength(output.files['manifest.json']!)).toBeLessThan(
    2_250_000,
  );
  const prefixSlice = local.slices.find(
    ({ data }) => data.derivedPrefixes.length > 0,
  )!;
  const prefixCard = readPublishedImplementation(memoryReader(output), {
    sliceKey: prefixSlice.data.sliceKey,
  });
  expect(prefixCard.data.derivedPrefixes.length).toBeGreaterThan(0);
  expect(
    new Set(
      prefixCard.data.derivedPrefixes.flatMap(({ checkRefs }) => checkRefs),
    ),
  ).toEqual(new Set(prefixCard.data.prefixChecks.map((_, index) => index)));
  const prefixes = Map.groupBy(
    local.slices.flatMap(({ data }) => data.derivedPrefixes),
    ({ flowId }) => flowId,
  );
  for (const origin of ['derived', 'rule_counterexample'] as const) {
    const flow = plan.data.flows.find(
      ({ id, origin: candidate }) => candidate === origin && prefixes.has(id),
    );
    expect(flow).toBeDefined();
    const prefix = prefixes.get(flow!.id)![0]!;
    const { flowId, occurrenceId, failureOccurrenceId } = prefix;
    const byOccurrence = readPublishedImplementation(memoryReader(output), {
      flowId,
      occurrenceId,
    });
    const { obligationId } = implementationPrefixObligations(
      byOccurrence.data,
      prefix,
    )[0]!;
    expect(
      readImplementationContext(local, { obligationId }).prefixOccurrence,
    ).toMatchObject({ flowId, occurrenceId, failureOccurrenceId });
    expect(
      lookupImplementationSlices(output.manifest, { obligationId }).map(
        ({ sliceKey }) => sliceKey,
      ),
    ).toEqual([byOccurrence.data.sliceKey]);
    expect(
      readPublishedImplementation(memoryReader(output), { obligationId }).data,
    ).toEqual(byOccurrence.data);
  }
  const unexecuted = output.manifest.data.slices.find(({ operations }) =>
    operations.some(
      ({ method, status }) =>
        method !== 'GET' && method !== 'POST' && status === 'unexercised',
    ),
  )!;
  const available = readPublishedImplementation(memoryReader(output), {
    sliceKey: unexecuted.sliceKey,
  });
  expect(available.bindings.bruno).toMatchObject({
    noEntryReason: expect.any(String),
    cases: [],
  });
}, 15_000);

it('supports repeated operation instances, stable case-safe keys, and real dependency cycles only', () => {
  const cases = context.slices.flatMap(({ data }) =>
    data.cases.filter(({ origin }) => origin === 'authored'),
  );
  const repeated = [
    ...Map.groupBy(cases, ({ flowId, step }) =>
      JSON.stringify([flowId, step.route.id]),
    ).values(),
  ].find((group) => group.length > 1)!;
  expect(repeated.map(({ occurrenceId }) => occurrenceId)).toEqual([
    ...new Set(repeated.map(({ occurrenceId }) => occurrenceId)),
  ]);
  const binding = projectBrunoImplementation(input.plan, input.delivery).data
    .binding;
  const repeatedFiles = repeated.map(({ flowId, occurrenceId }) => {
    const flow = binding.data.flows.find((item) => item.flowId === flowId)!;
    const step = flow.steps.find((item) => item.occurrenceId === occurrenceId)!;
    if (flow.entry.status !== 'available' || step.requestCount === undefined)
      throw new Error(`expected executable ${occurrenceId}`);
    return flow.entry.requestFiles[step.requestCount - 1];
  });
  expect(new Set(repeatedFiles).size).toBe(repeated.length);
  const key = (capabilityRef: string) =>
    implementationSliceKey({ contextRef: 'CON', capabilityRef, kind: 'write' });
  expect(key('../CON')).toMatch(/^cap-[a-z0-9-]+-[0-9a-f]{64}$/);
  expect(key('../CON')).not.toBe(key('../con'));
  expect(key('../CON')).not.toBe(key('..\\CON'));
  const batches = implementationBatches(
    new Map([
      ['c', ['b']],
      ['b', ['a']],
      ['a', ['b', 'seed']],
      ['seed', []],
    ]),
  );
  expect(batches.map(({ sliceKeys }) => sliceKeys)).toEqual([
    ['seed'],
    ['a', 'b'],
    ['c'],
  ]);
  expect(batches.slice(1).map(({ dependsOn }) => dependsOn)).toEqual([
    [batches[0]!.id],
    [batches[1]!.id],
  ]);
  expect(() =>
    implementationBatches(new Map([['card', ['unresolved']]])),
  ).toThrow('SLICE_DEPENDENCY');
});

it('cross-validates versioned wire schemas and rejects structurally bad samples', () => {
  const manifest = artifacts.manifest;
  const { slice: live } = readImplementationContext(context, direct);
  const published = validatePublishedImplementationSlice(
    JSON.parse(artifacts.files[`slices/${live.data.sliceKey}.json`]!),
  );
  const { bindings: _bindings, ...slice } = published;
  const samples = [
    [
      generateImplementationSliceSchema(),
      slice,
      '../../../evidence-acceptance-compiler/schemas/implementation-slice.v1.schema.json',
    ],
    [
      generateImplementationManifestSchema(),
      manifest,
      '../../schemas/implementation-manifest.v1.schema.json',
    ],
    [
      generatePublishedImplementationSliceSchema(),
      published,
      '../../schemas/published-implementation-slice.v1.schema.json',
    ],
    [
      generateBrunoToolBindingSchema(),
      JSON.parse(artifacts.files['bruno-tool-binding.json']!),
      '../../schemas/bruno-tool-binding.v1.schema.json',
    ],
    [
      generateImplementationProtocolSchema(),
      JSON.parse(artifacts.files['protocol.json']!),
      '../../schemas/implementation-protocol.v1.schema.json',
    ],
    [
      generateImplementationDomainResourcesSchema(),
      JSON.parse(artifacts.files['domain-resources.json']!),
      '../../schemas/implementation-domain-resources.v1.schema.json',
    ],
    [
      generateImplementationTriageSchema(),
      JSON.parse(artifacts.files['triage.json']!),
      '../../schemas/implementation-triage.v1.schema.json',
    ],
  ] as const;
  for (const [schema, sample, path] of samples) {
    expect(
      JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')),
    ).toEqual(schema);
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    const validate = new Ajv2020({
      strict: false,
      validateFormats: false,
    }).compile(schema);
    const persisted = JSON.parse(prettyCanonicalJson(sample));
    expect(validate(persisted), JSON.stringify(validate.errors)).toBe(true);
    expect(validate({ ...persisted, schemaVersion: 2 })).toBe(false);
    expect(
      validate({
        ...persisted,
        source: { ...persisted.source, token: 'unsafe' },
      }),
    ).toBe(false);
  }
  expect(() =>
    validateImplementationSlice({ ...slice, schemaVersion: 2 }),
  ).toThrow('SLICE_SHAPE');
  expect(() =>
    validateImplementationSlice({
      ...slice,
      data: { ...slice.data, rules: new Map() },
    }),
  ).toThrow('SLICE_SHAPE');
  expect(() =>
    validateImplementationManifest({ ...manifest, unexpected: 1 }),
  ).toThrow('IMPLEMENTATION_MANIFEST_SHAPE');
  expect(() =>
    validatePublishedImplementationSlice({ ...published, bindings: {} }),
  ).toThrow('PUBLISHED_SLICE_SHAPE');
  const protocol = JSON.parse(artifacts.files['protocol.json']!);
  expect(
    protocol.data.pipelineOrder.map(({ check }: { check: string }) => check),
  ).toEqual([
    'route_match',
    'role_auth',
    'forbidden_fields',
    'schema_validation',
    'parent_and_state',
    'rules_and_capabilities',
  ]);
  expect(
    JSON.parse(artifacts.files['triage.json']!).data.cases.map(
      ({ id }: { id: string }) => id,
    ),
  ).toContain('zero-requests-executed');
});

it('rejects wrong precise reference, wrong tool instance, reordered prefix and a missing card even with refreshed digests', () => {
  const reader = memoryReader(artifacts);
  expect(verifyImplementationArtifacts(input, reader).data).toMatchObject({
    conclusion: 'passed',
    findings: [],
  });
  const card = readPublishedImplementation(reader, direct);
  const { bindings: _bindings, ...slice } = structuredClone(card);
  slice.data.operations[0]!.pointer = slice.data.operations[1]!.pointer;
  slice.source.contentDigest = implementationSemanticDigest(
    slice.data,
    slice.source.policyDigest,
  );
  expect(() => validateImplementationSlice(slice)).toThrow('SLICE_OPENAPI_REF');
  const plan = validateAcceptancePlan(input.plan);
  const rawBinding = JSON.parse(artifacts.files['bruno-tool-binding.json']!);
  const binding = validateBrunoToolBinding(rawBinding, plan, input.delivery);
  expect(binding).toEqual(
    projectBrunoImplementation(plan, input.delivery).data.binding,
  );
  const bad = structuredClone(binding);
  const source = bad.data.flows.find(({ flowId }) => flowId === direct.flowId)!;
  const target = bad.data.flows.find(({ flowId }) => flowId === quote.flowId)!;
  const original = target.entry;
  target.entry = source.entry;
  expect(() => validateBrunoToolBinding(bad, plan, input.delivery)).toThrow(
    'BRUNO_BINDING_OCCURRENCE',
  );
  target.entry = original;
  if (target.entry.status !== 'available')
    throw new Error('expected executable quote');
  expect(target.entry.requestFiles.length).toBeGreaterThan(1);
  const prefix = `${target.entry.folder}/${target.entry.requestFiles[0]}`;
  const missingPrefix = verifyImplementationArtifacts(input, {
    ...reader,
    readBruno: (file) => (file === prefix ? undefined : reader.readBruno(file)),
  });
  expect(missingPrefix.data.findings).toContainEqual(
    expect.objectContaining({
      file: prefix,
      code: 'IMPLEMENTATION_ASSET_MISSING',
    }),
  );
  target.entry.requestFiles.reverse();
  expect(() => validateBrunoToolBinding(bad, plan, input.delivery)).toThrow(
    'BRUNO_BINDING_OCCURRENCE',
  );

  const manifest = structuredClone(artifacts.manifest);
  const entry = manifest.data.slices.find(
    ({ sliceKey }) => sliceKey === card.data.sliceKey,
  )!;
  const rawCard = validatePublishedImplementationSlice(
    JSON.parse(artifacts.files[entry.file]!),
  );
  const files = { ...artifacts.files };
  for (const corruption of ['reordered', 'wrong folder', 'repeated target']) {
    const wrongCard = structuredClone(rawCard);
    const wrong = wrongCard.bindings.bruno.flows.find(
      ({ flowId }) => flowId === target.flowId,
    )!;
    if (wrong.entry.status !== 'available')
      throw new Error('expected executable flow');
    const { requestFiles } = wrong.entry;
    expect(requestFiles.length).toBeGreaterThan(1);
    if (corruption === 'reordered') {
      [requestFiles[0], requestFiles[1]] = [requestFiles[1]!, requestFiles[0]!];
    } else if (corruption === 'wrong folder') {
      const other = binding.data.flows.find(
        (flow) =>
          flow.flowId !== target.flowId &&
          flow.entry.status === 'available' &&
          flow.entry.requestFiles.length >= requestFiles.length,
      )!.entry;
      if (other.status !== 'available')
        throw new Error('expected a second executable flow');
      wrong.entry = {
        ...other,
        requestFiles: other.requestFiles.slice(0, requestFiles.length),
      };
    } else {
      requestFiles[requestFiles.length - 1] = requestFiles[0]!;
    }
    files[entry.file] = prettyCanonicalJson(wrongCard);
    entry.byteDigest = implementationByteDigest(files[entry.file]!);
    entry.bindingDigest = digestOf(wrongCard.bindings.bruno);
    entry.verificationDigest = implementationVerificationDigest({
      card: wrongCard.bindings.bruno,
      bytes: manifest.data.bruno.byteDigests,
    });
    files['manifest.json'] = prettyCanonicalJson(manifest);
    const reads: string[] = [];
    expect(
      () =>
        readPublishedImplementation(
          {
            readImplementation(file) {
              reads.push(file);
              return files[file];
            },
          },
          direct,
        ),
      corruption,
    ).toThrow('PUBLISHED_SLICE_LAYOUT');
    expect(reads).toEqual(['manifest.json', entry.file]);
  }
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data.findings,
  ).toContainEqual(
    expect.objectContaining({
      file: entry.file,
      code: 'IMPLEMENTATION_ASSET_IDENTITY',
    }),
  );
  delete files[entry.file];
  manifest.data.slices = manifest.data.slices.filter(
    ({ sliceKey }) => sliceKey !== entry.sliceKey,
  );
  files['manifest.json'] = prettyCanonicalJson(manifest);
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data.findings,
  ).toContainEqual(
    expect.objectContaining({
      file: entry.file,
      code: 'IMPLEMENTATION_ASSET_MISSING',
    }),
  );
}, 15_000);

it('keeps recursive OpenAPI excerpts finite and rejects a reference to the wrong document or fragment', () => {
  const schema = {
    type: 'object',
    properties: { self: { $ref: '#/components/schemas/tree' } },
    examples: [{ $ref: 'literal data' }],
  };
  const operation = {
    operationId: 'tree',
    responses: {
      '200': {
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/tree' } },
        },
      },
    },
  };
  const document = {
    paths: { '/trees/{id}': { get: operation } },
    components: { schemas: { tree: schema } },
  };
  const target = { path: '/trees/{id}', method: 'GET', operationId: 'tree' };
  expect(excerptOpenApiOperation(document, target)).toMatchObject({
    pointer: '#/paths/~1trees~1%7Bid%7D/get',
    references: { '#/components/schemas/tree': schema },
  });
  schema.properties.self.$ref = '#/components/schemas/tree/properties/missing';
  expect(() => excerptOpenApiOperation(document, target)).toThrow(
    'SLICE_OPENAPI_REF',
  );
  schema.properties.self.$ref = './schema.json#/tree';
  expect(() => excerptOpenApiOperation(document, target)).toThrow(
    'SLICE_OPENAPI_REF',
  );
});

it('keeps a rule edit local and computes the same impact through live and published readers', async () => {
  const fixture = await loadExample('commodity-rfp');
  const model = structuredClone(fixture.document);
  model.rules.find(({ id }) => id === 'rule.order-total')!.description +=
    ' Use the agreed unit price for the receipt calculation.';
  const { delivery, plan } = compileEditedModel(
    model,
    fixture.projection.execution,
    fixture.deliveryPolicy,
  );
  const current = buildImplementationContext({ model, delivery, plan });
  const currentArtifacts = projectImplementationArtifacts({
    model,
    delivery,
    plan,
  });
  const sign = readImplementationContext(context, direct).slice.data.sliceKey;
  const live = compareImplementationImpact(context, current);
  const published = compareImplementationImpact(
    artifacts.manifest,
    currentArtifacts.manifest,
  );
  if (live.status !== 'comparable' || published.status !== 'comparable')
    throw new Error('expected comparable snapshots');
  expect(live.direct).toContainEqual({
    sliceKey: sign,
    reason: 'semantic-change',
  });
  expect(published.direct).toEqual(live.direct);
  expect(published.dependents).toEqual(live.dependents);
  const unrelated = context.slices.find(
    ({ data }) =>
      data.identity.kind === 'read' &&
      !data.rules.some(({ id }) => id === 'rule.order-total') &&
      !data.dependsOn.includes(sign),
  )!;
  expect(
    current.slices.find(({ data }) => data.sliceKey === unrelated.data.sliceKey)
      ?.source.contentDigest,
  ).toBe(unrelated.source.contentDigest);
});

it('tracks a request-only OpenAPI change without changing unrelated operational identity', () => {
  const openapi = structuredClone(input.delivery.openapi);
  const sign = openapi.paths['/commodity-orders']!.post!;
  sign.requestBody = {
    ...sign.requestBody!,
    description: 'Supply the agreed quantity and unit price.',
  };
  const edited = buildImplementationContext({
    ...input,
    delivery: { ...input.delivery, openapi },
  });
  const ordinary = readImplementationContext(context, direct).slice;
  const updated = readImplementationContext(edited, direct).slice;
  expect(updated.data.sliceKey).toBe(ordinary.data.sliceKey);
  expect(updated.source.contentDigest).not.toBe(ordinary.source.contentDigest);
  const impact = compareImplementationImpact(context, edited);
  expect(impact).toMatchObject({
    status: 'comparable',
    direct: [{ sliceKey: ordinary.data.sliceKey, reason: 'semantic-change' }],
  });
});

it('reports verification changes for every user of a shared prefix and keeps formatting drift separate', () => {
  const tool = projectBrunoImplementation(input.plan, input.delivery);
  const flow = tool.data.binding.data.flows.find(
    ({ flowId }) => flowId === direct.flowId,
  )!;
  const step = flow.steps.find(
    ({ occurrenceId }) => occurrenceId === direct.occurrenceId,
  )!;
  if (flow.entry.status !== 'available' || step.requestCount === undefined)
    throw new Error('expected executable direct order');
  const file = `${flow.entry.folder}/${flow.entry.requestFiles[step.requestCount - 1]}`;
  tool.data.files[file] += '\n';
  const changed = projectImplementationArtifacts(input, tool);
  const impact = compareImplementationImpact(
    artifacts.manifest,
    changed.manifest,
  );
  const key = readImplementationContext(context, direct).slice.data.sliceKey;
  expect(impact).toMatchObject({
    status: 'comparable',
    direct: [],
    verificationChanged: expect.arrayContaining([key]),
    byteChanged: [],
    assetBytesChanged: [`bruno/${file}`],
  });
  if (impact.status === 'comparable')
    expect(impact.verificationChanged.length).toBeGreaterThan(1);
  const files = {
    ...artifacts.files,
    [`slices/${key}.json`]: `${artifacts.files[`slices/${key}.json`]}\n`,
  };
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data.findings,
  ).toContainEqual(
    expect.objectContaining({ code: 'IMPLEMENTATION_ASSET_BYTES' }),
  );
  const baseline = structuredClone(context);
  const removal = structuredClone(context);
  const dependent = removal.slices.find(({ data }) => data.dependsOn.length)!;
  const upstream = dependent.data.dependsOn[0]!;
  removal.slices = removal.slices.filter(
    ({ data }) => data.sliceKey !== upstream,
  );
  for (const { data } of removal.slices)
    data.dependsOn = data.dependsOn.filter((key) => key !== upstream);
  const report = compareImplementationImpact(baseline, removal);
  expect(report).toMatchObject({
    status: 'comparable',
    direct: [{ sliceKey: upstream, reason: 'removed' }],
    dependents: expect.arrayContaining([dependent.data.sliceKey]),
  });
  expect(compareImplementationImpact(undefined, removal).status).toBe(
    'unknown',
  );
});
