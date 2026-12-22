import { once } from 'node:events';
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readCompiledAcceptancePlan } from '@evidence/acceptance-compiler';
import { synthesizeReadStories } from '@evidence/api';
import {
  readModelRoot,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import type { HttpHandler } from 'msw';
import { setupServer } from 'msw/node';
import ts from 'typescript';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  renderMswHandlers,
  startDevelopmentMock,
} from './developmentReplay.js';
import { createReplay, type ReplayScenarios } from './developmentReplayCore.js';
import {
  projectDevelopmentScenarios,
  type DevelopmentScenarios,
} from './developmentScenarios.js';
import { projectDeliverables } from './renderDeliverables.js';

const direct = 'direct-order';
const quoted = 'order-from-quotation';
const forbidden =
  'direct-order__neg__sign__input-forbidden-field-total_amount_minor';
const duplicate = 'direct-order__neg__bill__state-duplicate-singleton';
let scenarios: DevelopmentScenarios;

interface GeneratedModule {
  handlersFor(options: {
    baseUrl: string;
    flowId: string;
    session: string;
    scenarios: ReplayScenarios;
  }): HttpHandler[];
  reset(handlers: HttpHandler[], session?: string): void;
}

const consumer = mkdtempSync(join(tmpdir(), 'evidence-msw-'));
let generated: GeneratedModule;

beforeAll(async () => {
  const root = resolve(
    import.meta.dirname,
    '../../evidence-model-core/tests/fixtures/regression/commodity-rfp',
  );
  const { document, issues } = await readModelRoot(
    join(root, '.evidence/model'),
  );
  expect(issues).toEqual([]);
  document.readStories = synthesizeReadStories(document);
  const { contract, compiledAcceptance } = await projectDeliverables(document, {
    openapi: true,
    tests: true,
    effectiveConfig: resolveWorkspaceConfig(readWorkspaceConfig(root)),
  });
  const { plan } = readCompiledAcceptancePlan(compiledAcceptance!);
  scenarios = projectDevelopmentScenarios(contract!, plan);
  // Compile an isolated downstream module with MSW as its only dependency.
  mkdirSync(join(consumer, 'node_modules'));
  symlinkSync(
    dirname(createRequire(import.meta.url).resolve('msw/package.json')),
    join(consumer, 'node_modules/msw'),
    'junction',
  );
  writeFileSync(join(consumer, 'package.json'), '{"type":"module"}');
  writeFileSync(join(consumer, 'handlers.ts'), renderMswHandlers());
  writeFileSync(join(consumer, 'scenarios.json'), JSON.stringify(scenarios));
  const file = join(consumer, 'client.ts');
  writeFileSync(
    file,
    `
    import scenarios from './scenarios.json' with { type: 'json' };
    import { handlersFor, reset } from './handlers.js';
    import { setupServer } from 'msw/node';
    const handlers = handlersFor({ scenarios, baseUrl: 'https://api.invalid', flowId: 'direct-order', session: 'test' });
    setupServer(...handlers);
    reset(handlers);
  `,
  );
  const program = ts.createProgram([file], {
    resolveJsonModule: true,
    outDir: join(consumer, 'dist'),
    rootDir: consumer,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noEmitOnError: true,
    skipLibCheck: true,
    types: [],
  });
  const result = program.emit();
  expect(
    result.diagnostics.map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, '\n'),
    ),
  ).toEqual([]);
  generated = await import(
    pathToFileURL(join(consumer, 'dist/handlers.js')).href
  );
}, 15000);

afterAll(() => rmSync(consumer, { recursive: true, force: true }));

interface Call {
  path: string;
  method?: string;
  headers?: Record<string, string>;
  text?: string;
  session?: string;
}

async function send(
  base: string,
  { path, method, headers, text, session }: Call,
) {
  const result = await fetch(base + path, {
    method,
    headers: { 'X-Evidence-Session': session ?? 'one', ...headers },
    body: text,
  });
  expect(result.headers.get('X-Evidence-Mock')).toBe('1');
  return {
    status: result.status,
    location: result.headers.get('Location'),
    type: result.headers.get('Content-Type'),
    body: result.status === 204 ? undefined : await result.json(),
  };
}

