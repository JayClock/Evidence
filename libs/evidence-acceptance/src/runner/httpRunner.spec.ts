import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { writeOutput } from '@evidence-poc/evidence-api';
import type {
  SuiteProjection,
  SuiteStep,
} from '../delivery/scenarioProjector.js';
import { renderAcceptanceSuite } from '../renderer/acceptanceSuite.js';
import { runAcceptanceSuite, validateAsOf } from './acceptanceRunner.js';

const hal = { self: { href: '/receipts' } };

function request(overrides: Partial<SuiteStep> = {}): SuiteStep {
  const route = overrides.route ?? { method: 'POST', path: '/receipts' };
  return {
    ref: 'receipt',
    contextRef: 'context.payment',
    serviceId: 'service.payment',
    navigation: { kind: 'entry', path: route.path },
    dependencies: [],
    requiredLinkRels: ['self'],
    route,
    asOf: '2026-01-01T00:00:00Z',
    actingRoleRef: 'role.buyer',
    status: 200,
    inputs: {},
    assertions: {},
    parameters: {},
    captures: {},
    ...overrides,
  };
}

async function fixture(
  steps: SuiteStep[] | SuiteProjection,
  handler: RequestListener,
  test: (
    params: { suitePath: string; targetUrl: string },
    projection: SuiteProjection,
  ) => Promise<void>,
) {
  const root = await mkdtemp(path.join(tmpdir(), 'acceptance-http-test-'));
  const suitePath = path.join(root, 'suite');
  const projection: SuiteProjection = Array.isArray(steps)
    ? {
        modelId: 'smoke',
        flows: [{ id: 'flow', steps }],
      }
    : steps;
  const server = createServer(handler);
  try {
    writeOutput(suitePath, renderAcceptanceSuite(projection, { bruno: false }));
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    await test(
      {
        suitePath,
        targetUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      },
      projection,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }
}

it('keeps default and strict schema validation blocking, with opt-in advisory drift', async () => {
  let payload = JSON.stringify({ amount: 500, secret: true, _links: hal });
  await fixture(
    [
      request({
        assertions: { '$.amount': 500 },
        responseSchema: {
          type: 'object',
          required: ['amount'],
          additionalProperties: false,
          properties: {
            amount: { type: 'number' },
            _links: { type: 'object' },
          },
        },
      }),
    ],
    (_req, res) =>
      res.setHeader('Content-Type', 'application/hal+json').end(payload),
    async (options) => {
      expect((await runAcceptanceSuite(options)).passed).toBe(false);
      const advisory = await runAcceptanceSuite({
        ...options,
        strictDrift: false,
      });
      expect(advisory.passed).toBe(true);
      expect(advisory.steps[0]?.driftIssues).toContainEqual(
        expect.objectContaining({ path: '/secret', type: 'extraneous_field' }),
      );
      expect(
        (await runAcceptanceSuite({ ...options, strictDrift: true })).passed,
      ).toBe(false);
      payload = JSON.stringify({ amount: 501, secret: true, _links: hal });
      expect(
        (await runAcceptanceSuite({ ...options, strictDrift: false })).passed,
      ).toBe(false);
      payload = 'not-json';
      expect(
        (await runAcceptanceSuite({ ...options, strictDrift: true })).steps[0]
          ?.driftIssues?.[0]?.keyword,
      ).toBe('parse');
      payload = JSON.stringify({ amount: 500, _links: hal });
      expect(
        (await runAcceptanceSuite({ ...options, strictDrift: true })).passed,
      ).toBe(true);
    },
  );
}, 15_000);

it('follows relative Location and expands a HAL link from captures with exact literals and clocks', async () => {
  let location: string | undefined = 'receipts/receipt-01';
  let ids = ['quarter', 'year'];
  let wide: string | number = '18446744073709551615';
  const seen: Pick<SuiteStep, 'asOf'>[] = [];
  const paths: string[] = [];
  const steps = [
    request({
      status: 201,
      requiredLinkRels: ['self', 'next:approve'],
      assertions: { '$.amount': wide, '$.ids': ids },
      captures: { captured: '$.id' },
    }),
    request({
      ref: 'details',
      route: { method: 'GET', path: '/receipts/{id}' },
      asOf: '2026-01-02T00:00:00Z',
      navigation: { kind: 'follow-location', fromStepRef: 'receipt' },
    }),
    request({
      ref: 'approval',
      route: { method: 'GET', path: '/wrong/{id}' },
      navigation: {
        kind: 'follow-hal',
        fromStepRef: 'receipt',
        rel: 'next:approve',
      },
      parameters: { id: 'captured' },
    }),
  ];
  await fixture(
    steps,
    (req, res) => {
      seen.push({ asOf: String(req.headers['x-evidence-asof']) });
      paths.push(req.url!);
      res.setHeader('Content-Type', 'application/hal+json');
      if (req.method === 'POST') {
        if (location) res.setHeader('Location', location);
        res
          .writeHead(201)
          .end(
            JSON.stringify({
              amount: wide,
              ids,
              id: 'receipt-01',
              _links: {
                ...hal,
                'next:approve': { href: '/approvals/{id}', templated: true },
              },
            }),
          );
      } else res.end(JSON.stringify({ _links: hal }));
    },
    async (options) => {
      const report = await runAcceptanceSuite(options);
      expect(report.passed, JSON.stringify(report)).toBe(true);
      expect(paths).toEqual([
        '/receipts',
        '/receipts/receipt-01',
        '/approvals/receipt-01',
      ]);
      expect(seen).toEqual(steps.map(({ asOf }) => ({ asOf })));
      const asOf = '2026-03-31T10:00:00Z';
      expect((await runAcceptanceSuite({ ...options, asOf })).passed).toBe(
        true,
      );
      expect(seen.slice(-3)).toEqual([{ asOf }, { asOf }, { asOf }]);
      wide = Number(wide);
      location = undefined;
      ids = ['year'];
      const broken = await runAcceptanceSuite(options);
      expect(broken.passed).toBe(false);
      expect(
        broken.steps[0]!.assertions.filter(({ passed }) => !passed),
      ).toHaveLength(3);
      expect(broken.steps[1]).toMatchObject({ skipped: true, passed: false });
    },
  );
}, 15_000);

it('runs baseline flows, skips an unchanged DoD, ignores Bruno files and rejects a legacy manifest', async () => {
  await fixture(
    [request({ assertions: { '$.amount': 500 } })],
    (_req, res) =>
      res
        .setHeader('Content-Type', 'application/hal+json')
        .end(JSON.stringify({ amount: 501, _links: hal })),
    async (options, projection) => {
      const preflight = vi.fn(async () => undefined);
      expect(
        await runAcceptanceSuite({
          ...options,
          gate: 'dod',
          baseline: projection,
          preflight,
        }),
      ).toMatchObject({
        passed: true,
        selectedFlowCount: 0,
        steps: [],
        emptyReason: expect.any(String),
      });
      expect(preflight).not.toHaveBeenCalled();
      const baseline = structuredClone(projection);
      baseline.flows[0]!.steps[0]!.assertions['$.amount'] = 501;
      expect(
        (await runAcceptanceSuite({ ...options, gate: 'regression', baseline }))
          .passed,
      ).toBe(true);
      const dod = await runAcceptanceSuite({
        ...options,
        gate: 'dod',
        baseline,
      });
      expect(dod.steps[0]?.assertions).toContainEqual({
        path: 'jsonpath.$.amount',
        expected: 500,
        actual: 501,
        passed: false,
      });
      await expect(
        runAcceptanceSuite({ ...options, filter: 'missing' }),
      ).rejects.toThrow('No acceptance flows');
      await expect(
        runAcceptanceSuite({ ...options, timeoutMs: -1 }),
      ).rejects.toThrow('timeoutMs');
      await writeFile(
        path.join(options.suitePath, 'collection.bru'),
        'modified',
      );
      expect(
        (await runAcceptanceSuite({ ...options, gate: 'regression', baseline }))
          .passed,
      ).toBe(true);
      await writeFile(
        path.join(options.suitePath, 'evidence-acceptance.json'),
        JSON.stringify({ version: 1, projection }),
      );
      await expect(
        runAcceptanceSuite({ ...options, preflight }),
      ).rejects.toThrow('Invalid generated acceptance suite');
      expect(preflight).not.toHaveBeenCalled();
    },
  );
});

it('reports timeouts as execution errors and does not follow redirects', async () => {
  const hits: string[] = [];
  await fixture(
    [
      request({ route: { method: 'GET', path: '/redirect' }, status: 302 }),
      request({ ref: 'slow', route: { method: 'GET', path: '/slow' } }),
    ],
    (req, res) => {
      hits.push(req.url!);
      if (req.url === '/redirect')
        res.writeHead(302, { Location: '/wrong' }).end();
    },
    async (options) => {
      const report = await runAcceptanceSuite({ ...options, timeoutMs: 300 });
      expect(report.steps[0]).toMatchObject({ passed: true, status: 302 });
      expect(report.steps[1]).toMatchObject({ passed: false, errored: true });
      expect(hits).toEqual(['/redirect', '/slow']);
    },
  );
});

describe('clock validation', () => {
  it.each(['2026-03-31T10:00:00Z', '2026-03-31T10:00:00.123Z'])(
    'accepts %s',
    (value) => expect(validateAsOf(value)).toBe(value),
  );
  it.each([
    '2026-02-30T10:00:00Z',
    'tomorrow',
    '2026-03-31',
    '2026-03-31T10:00:00+08:00',
  ])('rejects %s', (value) => expect(() => validateAsOf(value)).toThrow());
});

it('bounds parallel flows, preserves causal order and isolates every run with wire IDs', async () => {
  const active = new Set<string>();
  const created: string[] = [];
  let peak = 0;
  const projection: SuiteProjection = {
    modelId: 'smoke',
    flows: Array.from({ length: 6 }, (_, index) => ({
      id: `flow-${index}`,
      steps: [
        request({
          status: 201,
          inputs: { id: 'shared' },
          assertions: { '$.id': 'shared' },
          captures: { receipt: '$.id' },
        }),
        request({
          ref: 'read',
          route: { method: 'GET', path: '/receipts/{id}' },
          navigation: { kind: 'follow-location', fromStepRef: 'receipt' },
          assertions: { '$.id': 'shared' },
        }),
      ],
    })),
  };
  await fixture(
    projection,
    async (req, res) => {
      res.setHeader('Content-Type', 'application/hal+json');
      if (req.method === 'POST') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const { id } = JSON.parse(Buffer.concat(chunks).toString());
        if (
          req.headers['x-evidence-isolation'] !== undefined ||
          created.includes(id)
        ) {
          res.writeHead(409).end();
          return;
        }
        created.push(id);
        active.add(id);
        peak = Math.max(peak, active.size);
        await new Promise((resolve) => setTimeout(resolve, 40));
        const href = `/receipts/${id}`;
        res
          .writeHead(201, { location: href })
          .end(JSON.stringify({ id, _links: { self: { href } } }));
      } else {
        const id = req.url!.split('/').at(-1)!;
        if (!active.delete(id)) {
          res.writeHead(404).end();
          return;
        }
        res.end(JSON.stringify({ id, _links: hal }));
      }
    },
    async (options) => {
      const first = await runAcceptanceSuite(options);
      expect(first.passed, JSON.stringify(first)).toBe(true);
      expect(peak).toBe(4);
      expect(
        first.steps
          .filter(({ name }) => name === 'receipt')
          .map(({ flow }) => flow),
      ).toEqual(projection.flows.map(({ id }) => id));
      peak = 0;
      const second = await runAcceptanceSuite({ ...options, concurrency: 2 });
      expect(second.passed, JSON.stringify(second)).toBe(true);
      expect(peak).toBe(2);
      expect(new Set(created).size).toBe(12);
      expect(
        created.every((id) => id !== 'shared' && id.endsWith('-shared')),
      ).toBe(true);
    },
  );
});

