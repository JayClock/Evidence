import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery, digestBytes } from '@evidence-poc/evidence-api';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import {
  readDeliverySelection,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';
import { projectAcceptanceTests } from '../../compiler/projectSuite.js';
import { renderDeliverables } from '../../pipelines/renderDeliverables.js';
import type { SuiteProjection, SuiteStep } from '../../compiler/types.js';
import { renderAcceptanceSuite } from '../suiteRenderer.js';
import { renderBruno } from './brunoRenderer.js';
import { renderBrunoContractIndex as renderIndex } from './contractIndexRenderer.js';
import { canonical } from '../../suite/selection.js';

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
  postRoute: { id: string; path: string; itemPath: string };
  getRoute: { path: string } | null;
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
  inlineNegativeSteps: { ref: string; seq: number }[];
}

const indexOf = (files: Record<string, string>) =>
  JSON.parse(files['index/manifest.json']!);
const cardKey = ({ file }: Entry) =>
  file.replace(/^\.evidence\/acceptance\//, '');
const entriesOf = (files: Record<string, string>): Entry[] =>
  indexOf(files).slices;
const slicesOf = (files: Record<string, string>): Slice[] =>
  entriesOf(files).map((entry) => JSON.parse(files[cardKey(entry)]!));

function project(
  model = createAcceptanceModel(),
  format: SuiteProjection['hypermediaFormat'] = 'hal',
) {
  const delivery = buildDelivery(model, format);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  return { projection, context: { delivery, model } };
}

it('emits only byte-stable contract cards, a manifest and separate triage with Bruno', () => {
  const { projection, context } = project();
  const files = renderIndex(projection, context);
  expect(files).toEqual(renderIndex(projection, context));
  expect(Object.keys(files).sort()).toEqual([
    'index/manifest.json',
    ...entriesOf(files).map(cardKey),
    'index/triage.json',
  ]);
  expect(indexOf(files)).not.toHaveProperty('queue');
  expect(indexOf(files)).toMatchObject({
    schemaVersion: '1.0',
    model: {
      id: projection.modelId,
      name: context.delivery.modelName,
      version: context.delivery.modelVersion,
      digest: context.delivery.digests.model,
    },
  });
  expect(indexOf(files).contract.pipelineOrder).toHaveLength(6);
  expect(indexOf(files).contract.pipelineOrder[1]).toMatchObject({
    step: 2,
    status: 403,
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
    const post = byId.get(slice.postRoute.id)!;
    expect(slice.sliceKey).toBe(post.operationId);
    expect(entry.digest).toBe(`sha256:${digestBytes(canonical(slice))}`);
    for (const taskField of ['id', 'kind', 'title'])
      expect(slice).not.toHaveProperty(taskField);
    expect(slice).toMatchObject({
      capabilities: post.capabilities,
      lineageRefs: post.lineageRefs,
      causalPredecessors: post.causalPredecessors,
      concurrency: {
        shape: post.shape,
        ...(post.uniquenessScope && {
          uniquenessScope: post.uniquenessScope,
          conflictStatus: 409,
          conflictCode: 'state.conflict',
        }),
      },
      getRoute: {
        cacheContract: context.delivery.routes.find(
          ({ method, path }) => method === 'GET' && path === post.itemPath,
        )!.cacheContract,
      },
    });
  }
  expect(indexOf(files)).not.toHaveProperty('triage');
  expect(indexOf(files).contract).not.toHaveProperty('triage');
  expect(JSON.parse(files['index/triage.json']!)).toMatchObject({
    schemaVersion: '1.0',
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
  expect(
    renderAcceptanceSuite(projection, { indexContext: context }),
  ).toMatchObject(files);
  expect(
    Object.keys(
      renderAcceptanceSuite(projection, {
        bruno: false,
        indexContext: context,
      }),
    ),
  ).toEqual(['evidence-acceptance.json']);
});

it.each([
  ['hal', 'application/hal+json', '_links'],
  ['hal-forms', 'application/prs.hal-forms+json', '_templates'],
] as const)(
  'specializes the shared contract for %s',
  (format, mediaType, actionContainer) => {
    const { projection, context } = project(undefined, format);
    const files = renderIndex(projection, context);
    expect(indexOf(files)).toMatchObject({
      model: { hypermediaFormat: format, mediaType },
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
      expect(slice.getRoute?.path).toBe(slice.postRoute.itemPath);
    }
    expect(indexOf(files).domainResources).toEqual({
      contexts: [],
      routes: [],
      seeds: [],
    });
  },
);

it('uses the same winning route owner for slices and deployment views without moving their URIs', async () => {
  const model = createAcceptanceModel();
  const { routes, contexts } = buildDelivery(model);
  const post = routes.find(({ purpose }) => purpose === 'request')!;
  const options = { openapi: true, tests: true };
  const base = await renderDeliverables(model, options);
  const projected = await renderDeliverables(model, {
    ...options,
    deploymentOverlay: {
      schemaVersion: '1.0',
      units: [
        { id: 'core', includeContexts: contexts.map(({ id }) => id) },
        { id: 'requests', includeRoutes: [post.id] },
      ],
    },
  });
  expect(projected.releaseFiles['openapi.json']).toBe(
    base.releaseFiles['openapi.json'],
  );
  expect(
    JSON.parse(projected.releaseFiles['deployments/requests/openapi.json']!)
      .paths,
  ).toEqual({
    [post.path]: {
      post: JSON.parse(base.releaseFiles['openapi.json']!).paths[post.path]
        .post,
    },
  });
  expect(
    slicesOf(base.files).find(({ postRoute }) => postRoute.id === post.id),
  ).not.toHaveProperty('deploymentUnit');
  expect(
    slicesOf(projected.files).find(({ postRoute }) => postRoute.id === post.id),
  ).toMatchObject({
    deploymentUnit: 'requests',
    getRoute: { path: post.itemPath, deploymentUnit: 'core' },
  });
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
    hypermediaFormat: 'hal',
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

it('changes only the digest of a changed slice card', () => {
  const a = shellFixture('/a');
  const b = shellFixture('/b');
  const before = entriesOf(renderIndex(syntheticProjection([a, b])));
  const after = entriesOf(
    renderIndex(syntheticProjection([{ ...a, status: 202 }, b])),
  );
  expect(after[0]?.sliceKey).toBe(before[0]?.sliceKey);
  expect(after[0]?.digest).not.toBe(before[0]?.digest);
  expect(after[1]).toEqual(before[1]);
});

it('folds inline rejections into a successful prefix, but never skips required earlier requests', () => {
  const reject = shellFixture('/a', 'reject-a', { status: 422 });
  const a = shellFixture('/a');
  const b = shellFixture('/b');
  const folded = slicesOf(renderIndex(syntheticProjection([reject, a, b])));
  expect(folded[0]?.introducedIn.expectedStatus).toBe(201);
  expect(folded[0]?.inlineNegativeSteps).toMatchObject([
    { ref: 'reject-a', seq: 1 },
  ]);
  expect(folded[0]?.bruno.prefixFiles).toHaveLength(2);
  const separate = slicesOf(renderIndex(syntheticProjection([reject, b, a])));
  expect(separate.map(({ postRoute }) => postRoute.path)).toEqual(['/a', '/b']);
  expect(separate[0]?.introducedIn.expectedStatus).toBe(422);
});

it.each([
  'column-subscription',
  'commodity-rfp',
  'freight-dispatch',
  'home-renovation',
  'performance-agreement',
  'sprint-delivery',
  'video-vip-membership',
])(
  'references only rendered Bruno files and resolvable causal dependencies for %s',
  async (example) => {
    const root = fileURLToPath(
      new URL(`../../../../../examples/${example}`, import.meta.url),
    );
    const { document: model, issues } = await readModelDirectory(
      `${root}/.evidence/model`,
    );
    expect(issues).toEqual([]);
    const delivery = buildDelivery(
      model,
      undefined,
      readDeliverySelection(root),
    );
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
    const expectedPostIds = new Set(
      authored.flatMap(({ steps }) =>
        steps
          .filter(({ route }) => route.method === 'POST')
          .map(({ route }) => route.id),
      ),
    );
    const slices = slicesOf(files);
    expect(slices.map(({ postRoute }) => postRoute.id).sort()).toEqual(
      [...expectedPostIds].sort(),
    );
    let inPlaceCount = 0;
    for (const { bruno: slice, introducedIn, postRoute, getRoute } of slices) {
      expect(slice.prefixFiles).toHaveLength(introducedIn.stepSeq);
      expect(slice.prefixFiles.at(-1)).toBe(introducedIn.bruFile);
      for (const [i, file] of slice.prefixFiles.entries()) {
        expect(bruno[file], file).toContain(`seq: ${i + 1}`);
        expect(slice.prefixCommand).toContain(file);
      }
      if (getRoute) expect(getRoute.path).toBe(postRoute.itemPath);
      for (const candidate of [
        ...slice.inPlaceDerived,
        ...slice.otherDerived,
      ]) {
        expect(bruno[`${candidate.folder}/folder.bru`]).toBeDefined();
        const flow = projection.flows.find(({ id }) => id === candidate.id)!;
        expect(flow.steps.at(-1)?.route.id).toBe(postRoute.id);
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