function requestFor(
  step: DevelopmentScenarios['data']['flows'][number]['steps'][number],
): Call {
  return {
    method: step.request.method,
    path: step.request.path,
    headers: {
      'X-Evidence-Role': step.roleRef,
      'X-Evidence-Actor': step.actorSlot,
      ...step.request.headers,
    },
    text: JSON.stringify(step.request.body),
  };
}

it.each([direct, quoted, forbidden, duplicate])(
  'replays %s identically over loopback and generated MSW',
  async (flowId) => {
    const steps = scenarios.data.flows.find(
      (flow) => flow.flowId === flowId,
    )!.steps;
    const http = await startDevelopmentMock({ scenarios, flowId, port: 0 });
    const address = http.address();
    if (!address || typeof address === 'string') throw Error('Missing port');
    const local = `http://127.0.0.1:${address.port}`;
    const baseUrl = 'https://api.example.invalid/v1';
    const handlers = generated.handlersFor({
      scenarios,
      baseUrl,
      flowId,
      session: 'one',
    });
    const msw = setupServer(...handlers);
    msw.listen({
      onUnhandledRequest(request, print) {
        if (new URL(request.url).origin !== local) print.error();
      },
    });
    const both = async (call: Call) => {
      const [actual, intercepted] = await Promise.all([
        send(local, call),
        send(baseUrl, call),
      ]);
      expect(intercepted).toEqual(actual);
      return actual;
    };
    const invalid = async (call: Call) => {
      expect(await both(call)).toMatchObject({
        status: 400,
        body: { diagnostic: expect.any(String), flowId },
      });
    };
    try {
      const first = requestFor(steps[0]!);
      const buyer = { 'X-Evidence-Role': steps[0]!.roleRef };
      const read = {
        path: '/commodity-orders/direct-order-sign',
        headers: buyer,
      };
      if (flowId === direct) {
        await invalid(read);
        await invalid({ ...first, path: '/unknown' });
        await invalid({ ...first, path: `${first.path}?extra=1` });
        await invalid({ ...first, method: 'PUT' });
        await invalid({ ...first, text: '{' });
        await invalid({
          ...first,
          text: JSON.stringify({ ...JSON.parse(first.text!), quantity: 4 }),
        });
        await invalid({
          ...first,
          headers: { ...buyer, 'Content-Type': 'application/json' },
        });
        for (const [header, value] of Object.entries({
          'X-Evidence-Role': 'seller',
          'X-Evidence-Actor': 'foreign',
          'X-Evidence-AsOf': '2026-01-01T00:00:00Z',
          'Content-Type': 'text/plain',
          'If-None-Match': '*',
          'X-Evidence-Session': 'ambiguous,session',
          'Idempotency-Key': 'multiple,values',
          Authorization: 'synthetic',
          Cookie: 'synthetic',
          'X-Callback-Url': 'https://example.invalid',
        })) {
          await invalid({
            ...first,
            headers: { ...first.headers, [header]: value },
          });
        }
        const signing = {
          ...first,
          text: JSON.stringify({
            quantity: 3,
            unit_price_minor: 1500,
            sku: 'cotton-01',
          }),
          headers: {
            ...buyer,
            'Content-Type': 'application/json; charset=utf-8',
            'Idempotency-Key': 'client-sign',
          },
        };
        const created = await both(signing);
        expect(created).toMatchObject({
          status: 201,
          location: read.path,
          type: 'application/hal+json',
          body: {
            total_amount_minor: 4500,
            _links: { self: { href: read.path } },
          },
        });
        await invalid({ ...read, session: 'two' });
        const [one, two] = await Promise.all([
          both({ ...read, path: created.location! }),
          both({ ...signing, session: 'two' }),
        ]);
        expect(one).toMatchObject({ status: 200, body: created.body });
        expect(two).toEqual(created);
        await invalid(signing);
        expect(
          (await both({ path: '/__evidence/reset', method: 'POST' })).status,
        ).toBe(204);
        await invalid(read);
        expect((await both({ ...read, session: 'two' })).body).toEqual(
          created.body,
        );
        expect(await both(signing)).toEqual(created);
        generated.reset(handlers);
        const noSession = await fetch(baseUrl + first.path, {
          method: 'POST',
          headers: signing.headers,
          body: signing.text,
        });
        expect(noSession.status).toBe(201);
        expect(
          (await fetch(local + read.path, { headers: buyer })).status,
        ).toBe(400);
        return;
      }
      if (flowId === duplicate || flowId === quoted)
        await invalid(requestFor(steps.at(-1)!));
      if (flowId === forbidden)
        await invalid({
          ...first,
          text: JSON.stringify({
            quantity: 3,
            unit_price_minor: 1500,
            sku: 'cotton-01',
          }),
        });
      for (const step of steps) {
        const actual = await both(requestFor(step));
        expect(actual.status).toBe(step.response.status);
        expect(actual.body).toEqual(step.response.body);
        if (step.occurrenceId === 'order-from-quotation#sign')
          expect(actual.body).toMatchObject({ total_amount_minor: 15000 });
      }
      if (flowId === forbidden) await invalid(read);
      if (flowId === duplicate) {
        const original = steps.at(-2)!;
        expect(
          (
            await both({
              path: original.response.headers.Location!,
              headers: { 'X-Evidence-Role': original.roleRef },
            })
          ).body,
        ).toEqual(original.response.body);
      }
    } finally {
      msw.close();
      http.close();
      http.closeAllConnections();
      await once(http, 'close');
    }
  },
);

