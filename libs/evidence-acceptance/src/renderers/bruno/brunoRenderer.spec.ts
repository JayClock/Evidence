import { exampleRoot } from '../../../tests/support/fulfillmentExamples.js';
import {
  bruToJsonV2,
  bruToEnvJsonV2,
  collectionBruToJson,
} from '@usebruno/lang';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import { assert, expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { workspaceConfigSchema } from '@evidence/schema';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { layoutBrunoFlows } from './brunoLayout.js';
import { renderBruno } from './brunoRenderer.js';

function runBrunoRequest(
  files: Record<string, string>,
  requestScript: string,
  sandbox: Record<string, unknown>,
) {
  const context = createContext(sandbox);
  const collection = collectionBruToJson(files['collection.bru']!);
  for (const script of [collection.script?.req, requestScript])
    if (script) runInContext(`(function () {\n${script}\n})();`, context);
}

function runBrunoTests(
  files: Record<string, string>,
  file: string,
  sandbox: Record<string, unknown>,
) {
  const context = createContext(sandbox);
  for (const script of [
    collectionBruToJson(files['collection.bru']!).tests,
    bruToJsonV2(file).tests,
  ])
    if (script) runInContext(`(function () {\n${script}\n})();`, context);
}

it('exports two complete subscription rehearsals with their own Bruno clocks and labels', async () => {
  const { document, issues } = await readModelDirectory(
    `${exampleRoot('column-subscription')}/.evidence/model`,
  );
  expect(issues).toEqual([]);
  const projection = projectAcceptanceTests(
    document,
    undefined,
    'journey-monthly-royalty',
  );
  const [flow] = projection.flows;
  expect(flow?.steps.map(({ ref }) => ref)).toContain(
    'monthly-author-royalty#settle-royalty',
  );
  expect(
    flow?.steps
      .filter(({ ref }) => ref.endsWith('#subscribe-1'))
      .map(({ asOf, instanceLabel }) => [asOf, instanceLabel]),
  ).toEqual([
    ['2026-08-10T09:00:00Z', '第一位订阅读者'],
    ['2026-08-12T09:00:00Z', '第二位订阅读者'],
  ]);
  const files = renderBruno(projection);
  for (const [alias, label, day] of [
    ['sub1', '第一位订阅读者', '10'],
    ['sub2', '第二位订阅读者', '12'],
  ]) {
    const request = Object.values(files).find((body) =>
      body.includes(`name: ${label} · ${alias}#subscribe-1`),
    );
    const clock = request?.match(
      /^ {2}x-evidence-asof: \{\{(asOf(?:_\d+)?)\}\}$/mu,
    )?.[1];
    expect(clock).toBeDefined();
    expect(bruToEnvJsonV2(files['environments/test.bru']!)).toMatchObject({
      variables: expect.arrayContaining([
        expect.objectContaining({
          name: clock,
          value: `2026-08-${day}T09:00:00Z`,
        }),
      ]),
    });
  }
});

it('exports an exact problem type assertion for a forbidden field', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const layout = layoutBrunoFlows(projection.flows);
  const requestPath = layout
    .find(({ flow }) => flow.derivation?.rule === 'input.forbidden_field')
    ?.requestPaths.at(-1);
  assert(requestPath);
  const file = renderBruno(projection)[requestPath];
  assert(file);
  const request = bruToJsonV2(file);
  expect(request).toMatchObject({
    assertions: expect.arrayContaining([
      {
        name: 'res.body?.type',
        value: 'eq "https://evidence.local/problems/input.forbiddenField"',
        enabled: true,
      },
    ]),
  });
});

it('rejects a correctly coded problem response with a wrong body status or absent detail', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const layout = layoutBrunoFlows(projection.flows);
  const requestPath = layout
    .find(({ flow }) => flow.derivation?.rule === 'input.forbidden_field')!
    .requestPaths.at(-1)!;
  const files = renderBruno(projection);
  const problem = {
    status: 422,
    type: 'https://evidence.local/problems/input.forbiddenField',
    title: 'Forbidden field',
    code: 'input.forbiddenField',
    detail: 'The server computes this field',
    instance: '/orders',
  };
  for (const [change, failed] of [
    [{}, []],
    [{ status: 409 }, ['Problem body status']],
    [{ detail: undefined }, ['Problem body detail']],
  ] as const) {
    const failures: string[] = [];
    runBrunoTests(files, files[requestPath]!, {
      expect,
      test(name: string, run: () => void) {
        if (!name.startsWith('Problem body ')) return;
        try {
          run();
        } catch {
          failures.push(name);
        }
      },
      res: { body: { ...problem, ...change } },
    });
    expect(failures).toEqual(failed);
  }
});