it('polls before and after confirmation, retries the pending result and reads the advertised resource', async () => {
  const steps = [
    request({
      status: 202,
      asyncPoll: {
        maxAttempts: 3,
        intervalMs: 1,
        requiredLinkRels: ['self'],
        expectedResultRel: 'result:approval',
        afterStepRef: 'approve',
      },
    }),
    request({
      ref: 'approve',
      status: 201,
      route: { method: 'POST', path: '/approve' },
      dependencies: ['receipt'],
      assertions: { '$.answer': 'confirmed' },
    }),
  ];
  const hits: string[] = [];
  let confirmed = false,
    pending = true,
    omitResult = false;
  await fixture(
    steps,
    (req, res) => {
      const url = req.url!;
      hits.push(`${req.method} ${url}`);
      res.setHeader('Content-Type', 'application/hal+json');
      if (url === '/receipts')
        res
          .writeHead(202, { location: '/queue/job' })
          .end(JSON.stringify({ _links: hal }));
      else if (url === '/approve') {
        confirmed = true;
        res
          .writeHead(201, { location: '/approvals/a' })
          .end(JSON.stringify({ answer: 'confirmed', _links: hal }));
      } else if (url === '/queue/job') {
        const visible = confirmed && !pending && !omitResult;
        if (confirmed) pending = false;
        res.end(
          JSON.stringify({
            _links: {
              ...hal,
              ...(visible && { 'result:approval': { href: '../approvals/a' } }),
            },
          }),
        );
      } else if (url === '/approvals/a')
        res.end(JSON.stringify({ answer: 'confirmed', _links: hal }));
      else res.writeHead(404).end();
    },
    async (options) => {
      const green = await runAcceptanceSuite(options);
      expect(green.passed, JSON.stringify(green)).toBe(true);
      expect(hits).toEqual([
        'POST /receipts',
        'GET /queue/job',
        'POST /approve',
        'GET /queue/job',
        'GET /queue/job',
        'GET /approvals/a',
      ]);
      confirmed = false;
      omitResult = true;
      const red = await runAcceptanceSuite(options);
      expect(red.steps[1]!.assertions).toContainEqual({
        path: 'poll._links.result:approval.href',
        actual: false,
        expected: true,
        passed: false,
      });
    },
  );
});