it('binds idempotency keys only after a complete match and invalidates deleted resources', () => {
  const sign = scenarios.data.flows.find((flow) => flow.flowId === direct)!
    .steps[0]!;
  const read = sign.readbacks![0]!;
  const request = { ...read.request, method: 'DELETE' };
  const remove = {
    ...read,
    request,
    occurrenceId: 'remove',
    asOf: sign.asOf,
    response: { status: 204, headers: {} },
  };
  const again = { ...sign, initial: sign };
  const flow = { flowId: 'delete', steps: [again, remove] };
  const { respond } = createReplay(
    {
      kind: scenarios.kind,
      data: { flows: [flow], unsupported: [] },
    },
    flow.flowId,
    'test',
  );
  const buyer = { 'X-Evidence-Role': sign.roleRef };
  const key = new Headers({ ...buyer, ...sign.request.headers });
  const post = (body = sign.request.body) =>
    respond('POST', sign.request.path, key, JSON.stringify(body));
  const detail = (method: string) =>
    respond(method, request.path, new Headers(buyer), '').status;
  expect(post({}).status).toBe(400);
  key.set('Idempotency-Key', 'one');
  expect(post().status).toBe(201);
  expect(detail('GET')).toBe(400);
  key.set('Idempotency-Key', 'two');
  expect(post().status).toBe(400);
  key.set('Idempotency-Key', 'one');
  expect(post().status).toBe(201);
  expect(detail('GET')).toBe(200);
  expect(detail('DELETE')).toBe(204);
  expect(detail('GET')).toBe(400);
});

it('requires the initial GET and exact validator before a bodyless 304', () => {
  const initial = {
    roleRef: 'buyer',
    actorSlot: 'primary',
    request: { method: 'GET', path: '/orders', headers: {} },
    response: { status: 200, headers: { ETag: '"v1"' }, body: { count: 1 } },
  };
  const step = {
    ...initial,
    occurrenceId: 'read',
    asOf: '2026-01-01T00:00:00Z',
    initial,
    request: { ...initial.request, headers: { 'If-None-Match': '"v1"' } },
    response: { status: 304, headers: initial.response.headers },
  };
  const { respond } = createReplay(
    {
      kind: scenarios.kind,
      data: { flows: [{ flowId: 'read', steps: [step] }], unsupported: [] },
    },
    'read',
    'test',
  );
  const headers = new Headers({ 'X-Evidence-Role': 'buyer' });
  const get = () => respond('GET', '/orders', headers, '');
  headers.set('If-None-Match', '"v1"');
  expect(get().status).toBe(400);
  headers.delete('If-None-Match');
  expect(get().status).toBe(200);
  headers.set('If-None-Match', '"v2"');
  expect(get().status).toBe(400);
  headers.set('If-None-Match', '"v1"');
  expect(get()).toMatchObject({ status: 304, body: undefined });
});

