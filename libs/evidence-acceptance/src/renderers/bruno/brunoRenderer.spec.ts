import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { projectAcceptanceTests } from '../../compiler/projectSuite.js';
import { renderBruno } from './brunoRenderer.js';
import { renderAcceptanceSuite } from '../suiteRenderer.js';

// Bruno's official parser currently ships no TypeScript declarations.
const { bruToJsonV2, bruToEnvJsonV2, collectionBruToJson } = createRequire(
  import.meta.url,
)('@usebruno/lang') as {
  bruToJsonV2(source: string): { body: { json: string }; tests?: string };
  bruToEnvJsonV2(source: string): unknown;
  collectionBruToJson(source: string): unknown;
};

it('renders a deterministic native collection with ordered requests, tags and isolated captures', () => {
  const projection = projectAcceptanceTests(
    createAcceptanceModel(),
    undefined,
    undefined,
    undefined,
    { includeDerivedNegative: false },
  );
  const flow = projection.flows[0]!;
  flow.tags = ['smoke-test', 'regression'];
  flow.steps[2]!.asOf = '2026-06-01T00:03:00Z';
  projection.flows.push({ ...structuredClone(flow), id: 'another flow' });
  const files = renderBruno(projection);
  expect(renderBruno(projection)).toEqual(files);
  expect(JSON.parse(files['bruno.json']!)).toEqual({
    version: '1',
    name: `${projection.modelId} acceptance`,
    type: 'collection',
  });
  expect(collectionBruToJson(files['collection.bru']!)).toMatchObject({
    docs: expect.stringContaining('Test environment only'),
  });
  expect(bruToEnvJsonV2(files['environments/test.bru']!)).toMatchObject({
    variables: expect.arrayContaining([
      expect.objectContaining({ name: 'host', value: 'http://localhost:8080' }),
      expect.objectContaining({
        name: 'asOf_2',
        value: '2026-06-01T00:03:00Z',
      }),
    ]),
  });
  for (const directory of ['flow-001', 'flow-002']) {
    const prefix = `00-smoke/${directory}/`;
    expect(collectionBruToJson(files[`${prefix}folder.bru`]!)).toMatchObject({
      meta: {
        seq: directory === 'flow-001' ? '1' : '2',
        tags: ['tier-smoke', 'sync', 'smoke-test', 'regression'],
      },
    });
    const requests = Object.keys(files)
      .filter(
        (path) => path.startsWith(prefix) && !path.endsWith('/folder.bru'),
      )
      .sort();
    expect(requests).toHaveLength(3);
    const [request, confirm] = requests
      .slice(1)
      .map((path) => bruToJsonV2(files[path]!));
    const flowNumber = directory === 'flow-001' ? 1 : 2;
    expect(request).toMatchObject({
      vars: {
        res: expect.arrayContaining([
          expect.objectContaining({
            name: `capture_${flowNumber}_2_1`,
            value: 'res.body?.id',
            enabled: true,
          }),
          expect.objectContaining({
            value: 'res.body?._links?.["ev:confirm-payment"]',
          }),
        ]),
      },
    });
    expect(confirm).toMatchObject({
      meta: { name: flow.steps[2]!.ref, seq: '3' },
      http: {
        method: 'post',
        url: '{{host}}',
      },
      headers: expect.arrayContaining([
        expect.objectContaining({
          name: 'x-evidence-role',
          value: flow.steps[2]!.actingRoleRef,
        }),
        expect.objectContaining({
          name: 'x-evidence-asof',
          value: '{{asOf_2}}',
        }),
      ]),
      assertions: expect.arrayContaining([
        expect.objectContaining({ name: 'res.status', value: 'eq 201' }),
        expect.objectContaining({
          name: 'res.body?.total_amount',
          value: 'eq 500',
        }),
      ]),
      settings: { followRedirects: false, timeout: 5000 },
    });
  }
});

