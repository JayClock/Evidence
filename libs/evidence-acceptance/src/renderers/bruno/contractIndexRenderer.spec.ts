import { exampleRoot } from '../../../tests/support/fulfillmentExamples.js';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { pointerTarget } from '@evidence/api/delivery';
import { createAcceptanceModel } from '@evidence/api/testing';
import { readModelDirectory } from '@evidence/model-io';
import {
  projectAcceptanceTests,
  compileAcceptancePlan,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/schema';
import { renderCompiledAcceptancePlan } from '../suiteRenderer.js';
import { layoutBrunoFlows, renderBruno } from './brunoRenderer.js';
import { renderBrunoContractIndex as renderIndex } from './contractIndexRenderer.js';

interface Entry {
  sliceKey: string;
  routeId: string | null;
  path: string;
  dependsOn: string[];
  dependsOnDomainSeeds: boolean;
  digest: string;
  file: string;
}

interface Slice {
  sliceKey: string;
  introducedIn: {
    flowId: string;
    stepSeq: number;
    bruFile: string;
    expectedStatus: number;
  };
  refs: {
    write?: { routeId: string; operation: string; schemas: string[] };
    post: { routeId: string; operation: string; schemas: string[] };
    get: { routeId: string; operation: string; schemas: string[] } | null;
    rules: { id: string; file: string }[];
  };
  bruno: {
    cwd: string;
    flowFolder: string;
    prefixFiles: string[];
    prefixCommand: string;
    inPlaceDerived: {
      id: string;
      folder: string;
      command: string;
      sourceFlowId: string;
    }[];
    otherDerived: { id: string; folder: string }[];
  };
}

const indexOf = (files: Record<string, string>) =>
  JSON.parse(files['index/manifest.json']!);
const cardKey = ({ file }: Entry) =>
  file.replace(/^\.evidence\/acceptance\//, '');
const entriesOf = (files: Record<string, string>): Entry[] =>
  indexOf(files).slices;
const slicesOf = (files: Record<string, string>): Slice[] =>
  entriesOf(files).map((entry) => JSON.parse(files[cardKey(entry)]!));

function project(model = createAcceptanceModel()) {
  const delivery = buildDelivery(model);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  return {
    projection,
    compiled: compileAcceptancePlan(model, projection),
    context: { delivery, model },
  };
}

it('emits only byte-stable contract cards, a manifest and separate triage with Bruno', () => {
  const { projection, compiled, context } = project();
  const rendered = renderCompiledAcceptancePlan(compiled, context);
  const indexFiles = (result: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(result).filter(([key]) => key.startsWith('index/')),
    );
  const files = indexFiles(rendered);
  expect(files).toEqual(
    indexFiles(renderCompiledAcceptancePlan(compiled, context)),
  );
  expect(Object.keys(files).sort()).toEqual([
    'index/manifest.json',
    ...entriesOf(files).map(cardKey),
    'index/triage.json',
  ]);
  expect(indexOf(files)).not.toHaveProperty('queue');
  expect(indexOf(files)).toMatchObject({
    model: {
      id: projection.modelId,
      name: context.delivery.modelName,
      digest: context.delivery.digests.model,
    },
  });
  expect(indexOf(files).contract.pipelineOrder).toHaveLength(6);
  expect(indexOf(files).contract.pipelineOrder[1]).toMatchObject({
    step: 2,
    status: [401, 403],
    code: 'role.forbidden',
  });
  expect(indexOf(files).contract.backend.httpCaching).toContain(
    'If-None-Match',
  );
  const byId = new Map(
    context.delivery.routes.map((route) => [route.id, route]),
  );
  for (const [i, slice] of slicesOf(files).entries()) {
    const entry = entriesOf(files)[i]!;
    if (!slice.refs.post) {
      expect(slice.refs.get?.operation).toMatch(
        /openapi\.json#\/paths\/.+\/get$/,
      );
      expect(slice).toMatchObject({
        activatedByStories: expect.arrayContaining([expect.any(String)]),
      });
      continue;
    }
    const post = byId.get(slice.refs.post.routeId)!;
    expect(slice.sliceKey).toBe(post.operationId);
    expect(entry.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    for (const taskField of ['id', 'kind', 'title'])
      expect(slice).not.toHaveProperty(taskField);
    expect(slice).toMatchObject({
      runtime: {
        capabilities: post.capabilities,
        lineageRefs: post.lineageRefs ?? [],
        causalPredecessors: post.causalPredecessors ?? [],
        concurrency: { shape: post.shape },
      },
      refs: {
        post: {
          operation: expect.stringMatching(/openapi\.json#\/paths\/.+\/post$/),
        },
      },
    });
  }
  expect(indexOf(files)).not.toHaveProperty('triage');
  expect(indexOf(files).contract).not.toHaveProperty('triage');
  expect(JSON.parse(files['index/triage.json']!)).toMatchObject({
    cases: expect.arrayContaining([
      expect.objectContaining({ id: 'auth-after-validation' }),
      expect.objectContaining({ id: 'unsafe-get-cache' }),
    ]),
  });
  for (const [key, content] of Object.entries(files)) {
    if (key.endsWith('.json'))
      expect(content).toEqual(
        `${JSON.stringify(JSON.parse(content), null, 2)}\n`,
      );
  }
});

it('describes the shared HAL contract', () => {
  const mediaType = 'application/hal+json';
  const actionContainer = '_links';
  const { projection, context } = project();
  const files = renderIndex(projection, context);
  expect(indexOf(files)).toMatchObject({
    model: { mediaType },
    contract: {
      hypermedia: {
        mediaType,
        actionContainer,
        curie: { name: 'ev', templated: true },
      },
    },
  });
  const slices = slicesOf(files);
  expect(slices.length).toBeGreaterThan(0);
  for (const slice of slices) {
    expect(slice.refs.get?.operation).toMatch(
      /openapi\.json#\/paths\/.+\/get$/,
    );
  }
  expect(indexOf(files).domainResources).toEqual({
    contexts: [],
    routes: [],
    seeds: [],
  });
});

it('changes the slice digest for a referenced schema, rule or Bruno edit without changing its card', async () => {
  const { projection, context } = project();
  const bruno = renderBruno(projection);
  const before = renderIndex(projection, context, bruno);
  const entry = entriesOf(before).find(
    (entry) => JSON.parse(before[cardKey(entry)]!).refs.rules.length,
  )!;
  expect(entry).toBeDefined();
  const card: Slice = JSON.parse(before[cardKey(entry)]!);
  const schema = card.refs.post.schemas[0]!.split('#')[1]!;
  const update = (next: Record<string, string>) => {
    expect(next[cardKey(entry)]).toBe(before[cardKey(entry)]);
    expect(
      entriesOf(next).find(({ sliceKey }) => sliceKey === entry.sliceKey)
        ?.digest,
    ).not.toBe(entry.digest);
  };
  const delivery = structuredClone(context.delivery);
  (
    pointerTarget(delivery.openapi, `#${schema}`) as Record<string, unknown>
  ).description = 'Changed referenced schema';
  update(renderIndex(projection, { ...context, delivery }, bruno));
  const next = structuredClone(context.model);
  next.rules.find(({ id }) => id === card.refs.rules[0]!.id)!.expression =
    'false';
  update(renderIndex(projection, { ...context, model: next }, bruno));
  const request = card.bruno.prefixFiles[0]!;
  update(
    renderIndex(projection, context, {
      ...bruno,
      [request]: bruno[request] + '\n',
    }),
  );
  const rendered = renderCompiledAcceptancePlan(
    compileAcceptancePlan(context.model, projection),
    context,
  );
  expect(indexOf(rendered).model.id).toBe(projection.modelId);
});

const shellFixture = (
  path: string,
  ref = path.slice(1),
  changes: Partial<SuiteStep> = {},
): SuiteStep => ({
  ref,
  contextRef: 'fixture',
  route: { method: 'POST', path },
  dependencies: [],
  navigation: { kind: 'entry', path },
  asOf: '2026-01-01T00:00:00Z',
  actingRoleRef: 'caller',
  status: 201,
  inputs: {},
  assertions: {},
  parameters: {},
  captures: {},
  requiredLinkRels: [],
  ...changes,
});

function syntheticProjection(steps: SuiteStep[]): SuiteProjection {
  return {
    modelId: 'fixture',
    execution: {
      auth: DEFAULT_WORKSPACE_CONFIG.delivery.auth,
      acceptance: DEFAULT_WORKSPACE_CONFIG.acceptance,
    },
    stages: [{ tier: 'smoke', bailOnFailure: true }],
    flows: [
      {
        id: 'smoke',
        origin: 'authored',
        tier: 'smoke',
        storyKind: 'primary',
        domainSeeds: [],
        steps,
      },
    ],
  };
}

it('maps dependencies through a read and direct navigation, not unrelated prior requests', () => {
  const projection = syntheticProjection([
    shellFixture('/a'),
    shellFixture('/b'),
    shellFixture('/a/id', 'read-a', {
      route: { method: 'GET', path: '/a/id' },
      navigation: { kind: 'follow-location', fromStepRef: 'a' },
      status: 200,
    }),
    shellFixture('/c', 'c', {
      navigation: { kind: 'follow-hal', fromStepRef: 'read-a', rel: 'ev:open' },
      dependencies: ['seed'],
    }),
  ]);
  projection.flows[0]!.domainSeeds = [
    {
      ref: 'seed',
      entityRef: 'party',
      path: '/parties/1',
      values: { id: '1' },
      dependsOn: [],
      captures: {},
    },
  ];
  const files = renderIndex(projection);
  expect(
    entriesOf(files).map(({ sliceKey, dependsOn, dependsOnDomainSeeds }) => [
      sliceKey,
      dependsOn,
      dependsOnDomainSeeds,
    ]),
  ).toEqual([
    ['post-a', [], false],
    ['post-b', [], false],
    ['post-c', ['post-a'], true],
  ]);
  expect(indexOf(files).model.digest).toBeNull();
  expect(indexOf(files).limitations).toContainEqual(
    expect.stringContaining('Delivery metadata'),
  );
  expect(indexOf(files).domainResources.seeds).toMatchObject([
    { ref: 'seed', values: { id: '1' }, instanceId: '1', flowIds: ['smoke'] },
  ]);
});

// Regression for 8994249fa.
it.each([false, true])(
  'assigns upstream slices before cheaper dependent stories (reversed source order: %s)',
  (reversed) => {
    const model = createAcceptanceModel();
    const payment = model.stories[0]!;
    const [signed, requested] = payment.steps;
    const request = model.entities.find(
      ({ id }) => id === requested!.workObjectRef,
    );
    if (request?.category !== 'evidence') throw new Error('Missing request');
    request.asyncAcceptance = true;
    const followUp = {
      ...payment,
      id: 'follow-up',
      prerequisites: [{ storyId: 'payment', stepId: 'signed', alias: 'prior' }],
      steps: [
        { ...signed!, values: { ...signed!.values, id: 'agreement-002' } },
      ],
    };
    model.stories.push(followUp, {
      ...followUp,
      id: 'a-final',
      prerequisites: [{ storyId: followUp.id }],
      steps: [
        { ...signed!, values: { ...signed!.values, id: 'agreement-003' } },
      ],
    });
    if (reversed) model.stories.reverse();

    const { projection, compiled, context } = project(model);
    const files = renderCompiledAcceptancePlan(compiled, context);
    expect(
      projection.flows
        .filter(
          ({ origin, id }) =>
            origin === 'authored' &&
            !model.readStories.some((s) => s.id === id),
        )
        .map(({ id }) => id),
    ).toEqual([payment.id, followUp.id, 'a-final']);
    const signRoute = context.delivery.routes.find(
      ({ purpose }) => purpose === 'sign',
    )!;
    const slice = slicesOf(files).find(
      ({ refs }) => refs.post?.routeId === signRoute.id,
    );
    expect(slice).toMatchObject({
      tier: 'smoke',
      introducedIn: {
        flowId: 'payment',
        stepRef: 'payment#signed',
        expectedStatus: 201,
      },
      bruno: { flowFolder: '00-smoke/flow-001' },
    });
    expect(files[slice!.introducedIn.bruFile]).toContain(
      'name: payment#signed',
    );
  },
);

it('keeps slice keys stable across story reordering and disambiguates path slugs', () => {
  const first = syntheticProjection([
    shellFixture('/a', 'a', {
      route: { method: 'POST', path: '/a', operationId: 'openA' },
    }),
  ]);
  const second = syntheticProjection([
    shellFixture('/b/c'),
    shellFixture('/b-c'),
  ]).flows[0]!;
  const both = {
    ...first,
    flows: [...first.flows, { ...second, id: 'other' }],
  };
  const ordered = entriesOf(renderIndex(both));
  expect(ordered.map(({ sliceKey }) => sliceKey)).toEqual(
    entriesOf(renderIndex({ ...both, flows: [...both.flows].reverse() })).map(
      ({ sliceKey }) => sliceKey,
    ),
  );
  expect(ordered[0]?.sliceKey).toBe('openA');
  expect(ordered.slice(1).map(({ sliceKey }) => sliceKey)).toEqual([
    expect.stringMatching(/^post-b-c~/),
    expect.stringMatching(/^post-b-c~/),
  ]);
  expect(new Set(ordered.map(({ file }) => file)).size).toBe(3);
});

it('changes the digest of later slices that reuse a changed verification prefix', () => {
  const a = shellFixture('/a');
  const b = shellFixture('/b');
  const before = entriesOf(renderIndex(syntheticProjection([a, b])));
  const after = entriesOf(
    renderIndex(syntheticProjection([{ ...a, status: 202 }, b])),
  );
  expect(after[0]?.sliceKey).toBe(before[0]?.sliceKey);
  expect(after[0]?.digest).not.toBe(before[0]?.digest);
  expect(after[1]?.digest).not.toBe(before[1]?.digest);
});

it('changes exactly the Bruno prefix digests that include an edited request', () => {
  const projection = syntheticProjection(
    ['/a', '/b', '/c', '/d'].map((path) => shellFixture(path)),
  );
  const files = renderBruno(projection);
  const baseline = renderIndex(projection, {}, files);
  const entries = entriesOf(baseline);
  const slices = slicesOf(baseline);
  const requests = slices.at(-1)!.bruno.prefixFiles;
  for (const name of requests) {
    const changed = renderIndex(
      projection,
      {},
      { ...files, [name]: `${files[name]}\n` },
    );
    const updated = entriesOf(changed);
    for (const [index, slice] of slices.entries()) {
      const entry = entries[index]!;
      expect(changed[cardKey(entry)]).toBe(baseline[cardKey(entry)]);
      expect(updated[index]?.digest !== entry.digest).toBe(
        slice.bruno.prefixFiles.includes(name),
      );
    }
    expect(renderIndex(projection, {}, files)).toEqual(baseline);
  }
});

it('tracks shared Bruno files and only the folder hierarchy used by each slice', () => {
  const projection = syntheticProjection([shellFixture('/a')]);
  const flow = projection.flows[0]!;
  projection.stages = [
    ...projection.stages,
    { tier: 'derived_negative', bailOnFailure: false },
  ];
  projection.flows.push(
    { ...flow, id: 'other', steps: [shellFixture('/b')] },
    {
      ...flow,
      id: 'derived-a',
      origin: 'derived',
      tier: 'derived_negative',
      derivation: {
        rule: 'input.forbidden_field',
        distinguishingKey: 'id',
        sourceFlowId: flow.id,
        sourceStepRef: 'a',
      },
      steps: [shellFixture('/a', 'reject', { status: 422 })],
    },
  );
  const files = renderBruno(projection);
  const baseline = renderIndex(projection, {}, files);
  for (const [file, expected] of [
    ['bruno.json', ['post-a', 'post-b']],
    ['collection.bru', ['post-a', 'post-b']],
    ['environments/test.bru', ['post-a', 'post-b']],
    ['00-smoke/folder.bru', ['post-a', 'post-b']],
    ['00-smoke/flow-001/folder.bru', ['post-a']],
    ['00-smoke/flow-002/folder.bru', ['post-b']],
    ['30-derived-neg/folder.bru', ['post-a']],
    ['30-derived-neg/derived-a/folder.bru', ['post-a']],
  ] as const) {
    expect(files[file]).toBeDefined();
    const updated = renderIndex(
      projection,
      {},
      { ...files, [file]: files[file] + '\n' },
    );
    expect(slicesOf(updated)).toEqual(slicesOf(baseline));
    expect(
      entriesOf(updated).flatMap(({ sliceKey, digest }, index) =>
        digest === entriesOf(baseline)[index]!.digest ? [] : [sliceKey],
      ),
    ).toEqual(expected);
  }
});

it('traverses long read chains iteratively and stops at the nearest prior slice', () => {
  const reads = Array.from({ length: 12_000 }, (_, index) =>
    shellFixture('/a/id', `read-${index}`, {
      route: { method: 'GET', path: '/a/id' },
      dependencies: [index === 0 ? 'a' : `read-${index - 1}`],
      status: 200,
    }),
  );
  const projection = syntheticProjection([
    shellFixture('/a'),
    shellFixture('/b', 'b', { dependencies: ['a'] }),
    ...reads,
    shellFixture('/c', 'c', { dependencies: [reads.at(-1)!.ref, 'b'] }),
  ]);
  const requests = Object.fromEntries(
    layoutBrunoFlows(projection.flows)[0]!.requestPaths.map((file) => [
      file,
      '',
    ]),
  );
  expect(
    entriesOf(renderIndex(projection, {}, requests)).map(
      ({ sliceKey, dependsOn }) => [sliceKey, dependsOn],
    ),
  ).toEqual([
    ['post-a', []],
    ['post-b', ['post-a']],
    ['post-c', ['post-a', 'post-b']],
  ]);
});

it.each([
  'column-subscription',
  'commodity-rfp',
  'freight-dispatch',
  'home-renovation', // Historical multi-entry regression fixture.
  'insurance-claim',
  'saas-usage-billing',
  'venue-booking-cancellation',
  'performance-agreement',
  'sprint-delivery',
  'video-vip-membership',
])(
  'references only rendered Bruno files and resolvable causal dependencies for %s',
  async (example) => {
    const root = exampleRoot(example);
    const { document: model, issues } = await readModelDirectory(
      `${root}/.evidence/model`,
    );
    expect(issues).toEqual([]);
    const delivery = buildDelivery(model);
    const projection = projectAcceptanceTests(
      model,
      delivery.routes,
      undefined,
      delivery.openapi,
      { delivery },
    );
    const bruno = renderBruno(projection);
    const files = renderIndex(projection, { delivery, model });
    const entries = entriesOf(files);
    const byKey = new Map(entries.map((entry) => [entry.sliceKey, entry]));
    expect(byKey.size).toBe(entries.length);
    function checkDeps(key: string, visiting: Set<string>) {
      expect(visiting.has(key), `Cyclic dependency: ${key}`).toBe(false);
      const entry = byKey.get(key)!;
      expect(entry).toBeDefined();
      for (const dep of entry.dependsOn)
        checkDeps(dep, new Set([...visiting, key]));
    }
    for (const entry of entries) {
      checkDeps(entry.sliceKey, new Set());
      expect(JSON.parse(files[cardKey(entry)]!)).toMatchObject({
        sliceKey: entry.sliceKey,
        dependsOn: entry.dependsOn,
        dependsOnDomainSeeds: entry.dependsOnDomainSeeds,
      });
    }
    expect(
      Object.keys(files).filter((key) => key.startsWith('index/slices/')),
    ).toHaveLength(entries.length);
    const authored = projection.flows.filter(
      ({ origin }) => origin === 'authored',
    );
    const expectedWriteIds = new Set(
      authored.flatMap(({ steps }) =>
        steps
          .filter(({ route }) => route.method !== 'GET')
          .map(({ route }) => route.id),
      ),
    );
    const slices = slicesOf(files);
    expect(
      slices
        .flatMap(({ refs }) => (refs.write ?? refs.post)?.routeId ?? [])
        .sort(),
    ).toEqual([...expectedWriteIds].sort());
    if (entries.some((entry) => entry.sliceKey === 'updateThingColumn'))
      expect(
        entries.find((entry) => entry.sliceKey === 'signContractSubscription')
          ?.dependsOn,
      ).toContain('updateThingColumn');
    let inPlaceCount = 0;
    for (const { bruno: slice, introducedIn, refs } of slices) {
      expect(slice.prefixFiles).toHaveLength(introducedIn.stepSeq);
      expect(slice.prefixFiles.at(-1)).toBe(introducedIn.bruFile);
      for (const [i, file] of slice.prefixFiles.entries()) {
        expect(bruno[file], file).toContain(`seq: ${i + 1}`);
        expect(slice.prefixCommand).toContain(file);
      }
      if (refs.get)
        expect(refs.get.operation).toMatch(/openapi\.json#\/paths\/.+\/get$/);
      for (const candidate of [
        ...slice.inPlaceDerived,
        ...slice.otherDerived,
      ]) {
        expect(bruno[`${candidate.folder}/folder.bru`]).toBeDefined();
        const flow = projection.flows.find(({ id }) => id === candidate.id)!;
        expect(flow.steps.at(-1)?.route.id).toBe(
          (refs.write ?? refs.post ?? refs.get!).routeId,
        );
      }
      for (const candidate of slice.inPlaceDerived) {
        expect(candidate.sourceFlowId).toBe(introducedIn.flowId);
        expect(candidate.command).toContain(candidate.folder);
        inPlaceCount += 1;
      }
    }
    expect(inPlaceCount).toBeGreaterThan(0);
  },
  30_000,
);