it('renders a deterministic native collection with ordered requests, tags and isolated captures', () => {
  const projection = projectAcceptanceTests(
    createAcceptanceModel(),
    undefined,
    'payment',
    undefined,
    { includeDerivedNegative: false },
  );
  const flow = projection.flows[0]!;
  flow.tags = ['smoke-test', 'regression'];
  const confirmation = flow.steps.find(
    ({ route }) => route.purpose === 'confirm',
  )!;
  confirmation.asOf = '2026-06-01T00:03:00Z';
  projection.flows.push({ ...structuredClone(flow), id: 'another flow' });
  const files = renderBruno(projection);
  expect(renderBruno(projection)).toEqual(files);
  expect(JSON.parse(files['bruno.json']!)).toEqual({
    version: '1',
    name: `${projection.modelId} acceptance`,
    type: 'collection',
    scripts: { flow: 'sequential' },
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
    expect(requests).toHaveLength(5);
    const [, , request, discovery, confirm] = requests.map((path) =>
      bruToJsonV2(files[path]!),
    );
    const flowNumber = directory === 'flow-001' ? 1 : 2;
    expect(request).toMatchObject({
      vars: {
        res: expect.arrayContaining([
          expect.objectContaining({
            name: `capture_${flowNumber}_3_1`,
            value: 'res.body?.id',
            enabled: true,
          }),
        ]),
      },
    });
    expect(discovery).toMatchObject({
      vars: {
        res: expect.arrayContaining([
          expect.objectContaining({
            value: 'res.body?._links?.["ev:confirm-payment"]',
          }),
        ]),
      },
    });
    expect(confirm).toMatchObject({
      meta: { name: confirmation.ref, seq: '5' },
      http: {
        method: 'post',
        url: '{{host}}',
      },
      headers: expect.arrayContaining([
        expect.objectContaining({
          name: 'Authorization',
          value: expect.stringMatching(/^Bearer \{\{auth_primary_/),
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
  const files = renderBruno(projection, {
    cacheByPath: new Map([[route.path, route.cacheContract!]]),
  });
  const file = files['00-smoke/flow-001/001-read.bru']!;
  const run = (
    cacheControl: string,
    vary = 'Accept, Authorization',
    etag = 'W/"tag"',
    mock = false,
  ) => {
    const headers: Record<string, string> = {
      'content-type': 'application/hal+json',
      'cache-control': cacheControl,
      vary,
      etag,
      ...(mock && { 'x-evidence-mock': '1' }),
    };
    runBrunoTests(files, file, {
      test: (_name: string, callback: () => void) => callback(),
      expect,
      res: { getHeader: (name: string) => headers[name] },
    });
  };
  expect(() => run('Private, NO-CACHE')).not.toThrow();
  expect(() => run('Private, NO-CACHE', undefined, undefined, true)).toThrow();
  expect(() => run('public, private, no-cache')).toThrow();
  expect(() => run('private, no-cache', 'Accept-Language')).toThrow();
  expect(() => run('private, no-cache', undefined, '')).toThrow();
});

it.each([undefined, 'current'])(
  'follows the advertised HAL action link with name %s',
  (name) => {
    const model = createAcceptanceModel();
    const { routes, openapi } = buildDelivery(model);
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      openapi,
    );
    const confirm = projection.flows[0]!.steps.find(
      ({ route }) => route.purpose === 'confirm',
    )!;
    if (confirm.navigation.kind !== 'follow-hal')
      throw new Error('Expected a HAL action');
    confirm.navigation.name = name;
    const files = renderBruno(projection);
    const producer = files['00-smoke/flow-001/003-requested.bru']!;
    const discovery = files['00-smoke/flow-001/004-discover.bru']!;
    const consumer = files['00-smoke/flow-001/005-confirmed.bru']!;
    expect(bruToJsonV2(producer).tests).toContain(
      '"forbidden":["ev:confirm-payment"]',
    );
    expect(collectionBruToJson(files['collection.bru']!)).toMatchObject({
      headers: expect.arrayContaining([
        {
          name: 'Accept',
          value: 'application/hal+json, application/problem+json',
          enabled: true,
        },
      ]),
    });
    expect(bruToJsonV2(discovery)).toMatchObject({
      http: { method: 'get' },
      vars: {
        res: expect.arrayContaining([
          expect.objectContaining({
            value: 'res.body?._links?.["ev:confirm-payment"]',
          }),
        ]),
      },
      tests: expect.stringContaining('evidenceChecks.response('),
    });
    expect(bruToJsonV2(discovery).tests).toContain('"ev:confirm-payment"');
    const request = bruToJsonV2(consumer);
    expect(request).toMatchObject({ http: { method: 'post' } });
    const host = 'http://localhost:8080';
    const base = `${host}/payment-requests/first`;
    let url = host;
    const req = {
      getUrl: () => url,
      setUrl: (value: string) => {
        url = value;
      },
    };
    const variables = new Map<string, unknown>([['address_1_4', base]]);
    const run = () =>
      runBrunoRequest(files, request.script!.req!, {
        req,
        bru: {
          getVar: (name: string) => variables.get(name),
          getEnvVar: () => host,
        },
      });
    expect(run).toThrow('Missing ev:confirm-payment target');
    variables.set('address_1_4_1', {
      name,
      href: 'https://outside.test/confirmation',
    });
    expect(run).toThrow('Unconfigured HTTP origin in navigation');
    variables.set('address_1_4_1', [
      ...(name ? [{ name: 'previous', href: '/wrong' }] : [{}]),
      {
        name,
        href: '/payment-requests/{requestId}/confirmation',
        templated: true,
      },
    ]);
    expect(run).toThrow('Unbound URI variable requestId');
    variables.set('requestId', 'first');
    run();
    expect(url).toBe(`${base}/confirmation`);
  },
);

it.each(['none', 'bearer', 'apiKey', 'header'] as const)(
  'exports only local secret declarations for %s credentials',
  (scheme) => {
    const { delivery, acceptance } = workspaceConfigSchema.parse({
      delivery: { auth: { scheme } },
      acceptance: { targetHost: 'http://localhost:8080/' },
    });
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const original = projection.flows[0]!;
    const sign = original.steps[0]!;
    const flows = (['primary', 'foreign'] as const).map((actorSlot) => ({
      ...original,
      id: actorSlot,
      steps: [
        { ...sign, actorSlot, route: { ...sign.route, requiresAuth: true } },
      ],
    }));
    const files = renderBruno({
      ...projection,
      flows,
      execution: { auth: delivery.auth, acceptance },
    });
    const { variables: environment } = bruToEnvJsonV2(
      files['environments/test.bru']!,
    );
    expect(environment).toContainEqual({
      name: 'host',
      value: 'http://localhost:8080',
      enabled: true,
      secret: false,
    });
    const declarations = environment.filter(({ name }) =>
      name.startsWith('auth_'),
    );
    const names = declarations.map(({ name }) => name);
    expect(names.map((name) => name.split('_')[1])).toEqual(
      scheme === 'none' ? [] : ['foreign', 'primary'],
    );
    for (const name of names)
      expect(declarations).toContainEqual({
        name,
        value: '',
        enabled: true,
        secret: true,
      });
    const requests = Object.entries(files).filter(([path]) =>
      path.endsWith('-signed.bru'),
    );
    expect(requests).toHaveLength(2);
    for (const [index, [, text]] of requests.entries()) {
      const variables = text.match(/auth_\w+/g) ?? [];
      expect(variables).toEqual(scheme === 'none' ? [] : [names[1 - index]]);
    }
  },
);

it.each([
  ['created', 'Idempotency-Key', true],
  ['../created?view=full', 'X-Request-Key', false],
  ['/orders/tea%2Fcup', 'Request-Key', true],
  ['http://localhost:8080/orders/created', 'X-Write-Key', false],
  ['//localhost:8080/orders/created', 'X-Review-Key', true],
  ['?view=receipt', 'X-Query-Key', false],
  ['#receipt', 'X-Fragment-Key', true],
  ['#', 'X-Empty-Fragment-Key', false],
] as const)(
  'follows Bruno Location %s with the native %s header (required: %s)',
  (location, name, required) => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const [signed] = projection.flows[0]!.steps;
    signed!.route = {
      ...signed!.route,
      idempotencyHeader: { name, required, payloadMismatchStatus: 422 },
    };
    const files = renderBruno(projection);
    const producer = bruToJsonV2(files['00-smoke/flow-001/001-signed.bru']!);
    const discovery = bruToJsonV2(files['00-smoke/flow-001/002-discover.bru']!);
    const host = 'http://localhost:8080';
    const requestUrl = `${host}/orders/submit?view=full#previous`;
    let url = requestUrl;
    const req = {
      getUrl: () => url,
      setUrl: (target: string) => {
        url = target;
      },
    };
    expect(producer.headers).toContainEqual({
      name,
      value: '{{$randomUUID}}',
      enabled: true,
    });
    runInNewContext(producer.script?.req ?? '', { req });
    const res = { headers: { location }, body: { id: 'created' } };
    const variables = new Map(
      producer.vars!.res!.map(({ name, value }) => [
        name,
        runInNewContext(value, { req, res }),
      ]),
    );
    runBrunoRequest(files, discovery.script!.req!, {
      req,
      bru: {
        getVar: (key: string) => variables.get(key),
        getEnvVar: () => host,
      },
    });
    expect(new URL(url).href).toBe(new URL(location, requestUrl).href);
  },
);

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
      tier: 'rule_counterexample',
      storyKind: 'primary',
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
    ['20-rule-counterexamples', 'Rule counterexamples'],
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
    collectionBruToJson(files['20-rule-counterexamples/flow-001/folder.bru']!),
  ).toMatchObject({
    meta: { tags: ['tier-rule-counterexample', 'sync'] },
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
  assert(request.body?.json);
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
  const custom = Object.entries(step.assertions).slice(3);
  const verified: string[] = [];
  const registered: string[] = [];
  runBrunoTests(
    files,
    Object.values(files).find((file) => file.includes(`name: ${step.ref}\n`))!,
    {
      expect,
      test(name: string, run: () => void) {
        registered.push(name);
        if (custom.some(([path]) => path === name)) {
          run();
          verified.push(name);
        }
      },
      res: {
        body: {
          'foo:bar': [custom[0]![1]],
          values: { "say'hi": custom[1]![1] },
        },
      },
    },
  );
  expect(verified.sort()).toEqual(custom.map(([name]) => name).sort());
  expect(registered.slice(0, 4)).toEqual([
    'Real service target (no X-Evidence-Mock)',
    'Response media type',
    '202 requires a valid Location header',
    'Generated ID matches Location and self',
  ]);
});

it.each([
  ['../orders/./created?part=../x', '/orders/created?part=../x', true, true],
  ['/.%2E/orders/%2e/created', './created', true, true],
  ['http://LOCALHOST:8080/orders/created', '/orders/created', true, true],
  [
    'HTTPS://EXAMPLE.TEST:00443/orders/created',
    'https://example.test/orders/created',
    true,
    true,
  ],
  ["//LOCALHOST:08080/orders/created?x='a'", './created?x=%27a%27', true, true],
  [
    'http://localhost:70000/orders/created',
    'http://localhost:70000/orders/created',
    false,
    false,
  ],
  ['/orders/created', 'http://localhost:70000/orders/created', true, false],
  ['http://localhost:no/orders/created', './created', false, false],
  [
    'http://256.0.0.1/orders/created',
    'http://256.0.0.1/orders/created',
    false,
    false,
  ],
  ['http://user@localhost:8080/orders/created', './created', false, false],
  ['/orders/created#', './created', false, false],
  ['http://other.test:8080/orders/created', './created', true, false],
  ['../orders/created?view=one', './created?view=two', true, false],
  ['../orders/other', './other', true, false],
] as const)(
  'validates Location %s and compares it with self %s',
  (location, self, validLocation, matchingIdentity) => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    const step = projection.flows
      .flatMap(({ steps }) => steps)
      .find(
        ({ generatedId, singletonLocation }) =>
          generatedId && !singletonLocation,
      )!;
    const files = renderBruno(projection);
    const request = Object.values(files).find((file) =>
      file.includes(`name: ${step.ref}\n`),
    )!;
    const checks = new Map<string, () => void>();
    runBrunoTests(files, request, {
      expect,
      test(name: string, run: () => void) {
        checks.set(name, run);
      },
      req: { getUrl: () => 'http://localhost:8080/orders/submit' },
      res: {
        body: { id: 'created', _links: { self: { href: self } } },
        getHeader: () => location,
      },
    });
    for (const [name, passes] of [
      [`${step.status} requires a valid Location header`, validLocation],
      ['Generated ID matches Location and self', matchingIdentity],
    ] as const) {
      const check = checks.get(name);
      assert(check);
      if (passes) expect(check).not.toThrow();
      else expect(check).toThrow();
    }
  },
);

it.each([
  'column-subscription',
  'commodity-rfp',
  'home-renovation', // Historical multi-entry regression fixture.
  'insurance-claim',
  'saas-usage-billing',
  'venue-booking-cancellation',
  'sprint-delivery',
  'video-vip-membership',
  'freight-dispatch',
  'performance-agreement',
])(
  'renders all %s acceptance requests as native Bru syntax',
  async (example) => {
    const { document, issues } = await readModelDirectory(
      `${exampleRoot(example)}/.evidence/model`,
    );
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