it('uses the projected GET cache contract in the generated Bruno tests', () => {
  const model = createAcceptanceModel();
  const delivery = buildDelivery(model);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { includeDerivedNegative: false },
  );
  const route = delivery.routes.find(
    (candidate) => candidate.cacheContract?.supportsEtag,
  )!;
  const flow = projection.flows[0]!;
  const { asOf, actingRoleRef } = flow.steps[0]!;
  flow.steps = [
    {
      ref: 'read',
      route,
      contextRef: route.contextRef,
      asOf,
      actingRoleRef,
      status: 200,
      navigation: { kind: 'entry', path: '/example' },
      dependencies: [],
      inputs: {},
      assertions: {},
      parameters: {},
      captures: {},
      requiredLinkRels: [],
    },
  ];
  const file =
    renderAcceptanceSuite(projection)['00-smoke/flow-001/001-read.bru']!;
  const run = (
    cacheControl: string,
    vary = 'authorization, Accept, X-Evidence-Role',
    etag = 'W/"tag"',
  ) => {
    const headers: Record<string, string> = {
      'content-type': 'application/hal+json',
      'cache-control': cacheControl,
      vary,
      etag,
    };
    runInNewContext(bruToJsonV2(file).tests!, {
      test: (_name: string, callback: () => void) => callback(),
      expect,
      res: { getHeader: (name: string) => headers[name] },
    });
  };
  expect(() => run('Private, NO-CACHE')).not.toThrow();
  expect(() => run('public, private, no-cache')).toThrow();
  expect(() => run('private, no-cache', 'Accept')).toThrow();
  expect(() => run('private, no-cache', undefined, '')).toThrow();
});

it('follows the advertised HAL-FORMS template in the generated Bruno command', () => {
  const model = createAcceptanceModel();
  const { routes, openapi } = buildDelivery(model, 'hal-forms');
  const projection = projectAcceptanceTests(model, routes, undefined, openapi);
  const files = renderBruno(projection);
  const producer = files['00-smoke/flow-001/002-requested.bru']!;
  const consumer = files['00-smoke/flow-001/003-confirmed.bru']!;
  expect(bruToJsonV2(producer)).toMatchObject({
    headers: expect.arrayContaining([
      {
        name: 'Accept',
        value: 'application/prs.hal-forms+json, application/json',
        enabled: true,
      },
    ]),
    vars: {
      res: expect.arrayContaining([
        expect.objectContaining({
          value: 'res.body?._templates?.["confirm-payment"]',
        }),
      ]),
    },
    tests: expect.not.stringContaining('HAL-FORMS template confirm-payment'),
  });
  expect(consumer).toContain('value.target');
  expect(consumer).toContain('Missing confirm-payment target');
  expect(consumer).not.toContain('ev:confirm-payment');
  expect(bruToJsonV2(consumer)).toMatchObject({ http: { method: 'post' } });
});

it('projects tier, story kind and rule tags, adapting business labels only in Bruno', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const smoke = projection.flows[0]!;
  const originalTags = ['付款: 发起', '付款--发起', 'origin:authored', '!?\n}'];
  smoke.tags = [...originalTags];
  projection.flows.splice(
    1,
    0,
    {
      ...smoke,
      id: 'branch',
      tier: 'happy',
      storyKind: 'breach_branch',
      parentFlowId: smoke.id,
      tags: [],
    },
    {
      ...smoke,
      id: 'negative',
      tier: 'authored_negative',
      storyKind: 'negative',
      tags: [],
    },
  );
  const derived = projection.flows.find(
    ({ derivation }) => derivation?.rule === 'auth.forbidden_role',
  )!;
  const files = renderBruno(projection);
  for (const [index, [folder, name]] of [
    ['00-smoke', 'Smoke'],
    ['10-happy-path', 'Happy path'],
    ['20-authored-neg', 'Authored negative'],
    ['30-derived-neg', 'Derived negative'],
  ].entries()) {
    expect(collectionBruToJson(files[`${folder}/folder.bru`]!)).toMatchObject({
      meta: { name, seq: String(index + 1) },
    });
  }
  expect(
    collectionBruToJson(files['00-smoke/flow-001/folder.bru']!),
  ).toMatchObject({
    meta: { tags: ['tier-smoke', 'sync', '付款-发起', 'origin-authored'] },
    docs: expect.stringContaining(JSON.stringify(originalTags.at(-1))),
  });
  expect(
    collectionBruToJson(files['10-happy-path/flow-001/folder.bru']!),
  ).toMatchObject({
    meta: { tags: ['tier-happy', 'sync', 'breach-branch'] },
  });
  expect(
    collectionBruToJson(files['20-authored-neg/flow-001/folder.bru']!),
  ).toMatchObject({
    meta: { tags: ['tier-neg-authored', 'sync'] },
  });
  expect(
    collectionBruToJson(
      files[`30-derived-neg/${encodeURIComponent(derived.id)}/folder.bru`]!,
    ),
  ).toMatchObject({
    meta: { tags: expect.arrayContaining(['tier-neg-derived', 'rule-auth']) },
  });
  expect(smoke.tags).toEqual(originalTags);
});