it('matches all query values, the required actor and intentional credential omission', () => {
  const step = {
    roleRef: 'buyer',
    actorSlot: 'foreign',
    asOf: '2026-01-01T00:00:00Z',
    occurrenceId: 'lookup',
    omitAuth: true,
    request: { method: 'GET', path: '/items?q=a+b&tag=u&tag=v', headers: {} },
    response: { status: 401, headers: {} },
  };
  const flow = { flowId: 'lookup', steps: [step] };
  const { respond } = createReplay(
    {
      kind: scenarios.kind,
      data: { flows: [flow], unsupported: [] },
    },
    flow.flowId,
    'test',
  );
  const headers = new Headers();
  const get = (path: string) => respond('GET', path, headers, '').status;
  expect(get(step.request.path)).toBe(400);
  headers.set('X-Evidence-Actor', 'foreign');
  headers.set('X-Evidence-Role', step.roleRef);
  expect(get(step.request.path)).toBe(400);
  headers.delete('X-Evidence-Role');
  expect(get('/items?q=a+b&tag=v')).toBe(400);
  expect(get('/items?tag=u&q=a%20b&tag=v')).toBe(401);
});

it('refuses missing, ambiguous and unsupported flows before listening', async () => {
  const published = scenarios.data.flows[0]!;
  const unsupported = scenarios.data.unsupported[0]!;
  for (const [flowId, error] of [
    ['unknown', /Unknown/],
    [unsupported.flowId, /Unsupported/],
    [published.flowId, /Ambiguous/],
  ] as const) {
    const input = {
      flowId,
      scenarios: {
        ...scenarios,
        data: { ...scenarios.data, flows: [published, published] },
      },
    };
    await expect(startDevelopmentMock({ ...input, port: 0 })).rejects.toThrow(
      error,
    );
    expect(() =>
      generated.handlersFor({
        ...input,
        session: 's',
        baseUrl: 'https://api.invalid',
      }),
    ).toThrow(error);
  }
});

it('limits MSW to the configured origin and path prefix, and refuses port conflicts', async () => {
  const flowId = direct;
  const step = scenarios.data.flows.find((flow) => flow.flowId === direct)!
    .steps[0]!;
  const signing = requestFor(step);
  const read = {
    path: step.response.headers.Location!,
    headers: { 'X-Evidence-Role': step.roleRef },
  };
  const reset = { path: '/__evidence/reset', method: 'POST' };
  const http = await startDevelopmentMock({ scenarios, flowId, port: 0 });
  const address = http.address();
  if (!address || typeof address === 'string') throw Error('Missing port');
  const base = `http://127.0.0.1:${address.port}`;
  const msw = setupServer(
    ...generated.handlersFor({
      flowId,
      scenarios,
      session: 'one',
      baseUrl: `${base}/api/`,
    }),
  );
  msw.listen({ onUnhandledRequest: 'bypass' });
  try {
    expect(address.address).toBe('127.0.0.1');
    const origin = 'http://localhost:5173';
    const preflight = await fetch(base + signing.path, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'x-evidence-role, x-evidence-session',
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    expect(preflight.headers.get('X-Evidence-Mock')).toBe('1');
    await expect(
      startDevelopmentMock({ scenarios, flowId, port: address.port }),
    ).rejects.toMatchObject({ code: 'EADDRINUSE' });
    expect((await send(`${base}/api`, signing)).status).toBe(201);
    expect((await send(base, signing)).status).toBe(201);
    expect((await send(`${base}/api`, reset)).status).toBe(204);
    expect((await send(base, read)).status).toBe(200);
    expect((await send(`${base}/api`, read)).status).toBe(400);
  } finally {
    msw.close();
    http.close();
    http.closeAllConnections();
    await once(http, 'close');
  }
});
