import { synthesizeReadStories } from '@evidence/api';
import { modelDailyDeadlines } from '../../tests/support/dailyDeadlines.js';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { HAL_MEDIA_TYPE } from '@evidence/api';
import { problemBody, PROBLEM_MEDIA_TYPE } from '@evidence/api/delivery';
import {
  DEFAULT_WORKSPACE_CONFIG,
  fixedProblem,
  ownershipRejectionContract,
} from '@evidence/delivery-contracts';
import {
  addExternalPayment,
  createAcceptanceModel,
  EXAMPLE_AS_OF,
} from '@evidence/api/testing';
import {
  writeDirectoryAtomically,
  initializeWorkspace,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import {
  acceptanceTiers,
  type SuiteFlow,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import { readAcceptanceSuite } from '../suite/io.js';
import { renderRunnerFixture } from '../../tests/support/renderRunnerFixture.js';
import {
  runAcceptanceSuite,
  prepareAcceptanceSuite,
  validateAsOf,
} from './index.js';
import { createFlowExecutor } from './playwright/flowSteps.js';
import { startContractStubs } from './stubs/stubServer.js';
import { runScopedStubFixture } from '../../tests/support/scopedStubFixture.js';

vi.setConfig({ testTimeout: 60_000 });

const execution = {
  auth: {
    ...DEFAULT_WORKSPACE_CONFIG.delivery.auth,
    scheme: 'header' as const,
  },
  acceptance: DEFAULT_WORKSPACE_CONFIG.acceptance,
};
const stages = acceptanceTiers.map((tier) => ({
  tier,
  bailOnFailure: tier === 'smoke',
}));
const hal = { self: { href: '/receipts' } };

function request(overrides: Partial<SuiteStep> = {}): SuiteStep {
  const route = overrides.route ?? { method: 'POST', path: '/receipts' };
  return {
    ref: 'receipt',
    contextRef: '417445ab-176c-529b-ac0c-1ec41ff4104d',

    navigation: { kind: 'entry', path: route.path },
    dependencies: [],
    requiredLinkRels: ['self'],
    route,
    asOf: '2026-01-01T00:00:00Z',
    actingRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    status: 200,
    inputs: {},
    assertions: {},
    parameters: {},
    captures: {},
    ...overrides,
  };
}

it.each([false, true])(
  'resolves capture collisions by observation order with reversed calls: %s',
  async (reverse) => {
    const producer = (ref: string, path = '$.value') =>
      request({
        ref,
        route: { method: 'GET', path: `/receipts/${ref}` },
        captures: { shared: path },
      });
    const a = producer('a');
    const b = producer('b');
    const unset = producer('unset', '$.missing');
    const next = request({
      ref: 'next',
      route: { method: 'GET', path: '/receipts/{value}' },
      dependencies: ['a', 'seed'],
      parameters: { value: 'shared' },
    });
    const flow: SuiteFlow = {
      id: 'captures',
      origin: 'authored',
      tier: 'happy',
      storyKind: 'primary',
      steps: [a, b, unset, next],
      domainSeeds: ['seed', 'a'].map((ref) => {
        const captures: Record<string, string> = {};
        if (ref === 'seed') {
          captures.shared = '$.value';
          captures.fallback = '$.value';
        }
        return {
          ref,
          entityRef: 'receipt',
          path: `/receipts/${ref}`,
          dependsOn: [],
          values: { value: ref },
          captures,
        };
      }),
    };
    const stubs = await startContractStubs(undefined, flow);
    const targetUrl = 'http://localhost:1234';
    const executor = createFlowExecutor(
      flow,
      {
        targetUrl,
        execution,
        stubMap: new Map(),
        timeoutMs: 1000,
        strictDrift: true,
      },
      async (url) => ({
        status: 200,
        headers: new Headers({ 'content-type': HAL_MEDIA_TYPE }),
        text: JSON.stringify({
          _links: hal,
          value: url.pathname.split('/').at(-1),
        }),
      }),
      stubs,
      new Map(),
    );
    const value = () =>
      executor
        .variables({ shared: 'fallback', selected: 'shared' })
        .get('selected');
    try {
      const [first, last] = reverse ? [b, a] : [a, b];
      expect(executor.address(next)).toBeUndefined();
      expect(value()).toBe('seed');
      for (const step of [first, last, first]) {
        const receipt = await executor.run(step, flow.steps.indexOf(step));
        expect(receipt.passed).toBe(true);
      }
      expect(value()).toBe(last.ref);
      expect(executor.address(next)).toBe(`${targetUrl}/receipts/${last.ref}`);
      expect((await executor.run(unset, 2)).passed).toBe(true);
      expect(value()).toBeUndefined();
      expect(executor.address(next)).toBeUndefined();
      executor.invalidate([unset.ref, last.ref]);
      expect(value()).toBe(first.ref);
      expect(executor.address(next)).toBe(
        reverse ? undefined : `${targetUrl}/receipts/a`,
      );
      executor.invalidate([first.ref]);
      expect(value()).toBe('seed');
      expect(executor.address(next)).toBeUndefined();
    } finally {
      await stubs.close();
    }
  },
);

async function fixture(
  steps: SuiteStep[] | SuiteProjection,
  handler: RequestListener,
  test: (
    params: {
      current: { suite: SuiteProjection };
      suitePath: string;
      targetUrl: string;
    },
    projection: SuiteProjection,
  ) => Promise<void>,
) {
  const root = await mkdtemp(path.join(tmpdir(), 'acceptance-http-test-'));
  const suitePath = path.join(root, 'suite');
  const projection: SuiteProjection = Array.isArray(steps)
    ? {
        modelId: 'smoke',
        execution,
        stages,
        ...(steps.some(
          ({ responseSchemaRef }) => responseSchemaRef === 'amount',
        ) && {
          responseSchemas: {
            amount: {
              type: 'object',
              required: ['amount'],
              additionalProperties: false,
              properties: {
                amount: { type: 'number' },
                _links: { type: 'object' },
              },
            },
          },
        }),
        flows: [
          {
            id: 'flow',
            origin: 'authored',
            tier: 'happy',
            storyKind: 'primary',
            domainSeeds: [],
            steps,
          },
        ],
      }
    : steps;
  const server = createServer(handler);
  try {
    await mkdir(suitePath);
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    await test(
      {
        suitePath,
        current: { suite: projection },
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

it('discards the run if only a replay response is marked as a development mock', async () => {
  let calls = 0;
  await fixture(
    [
      request({
        status: 201,
        idempotencyMode: 'replay',
        route: {
          method: 'POST',
          path: '/receipts',
          idempotencyHeader: {
            name: 'Idempotency-Key',
            required: true,
            payloadMismatchStatus: 409,
          },
        },
      }),
      request({ ref: 'next' }),
    ],
    (_req, res) => {
      if (++calls === 2) res.setHeader('X-EVIDENCE-MOCK', '1');
      res.writeHead(201, {
        'content-type': HAL_MEDIA_TYPE,
        location: '/receipts/1',
      });
      res.end(JSON.stringify({ _links: hal }));
    },
    async (options) => {
      await expect(
        runAcceptanceSuite({ ...options, strictDrift: false, bail: false }),
      ).rejects.toThrow(/Invalid target.*X-Evidence-Mock/);
      expect(calls).toBe(2);
    },
  );
});

it('rejects duplicate stages and invalid suite references before preflight or any POST', async () => {
  const requests = vi.fn<RequestListener>((req, res) => {
    res.writeHead(200, { 'content-type': 'application/hal+json' });
    res.end(JSON.stringify({ _links: { self: { href: req.url } } }));
  });
  const preflight = vi.fn().mockResolvedValue(undefined);
  await fixture(
    [
      request({
        ref: 'write',
        route: { method: 'POST', path: '/writes' },
        status: 200,
      }),
    ],
    requests,
    async (options, suite) => {
      const duplicateStage = {
        ...suite,
        stages: suite.stages.map((stage) =>
          stage.tier === 'smoke' ? { ...stage, tier: 'happy' as const } : stage,
        ),
      };
      const invalidReference = structuredClone(suite);
      invalidReference.flows[0]!.steps[0]!.dependencies = ['missing'];
      for (const [bad, error] of [
        [duplicateStage, 'Expected one stage policy per acceptance tier'],
        [invalidReference, 'Invalid step reference in write'],
      ] as const) {
        await expect(
          runAcceptanceSuite({
            ...options,
            preflight,
            current: { suite: bad },
          }),
        ).rejects.toThrow(error);
        await expect(
          prepareAcceptanceSuite({
            ...options,
            preflight,
            baseline: { suite: bad },
            gate: 'dod',
          }),
        ).rejects.toThrow(error);
      }
      await expect(
        runAcceptanceSuite({
          ...options,
          current: {
            suite: {
              ...suite,
              flows: suite.flows.map((flow) => ({
                ...flow,
                tier: 'smoke' as const,
                tags: [],
              })),
            },
          },
          gate: 'dod',
          tiers: ['smoke'],
          gatePrerequisites: true,
          preflight,
        }),
      ).rejects.toThrow('gates without baseline require explicit gate tags');
      expect(preflight).not.toHaveBeenCalled();
      expect(requests).not.toHaveBeenCalled();

      const prepared = await prepareAcceptanceSuite({
        ...options,
        current: { suite },
        preflight,
      });
      suite.flows[0]!.steps[0]!.dependencies = ['too late'];
      expect((await prepared.execute()).validation.data.conclusion).toBe(
        'passed',
      );
      expect(preflight).toHaveBeenCalledTimes(1);
      expect(requests).toHaveBeenCalledTimes(1);
      expect(requests.mock.calls[0]![0]).toMatchObject({
        method: 'POST',
        url: '/writes',
      });
    },
  );
});

it.each([403, 404] as const)(
  'gets %i for distinct Bearer subjects without sending cookies or test-clock headers',
  async (rejectionStatus) => {
    const role = 'buyer';
    const route = {
      method: 'GET',
      path: '/receipts',
      requiresAuth: true,
    } as const;
    const seen: Array<{ auth?: string; cookie?: string; clock?: string }> = [];
    const headers = { 'Content-Type': 'application/hal+json' };
    await fixture(
      {
        modelId: 'policy',
        execution: {
          auth: { ...execution.auth, scheme: 'bearer' },
          acceptance: {
            ...execution.acceptance,
            clockHeader: null,
            ownership: { mode: 'strict', rejectionStatus },
          },
        },
        stages,
        flows: [
          {
            id: 'flow',
            origin: 'authored',
            tier: 'happy',
            storyKind: 'primary',
            domainSeeds: [],
            steps: [
              request({ route, ref: 'read', actingRoleRef: role }),
              request({
                route,
                ref: 'anonymous',
                actingRoleRef: role,
                omitAuth: true,
                status: 401,
              }),
              request({
                route,
                ref: 'other',
                actingRoleRef: role,
                actorSlot: 'foreign',
                status: rejectionStatus,
              }),
            ],
          },
        ],
      },
      (req, res) => {
        const auth = req.headers.authorization;
        seen.push({
          auth,
          cookie: req.headers.cookie,
          clock: req.headers['x-evidence-asof'] as string | undefined,
        });
        if (auth === 'Bearer user-a')
          res
            .writeHead(200, {
              ...headers,
              'Set-Cookie': 'session=user-a; Path=/',
            })
            .end(JSON.stringify({ _links: hal }));
        else {
          const { status, code } =
            auth === 'Bearer user-b'
              ? ownershipRejectionContract(rejectionStatus)
              : fixedProblem('auth.unauthenticated');
          res
            .writeHead(status, { 'content-type': PROBLEM_MEDIA_TYPE })
            .end(JSON.stringify(problemBody(status, code, route.path)));
        }
      },
      async (options) => {
        const primary = { [role]: { token: 'user-a' } };
        await expect(
          runAcceptanceSuite({
            ...options,
            authProfiles: { primary, foreign: primary },
          }),
        ).rejects.toThrow('different subject');
        expect(seen).toEqual([]);
        await expect(
          runAcceptanceSuite({ ...options, authProfiles: { primary } }),
        ).rejects.toThrow(
          "Missing foreign auth profile for role 'buyer' (token).",
        );
        expect(seen).toEqual([]);
        const report = await runAcceptanceSuite({
          ...options,
          authProfiles: { primary, foreign: { [role]: { token: 'user-b' } } },
        });
        expect(
          report.steps.map(({ status, passed }) => [status, passed]),
        ).toEqual([
          [200, true],
          [401, true],
          [rejectionStatus, true],
        ]);
        expect(seen).toEqual([
          { auth: 'Bearer user-a' },
          {},
          { auth: 'Bearer user-b' },
        ]);
        expect(JSON.stringify(report)).not.toContain('user-a');
      },
    );
  },
);

it('enforces stage barriers and prunes the full selected lineage after a failure', async () => {
  function flow(
    id: string,
    tier: SuiteFlow['tier'],
    parentFlowId?: string,
  ): SuiteFlow {
    return {
      id,
      tier,
      parentFlowId,
      origin:
        tier === 'derived_negative'
          ? 'derived'
          : tier === 'rule_counterexample'
            ? 'rule_counterexample'
            : 'authored',
      ...(parentFlowId &&
        tier === 'rule_counterexample' && {
          counterexample: {
            ruleRef: 'rule.rejection',
            counterexampleId: 'rejection',
            title: 'Rejection',
            sourceFlowId: parentFlowId,
            sourceStepRef: 'receipt',
          },
        }),
      ...(parentFlowId &&
        tier === 'derived_negative' && {
          derivation: {
            rule: 'resource.missing',
            distinguishingKey: id,
            sourceFlowId: parentFlowId,
            sourceStepRef: 'receipt',
          },
        }),
      storyKind: parentFlowId ? 'breach_branch' : 'primary',
      domainSeeds: [],
      steps: [request({ route: { method: 'GET', path: `/${id}` } })],
    };
  }
  const flows = [
    flow('smoke', 'smoke'),
    flow('baseline', 'smoke'),
    flow('root', 'happy'),
    flow('branch', 'happy', 'root'),
    flow('rejection', 'rule_counterexample', 'branch'),
    flow('defense-root', 'derived_negative', 'branch'),
    flow('independent', 'derived_negative', 'baseline'),
  ];
  const hits: string[] = [];
  let smokeFails = true;
  await fixture(
    {
      modelId: 'stages',
      execution,
      stages: stages.map((stage) =>
        stage.tier === 'smoke' ? { ...stage, maxConcurrency: 1 } : stage,
      ),
      flows,
    },
    (req, res) => {
      const path = req.url!;
      hits.push(`start ${path}`);
      setTimeout(() => {
        hits.push(`end ${path}`);
        res
          .writeHead(
            (path === '/smoke' && smokeFails) || path === '/root' ? 500 : 200,
            {
              'Content-Type': 'application/hal+json',
            },
          )
          .end(JSON.stringify({ _links: hal }));
      }, 10);
    },
    async (options) => {
      const bailed = await runAcceptanceSuite(options);
      expect(bailed.passed).toBe(false);
      expect(hits.splice(0)).toEqual(['start /smoke', 'end /smoke']);
      expect(bailed.tiers.happy).toEqual({
        passed: 0,
        failed: 0,
        skipped: 2,
        total: 2,
      });
      expect(bailed.steps.find(({ flow }) => flow === 'root')).toMatchObject({
        skipped: true,
        skipReason: 'stage smoke failed: smoke',
      });

      const continued = await runAcceptanceSuite({ ...options, bail: false });
      expect(hits.splice(0)).toEqual([
        'start /smoke',
        'end /smoke',
        'start /baseline',
        'end /baseline',
        'start /root',
        'end /root',
        'start /independent',
        'end /independent',
      ]);
      expect(
        continued.steps
          .filter(({ skipped }) => skipped)
          .map(({ tier, flow, skipReason }) => [tier, flow, skipReason]),
      ).toEqual([
        ['happy', 'branch', 'upstream failed: root'],
        ['rule_counterexample', 'rejection', 'upstream failed: root'],
        ['derived_negative', 'defense-root', 'upstream failed: root'],
      ]);
      expect(continued.tiers.derived_negative).toEqual({
        passed: 1,
        failed: 0,
        skipped: 1,
        total: 2,
      });

      const filtered = await runAcceptanceSuite({
        ...options,
        tiers: ['happy', 'derived_negative'],
        bail: true,
      });
      expect(hits.splice(0)).toEqual(['start /root', 'end /root']);
      expect(filtered.steps.at(-1)).toMatchObject({
        skipped: true,
        skipReason: 'stage happy failed: root',
      });

      const indirect = await runAcceptanceSuite({
        ...options,
        filter: '*root*',
      });
      expect(hits.splice(0)).toEqual(['start /root', 'end /root']);
      expect(indirect.steps.at(-1)).toMatchObject({
        flow: 'defense-root',
        skipped: true,
        skipReason: 'upstream failed: root',
      });

      smokeFails = false;
      const defense = await runAcceptanceSuite({
        ...options,
        tiers: ['derived_negative'],
      });
      expect(defense.passed).toBe(true);
      expect(hits.filter((event) => event.startsWith('start')).sort()).toEqual([
        'start /defense-root',
        'start /independent',
      ]);
    },
  );
});

it.each([2, 3])(
  'closes an in-flight sibling and releases its waiting children with %i stage slots',
  async (slots) => {
    const pending = Promise.withResolvers<void>();
    const closed = Promise.withResolvers<void>();
    const hits: string[] = [];
    const flows = [
      { id: 'trigger', tier: 'smoke' },
      { id: 'slow', tier: 'smoke' },
      { id: 'child', tier: 'smoke', parentFlowId: 'slow' },
      { id: 'later', tier: 'happy' },
    ].map(
      ({ id, tier, parentFlowId }): SuiteFlow => ({
        id,
        tier: tier === 'happy' ? 'happy' : 'smoke',
        ...(parentFlowId && { parentFlowId }),
        origin: 'authored',
        storyKind: parentFlowId ? 'breach_branch' : 'primary',
        domainSeeds: [],
        steps: [request({ route: { method: 'GET', path: `/${id}` } })],
      }),
    );
    await fixture(
      {
        modelId: 'cancel',
        execution,
        flows,
        stages: stages.map((stage) =>
          stage.tier === 'smoke' ? { ...stage, maxConcurrency: slots } : stage,
        ),
      },
      (req, res) => {
        hits.push(req.url!);
        res.setHeader('Content-Type', HAL_MEDIA_TYPE);
        if (req.url === '/slow') {
          res.once('close', () => closed.resolve());
          pending.resolve();
        } else if (req.url === '/trigger') {
          void pending.promise.then(() => res.writeHead(500).end('{}'));
        } else res.end(JSON.stringify({ _links: hal }));
      },
      async (options) => {
        const report = await runAcceptanceSuite({
          ...options,
          concurrency: 4,
          timeoutMs: 4000,
        });
        expect(report.steps[0]).toMatchObject({
          flow: 'trigger',
          passed: false,
          status: 500,
        });
        expect(report.steps.slice(1)).toMatchObject(
          flows.slice(1).map(({ id }) => ({
            flow: id,
            skipped: true,
            skipReason: 'stage smoke failed: trigger',
          })),
        );
        expect(hits.sort()).toEqual(['/slow', '/trigger']);
        await closed.promise;
      },
    );
  },
);

it('keeps default and strict schema validation blocking, with opt-in advisory drift', async () => {
  let payload = JSON.stringify({ amount: 500, secret: true, _links: hal });
  await fixture(
    [
      request({
        assertions: { '$.amount': 500 },
        responseSchemaRef: 'amount',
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
});

it('follows relative Location and expands a HAL link from captures with exact literals and clocks', async () => {
  let location: string | undefined = 'receipts/receipt-01';
  let ids = ['quarter', 'year'];
  let wide: string | number = '18446744073709551615';
  const seen: Pick<SuiteStep, 'asOf'>[] = [];
  const paths: string[] = [];
  const steps = [
    request({
      status: 201,
      requiredLinkRels: ['self', 'ev:related'],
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
        rel: 'ev:related',
        name: 'approval',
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
        res.writeHead(201).end(
          JSON.stringify({
            amount: wide,
            ids,
            id: 'receipt-01',
            _links: {
              ...hal,
              'ev:related': [
                { href: '/wrong', name: 'different' },
                { href: '/approvals/{id}', templated: true, name: 'approval' },
              ],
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
});

it('runs baseline flows and skips an unchanged DoD', async () => {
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
          baseline: { suite: projection },
          preflight,
        }),
      ).toMatchObject({
        passed: false,
        selectedFlowCount: 0,
        steps: [],
        emptyReason: expect.any(String),
        validation: {
          data: {
            validatorId: 'acceptance.playwright',
            conclusion: 'incomplete',
            coverage: { required: 0, executed: 0, passed: 0 },
            disposition: { allowContinue: true },
          },
        },
      });
      expect(preflight).not.toHaveBeenCalled();
      const digest = async (allowPending: boolean, token: string) =>
        (
          await prepareAcceptanceSuite({
            ...options,
            gate: 'dod',
            baseline: { suite: projection },
            allowPending,
            authProfiles: { primary: { tester: { token } } },
          })
        ).selectionDigest;
      expect(await digest(false, 'first')).toBe(await digest(false, 'other'));
      expect(await digest(true, 'first')).not.toBe(
        await digest(false, 'first'),
      );
      const baseline = { suite: structuredClone(projection) };
      baseline.suite.flows[0]!.steps[0]!.assertions['$.amount'] = 501;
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

it('bounds parallel flows and tracks each server-generated ID across repeated runs', async () => {
  const active = new Set<string>();
  const created: string[] = [];
  let peak = 0;
  const wave = (size: number) => {
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { size, ready, release };
  };
  let firstWave = wave(4);
  const projection: SuiteProjection = {
    modelId: 'smoke',
    execution,
    stages,
    flows: Array.from({ length: 6 }, (_, index) => ({
      domainSeeds: [],
      id: `flow-${index}`,
      origin: 'authored',
      tier: 'happy',
      storyKind: 'primary',
      steps: [
        request({
          status: 201,
          inputs: {},
          generatedId: 'shared',
          assertions: { '$.id': 'shared' },
          captures: { receipt: '$.id' },
        }),
        request({
          ref: 'read',
          route: { method: 'GET', path: '/receipts/{id}' },
          navigation: { kind: 'follow-location', fromStepRef: 'receipt' },
          assertions: { '$.id': 'shared' },
        }),
        request({
          ref: 'confirm',
          route: { method: 'POST', path: '/confirmations' },
          navigation: { kind: 'entry', path: '/confirmations' },
          dependencies: ['receipt', 'read'],
          status: 200,
          inputs: { receipt_id: 'shared' },
          assertions: { '$.receipt_id': 'shared' },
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
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (req.url === '/confirmations') {
          if (!created.includes(body.receipt_id)) {
            res.writeHead(422).end();
            return;
          }
          res.end(JSON.stringify({ ...body, _links: hal }));
          return;
        }
        if (
          req.headers['x-evidence-isolation'] !== undefined ||
          Object.hasOwn(body, 'id')
        ) {
          res.writeHead(409).end();
          return;
        }
        const id = `receipt-${created.length + 1}`;
        created.push(id);
        active.add(id);
        peak = Math.max(peak, active.size);
        // Let workers rendezvous rather than betting that all of them start within 40 ms.
        if (active.size === firstWave.size) firstWave.release();
        await firstWave.ready;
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
      firstWave = wave(2);
      const second = await runAcceptanceSuite({
        ...options,
        current: {
          suite: {
            ...projection,
            stages: stages.map((stage) =>
              stage.tier === 'happy' ? { ...stage, maxConcurrency: 2 } : stage,
            ),
          },
        },
      });
      expect(second.passed, JSON.stringify(second)).toBe(true);
      expect(peak).toBe(2);
      expect(new Set(created).size).toBe(12);
    },
  );
});

it.each(['header', 'bearer'] as const)(
  'polls HAL and reads the named result with %s auth after confirmation',
  async (scheme) => {
    const mediaType = HAL_MEDIA_TYPE;
    const bearer = scheme === 'bearer';
    const confirmationContext = 'approval';
    const steps = [
      request({
        status: 202,
        contextRef: 'upstream',
        actingRoleRef: 'role.requester',
        captures: { job: '$.id' },
        asyncPoll: {
          omitAuth: bearer ? true : undefined,
          maxAttempts: 3,
          intervalMs: 1,
          requiredLinkRels: ['self'],
          results: [
            {
              name: 'approval',
              afterStepRef: 'approve',
              parameters: {},
              readerRoleRef: 'role.approver',
            },
          ],
        },
      }),
      request({
        ref: 'approve',
        status: 201,
        contextRef: confirmationContext,
        actingRoleRef: 'role.writer',
        route: { method: 'POST', path: '/unused/{id}' },
        navigation: {
          kind: 'follow-hal',
          fromStepRef: 'receipt',
          rel: 'ev:confirm-approval',
        },
        parameters: { id: 'job' },
        dependencies: ['receipt'],
        assertions: { '$.answer': 'confirmed' },
      }),
    ];
    const hits: string[] = [];
    const credentials: (string | undefined)[] = [];
    let confirmed = false,
      pending = true,
      omitResult = false,
      wrongMediaType = false;
    await fixture(
      {
        modelId: 'smoke',
        execution: { ...execution, auth: { ...execution.auth, scheme } },
        stages,
        flows: [
          {
            id: 'flow',
            origin: 'authored',
            tier: 'happy',
            storyKind: 'primary',
            domainSeeds: [],
            steps,
          },
        ],
      },
      (req, res) => {
        const url = req.url!;
        hits.push(`${req.method} ${url}`);
        credentials.push(req.headers.authorization);
        if (req.headers.accept !== `${mediaType}, application/problem+json`) {
          res.writeHead(406).end();
          return;
        }
        res.setHeader(
          'Content-Type',
          wrongMediaType ? 'application/json' : mediaType,
        );
        if (url === '/receipts')
          res.writeHead(202, { location: '/queue/job' }).end(
            JSON.stringify({
              id: 'job',
              _links: {
                ...hal,
                'ev:confirm-approval': {
                  href: '/approve/{id}',
                  templated: true,
                },
              },
            }),
          );
        else if (url === '/approve/job' && req.method === 'POST') {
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
                'ev:result': [
                  { href: '/other', name: 'another-provider' },
                  ...(visible
                    ? [{ href: '../approvals/a', name: 'approval' }]
                    : []),
                ],
              },
            }),
          );
        } else if (
          url === '/approvals/a' &&
          (bearer
            ? req.headers.authorization === 'Bearer reader-fixture'
            : req.headers['x-evidence-role'] === 'role.approver')
        )
          res.end(JSON.stringify({ answer: 'confirmed', _links: hal }));
        else res.writeHead(404).end();
      },
      async (options) => {
        const writer = { 'role.writer': { token: 'writer-fixture' } };
        const requester = { 'role.requester': { token: 'poller-fixture' } };
        const reader = { 'role.approver': { token: 'reader-fixture' } };
        if (bearer) {
          const preflight = vi.fn(async () => undefined);
          await expect(
            runAcceptanceSuite({
              ...options,
              preflight,
              authProfiles: { primary: { ...writer, ...reader } },
            }),
          ).rejects.toThrow(
            "Missing primary auth profile for role 'role.requester' (token).",
          );
          for (const scope of [undefined, confirmationContext]) {
            await expect(
              prepareAcceptanceSuite({
                ...options,
                preflight,
                scope,
                authProfiles: {
                  primary: scope ? writer : { ...writer, ...requester },
                },
              }),
            ).rejects.toThrow(
              "Missing primary auth profile for role 'role.approver' (token).",
            );
          }
          await expect(
            prepareAcceptanceSuite({
              ...options,
              preflight,
              scope: confirmationContext,
              authProfiles: { primary: { ...writer, ...reader } },
            }),
          ).rejects.toThrow('Cannot load the stub contract');
          await expect(
            prepareAcceptanceSuite({
              ...options,
              preflight,
              scope: confirmationContext,
              stubMap: { upstream: options.targetUrl },
              authProfiles: { primary: { ...writer, ...reader } },
            }),
          ).rejects.toThrow(
            "Missing primary auth profile for role 'role.requester' (token).",
          );
          expect(preflight).not.toHaveBeenCalled();
          expect(hits).toEqual([]);
        }
        const authenticated = {
          ...options,
          authProfiles: bearer
            ? { primary: { ...writer, ...requester, ...reader } }
            : undefined,
        };
        const green = await runAcceptanceSuite(authenticated);
        expect(green.passed, JSON.stringify(green)).toBe(true);
        expect(hits).toEqual([
          'POST /receipts',
          'GET /queue/job',
          'POST /approve/job',
          'GET /queue/job',
          'GET /queue/job',
          'GET /approvals/a',
        ]);
        if (bearer)
          expect(credentials).toEqual([
            `Bearer ${requester['role.requester'].token}`,
            undefined,
            `Bearer ${writer['role.writer'].token}`,
            undefined,
            undefined,
            'Bearer reader-fixture',
          ]);
        confirmed = false;
        omitResult = true;
        const red = await runAcceptanceSuite(authenticated);
        expect(red.steps[1]!.assertions).toContainEqual({
          path: 'poll._links.ev:result[approval].href',
          actual: false,
          expected: true,
          passed: false,
          initiatingOccurrenceId: 'receipt',
        });
        wrongMediaType = true;
        const wrongType = await runAcceptanceSuite(authenticated);
        expect(wrongType.steps[0]?.assertions).toContainEqual({
          path: 'content-type',
          expected: mediaType,
          actual: 'application/json',
          passed: false,
        });
      },
    );
  },
);

it('follows a named HAL result across contract-backed dependency stubs', async () => {
  const model = addExternalPayment(createAcceptanceModel());
  const request = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  if (request?.category !== 'evidence') throw new Error('Missing request');
  request.asyncAcceptance = true;
  const ref = (entityKey: string) =>
    model.entities.find(({ key }) => key === entityKey)!.id;
  const socket = model.relationships.find(
    ({ sourceRef, targetRef }) =>
      sourceRef === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1' &&
      targetRef === 'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
  );
  if (!socket) throw new Error('Missing payment socket');
  socket.sourceRef = request.id;
  for (const [participant, role] of [
    ['buyer', 'payer'],
    ['seller', 'provider'],
  ]) {
    model.relationships.push({
      type: 'relationship',
      kind: 'plays_role',
      id: `relation.plays-${role}`,
      label: '扮演',
      sourceRef: ref(`party.${participant}`),
      targetRef: ref(`role.${role}`),
    });
  }
  const payment = model.stories[0]!;
  const upstream = {
    ...payment,
    id: 'payment-request',
    steps: payment.steps.slice(0, 2),
  };
  const steps: typeof payment.steps = [];
  model.readStories = [];
  model.stories = [
    upstream,
    {
      ...payment,
      primaryContextRef: ref('context.gateway'),
      prerequisites: [{ storyId: upstream.id }],
      steps,
    },
  ];
  steps.push(
    {
      id: 'processor-signed',
      sequence: 3,
      workObjectRef: '23a5c81c-6ae7-5832-a638-1219f271fbd6',
      actorRef: ref('role.payer'),
      activity: '签署处理合同',
      asOf: EXAMPLE_AS_OF,
      basedOn: ['payment-request#requested'],
      values: { id: 'gateway-agreement' },
      expect: { '$.signed_at': EXAMPLE_AS_OF },
    },
    {
      id: 'processor-requested',
      sequence: 4,
      workObjectRef: 'ed1199bb-9d5c-5e58-a186-84737014abc5',
      actorRef: ref('role.payer'),
      activity: '发起处理',
      asOf: EXAMPLE_AS_OF,
      basedOn: ['processor-signed'],
      values: {
        id: 'gateway-request',
      },
      expect: {
        '$.started_at': EXAMPLE_AS_OF,
        '$.expired_at': '2026-04-01T10:00:00Z',
      },
    },
    {
      id: 'processor-confirmed',
      sequence: 5,
      workObjectRef: 'fa6ea9e9-8698-539d-a3c9-1a66c355a3f3',
      actorRef: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
      activity: '确认处理',
      asOf: EXAMPLE_AS_OF,
      basedOn: ['processor-requested'],
      values: {
        id: 'gateway-result',
        proof_id: 'payment-proof',
      },
      expect: {
        '$.confirmed_at': EXAMPLE_AS_OF,
      },
    },
  );
  modelDailyDeadlines(model);
  model.readStories = synthesizeReadStories(model);
  const workspaceRoot = await mkdtemp(
    path.join(tmpdir(), 'acceptance-cross-contract-'),
  );
  try {
    const workspace = await initializeWorkspace(workspaceRoot, model);
    await writeWorkspaceConfig(workspaceRoot, {
      delivery: { auth: { scheme: 'header' } },
    });
    const { files: suite, releaseFiles } = renderRunnerFixture(model);
    await mkdir(workspace.delivery, { recursive: true });
    writeDirectoryAtomically(workspace.release, releaseFiles);
    writeDirectoryAtomically(workspace.acceptance, suite);
    const plan = await readAcceptanceSuite(workspace.acceptance);
    const { flows } = plan.data;
    expect(
      flows
        .find(({ id }) => id === 'payment')
        ?.steps.find(({ status }) => status === 202)?.asyncPoll?.results,
    ).toMatchObject([
      {
        name: 'confirmation.processing',
        readerRoleRef: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
      },
    ]);
    const { steps: result } = await runScopedStubFixture(
      { workspaceRoot, suitePath: workspace.acceptance, concurrency: 1 },
      plan,
      'payment',
      [ref('context.procurement'), ref('context.gateway')],
    );
    expect(result.filter(({ passed }) => !passed)).toEqual([]);
    expect(
      result.filter(({ flow }) => flow === 'payment').at(-1)?.assertions,
    ).toContainEqual(
      expect.objectContaining({
        path: 'result.ev:result[confirmation.processing].res.status',
        actual: 200,
        passed: true,
      }),
    );
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true });
  }
});
it('aborts an in-flight HTTP acceptance run without issuing another request', async () => {
  const controller = new AbortController();
  let requests = 0;
  await fixture(
    [request(), request({ ref: 'second' })],
    (_req, res) => {
      requests++;
      controller.abort(new Error('cancelled by editor'));
      res.end();
    },
    async (params) => {
      await expect(
        runAcceptanceSuite({ ...params, signal: controller.signal }),
      ).rejects.toThrow('cancelled by editor');
    },
  );
  expect(requests).toBe(1);
});

it('uses independent candidate and baseline validators and executes once after disk input is removed', async () => {
  const endpoints = ['/inquiries', '/commodity-orders'];
  const responseNames = ['InquiryResponse', 'OrderResponse'] as const;
  const calls: string[] = [];
  const openApi = {
    openapi: '3.1.0',
    info: { title: 'Input snapshot', version: '1' },
    components: {
      schemas: {
        InquiryResponse: { not: {} },
        OrderResponse: { not: { type: 'object' } },
      },
    },
    paths: Object.fromEntries(
      endpoints.map((path, i) => [
        path,
        {
          post: {
            responses: {
              201: {
                description: 'Created',
                content: {
                  'application/hal+json': {
                    schema: {
                      $ref: `#/components/schemas/${responseNames[i]}`,
                    },
                  },
                },
              },
            },
          },
        },
      ]),
    ),
  };
  await fixture(
    endpoints.map((path) =>
      request({ ref: path, route: { path, method: 'POST' }, status: 201 }),
    ),
    (req, res) => {
      calls.push(req.url!);
      res
        .writeHead(201, {
          'content-type': 'application/hal+json',
          location: req.url!,
        })
        .end(JSON.stringify({ _links: { self: { href: req.url! } } }));
    },
    async (options, suite) => {
      const prepared = await prepareAcceptanceSuite({
        ...options,
        current: { suite, openApi },
        strictDrift: false,
      });
      await rm(options.suitePath, { recursive: true });
      expect(calls).toEqual([]);
      const result = await prepared.execute();
      expect(calls).toEqual(endpoints);
      expect(result.validation).toMatchObject({
        source: { kind: 'acceptance-suite' },
        data: {
          validatorId: 'acceptance.playwright',
          target: options.targetUrl,
          conclusion: 'passed',
          executedSide: 'candidate',
          coverage: {
            required: expect.any(Number),
            executed: expect.any(Number),
          },
        },
      });
      expect(result.validation.data.coverage.passed).toBeGreaterThan(0);
      for (const step of result.steps)
        expect(step.driftIssues).toContainEqual(
          expect.objectContaining({ keyword: 'not' }),
        );
      await expect(prepared.execute()).rejects.toThrow('already started');
      expect(calls).toEqual(endpoints);
      // A regression must not accidentally validate the baseline against today's contract.
      const currentApi = structuredClone(openApi);
      for (const schema of Object.values(currentApi.components.schemas))
        schema.not = { type: 'string' };
      const current = { suite, openApi: currentApi };
      const control = await runAcceptanceSuite({ ...options, current });
      expect(control.passed).toBe(true);
      for (const step of control.steps)
        expect(step.driftIssues ?? []).toEqual([]);
      const regressionOptions = {
        ...options,
        current,
        baseline: { suite, openApi },
        gate: 'regression',
      } as const;
      const regression = await runAcceptanceSuite({
        ...regressionOptions,
        strictDrift: false,
      });
      expect(regression.steps).toHaveLength(2);
      expect(regression.validation.data.executedSide).toBe('baseline');
      for (const step of regression.steps)
        expect(step.driftIssues).toContainEqual(
          expect.objectContaining({ keyword: 'not' }),
        );

      const strict = await runAcceptanceSuite({
        ...regressionOptions,
        strictDrift: true,
      });
      expect(strict.passed).toBe(false);
      expect(strict.steps[0]?.driftIssues).toContainEqual(
        expect.objectContaining({ keyword: 'not' }),
      );
      expect(strict.steps[1]?.skipped).toBe(true);
    },
  );
});