it('renders deep equality, literal strings, 202 Location and exact decimal values without coercion', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const step = projection.flows[0]!.steps[0]!;
  step.status = 202;
  step.inputs = { wide: '18446744073709551615', note: 'a\n}' };
  step.assertions = {
    '$.wide': step.inputs.wide,
    '$.enabled': false,
    '$.nullable': null,
    '$["foo:bar"][0]': { list: [2, 1] },
    "$.values['say\\'hi']": '${literal}`\\',
  };
  const files = renderBruno(projection);
  const request = bruToJsonV2(
    files[
      Object.keys(files).find((key) =>
        key.startsWith('00-smoke/flow-001/001-'),
      )!
    ]!,
  );
  expect(JSON.parse(request.body.json)).toEqual(step.inputs);
  expect(request).toMatchObject({
    assertions: expect.arrayContaining([
      expect.objectContaining({ name: 'res.status', value: 'eq 202' }),
      expect.objectContaining({
        name: 'res.body?.wide',
        value: 'eq "18446744073709551615"',
      }),
      expect.objectContaining({ name: 'res.body?.enabled', value: 'eq false' }),
      expect.objectContaining({ name: 'res.body?.nullable', value: 'eq null' }),
    ]),
  });
  expect(request.tests).toContain(
    'expect(res.body?.["foo:bar"]?.[0]).to.deep.equal(',
  );
  expect(request.tests).toContain(
    'expect(res.body?.values?.["say\'hi"]).to.equal(',
  );
  expect(request.tests).toContain(
    'expect(res.getHeader("location")).to.be.a("string").and.match(/\\S/)',
  );
});

it.each([
  'column-subscription',
  'commodity-rfp',
  'home-renovation',
  'sprint-delivery',
  'video-vip-membership',
  'freight-dispatch',
  'performance-agreement',
])(
  'renders all %s acceptance requests as native Bru syntax',
  async (example) => {
    const path = new URL(
      `../../../../../examples/${example}/.evidence/model`,
      import.meta.url,
    );
    const { document, issues } = await readModelDirectory(fileURLToPath(path));
    expect(issues).toEqual([]);
    const projection = projectAcceptanceTests(document);
    const requests = Object.entries(renderBruno(projection)).filter(
      ([name]) => name.split('/').length === 3 && !name.endsWith('/folder.bru'),
    );
    expect(requests).toHaveLength(
      projection.flows.flatMap(({ steps }) => steps).length,
    );
    for (const [, request] of requests) bruToJsonV2(request);
  },
  30_000,
);

it('fails closed on unsafe model literals and unsupported JSONPath', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const step = projection.flows[0]!.steps[0]!;
  step.inputs = { id: '{{host}}' };
  expect(() => renderBruno(projection)).toThrow('TEST_TEMPLATE_UNSUPPORTED');
  step.inputs = { id: Number.MAX_SAFE_INTEGER + 1 };
  expect(() => renderBruno(projection)).toThrow('unsafe numeric literal');
  step.inputs = {};
  step.assertions = { '$..id': 'foo' };
  expect(() => renderBruno(projection)).toThrow('single-node JSONPath');
});
