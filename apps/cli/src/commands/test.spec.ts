import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';

import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  initializeWorkspace,
  openWorkspace,
  writeModelDirectory,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/delivery-contracts';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { deliverWorkspace } from '@evidence/runtime';
import { dispatch } from '../router.js';

vi.setConfig({ testTimeout: 60_000 });

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-test-'));
  const story = createPaymentStory();
  story.steps.length = 1;
  story.id = 'flow';
  story.tags = ['dod', 'payment'];
  story.steps[0]!.asOf = '2026-03-31T10:00:00Z';
  story.steps[0]!.values = { quantity: 5 };
  const model = createProcurementModel();
  model.stories = [story];
  await initializeWorkspace(root, model, {
    delivery: { auth: { scheme: 'header' } },
  });
  await deliverWorkspace(root, { openapi: false, tests: true });
});
afterEach(() => rm(root, { recursive: true, force: true }));

it('prints green, red and parseable JSON, ignoring a 404 health probe', async () => {
  let amount = 500;
  let extra = false;
  let probes = 0;
  const clocks: unknown[] = [];
  const server = createServer((req, res) => {
    if (req.method === 'HEAD') {
      probes++;
      res.writeHead(404).end();
      return;
    }
    clocks.push(req.headers['x-evidence-asof']);
    const href = '/procurements/one';
    res.writeHead(201, {
      'content-type': 'application/hal+json',
      location: href,
    });
    res.end(
      JSON.stringify({
        total_minor_units: amount,
        quantity: 5,
        signed_at: '2026-03-31T10:00:00Z',
        _links: {
          self: { href },
          curies: [
            {
              name: 'ev',
              href: DEFAULT_WORKSPACE_CONFIG.delivery.hypermedia
                .curieHrefTemplate,
              templated: true,
            },
          ],
        },
        ...(extra && { extra }),
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const output: string[] = [],
      errors: string[] = [];
    const context = {
      cwd: root,
      stdout: (text: string) => output.push(text),
      stderr: (text: string) => errors.push(text),
      color: false,
    };
    const base = ['test', '--target', target];
    const args = [...base, '--tier', 'smoke'];
    expect(await dispatch(args, context)).toBe(0);
    expect(output.pop()).toContain('PASSED (Green)');
    amount = 501;
    expect(await dispatch(args, context)).toBe(1);
    const red = output.pop();
    expect(red).toContain('Expected: 500');
    expect(red).toContain('Received: 501');
    expect(red).not.toContain('\u001b');
    expect(
      await dispatch(
        [...args, '--json', '--as-of', '2026-04-01T10:00:00Z'],
        context,
      ),
    ).toBe(1);
    expect(JSON.parse(output.pop()!)).toMatchObject({
      passed: false,
      asOf: '2026-04-01T10:00:00Z',
    });
    expect(clocks).toEqual([
      '2026-03-31T10:00:00Z',
      '2026-03-31T10:00:00Z',
      '2026-04-01T10:00:00Z',
    ]);
    expect(errors).toEqual([]);
    expect(
      await dispatch(
        [
          ...args,
          '--gate',
          'dod',
          '--allow-pending',
          '--json',
          '--write-reports',
        ],
        context,
      ),
    ).toBe(0);
    const saved = JSON.parse(
      await readFile(path.join(root, '.evidence/reports/dod.json'), 'utf8'),
    );
    expect(JSON.parse(output.pop()!)).toEqual(saved);
    expect(saved).toMatchObject({
      passed: false,
      pending: true,
      gate: 'dod',
      suites: [
        {
          validation: {
            data: {
              conclusion: 'failed',
              disposition: { allowContinue: true },
            },
          },
        },
      ],
    });
    const pendingJUnit = await readFile(
      path.join(root, '.evidence/reports/dod.xml'),
      'utf8',
    );
    expect(pendingJUnit).toContain('tests="1" failures="1" skipped="0"');
    expect(pendingJUnit).toContain(
      '&quot;expected&quot;:500,&quot;actual&quot;:501',
    );
    const pendingMarkdown = await readFile(
      path.join(root, '.evidence/reports/dod.md'),
      'utf8',
    );
    expect(pendingMarkdown).toContain('**PENDING');
    expect(pendingMarkdown).not.toContain('**PASSED**');
    expect(pendingMarkdown).toContain('Verification: failed');
    expect(pendingMarkdown).toContain('flow / flow#sign');
    expect(pendingMarkdown).toContain('Expected: 500. Received: 501');
    expect(
      await dispatch(
        [...args, '--gate', 'dod', '--report', 'markdown'],
        context,
      ),
    ).toBe(1);
    expect(output.splice(0)).toEqual([
      expect.stringContaining('Expected: 500. Received: 501'),
    ]);
    expect(
      await dispatch([...args, '--gate', 'dod', '--report', 'junit'], context),
    ).toBe(1);
    expect(output.splice(0)).toEqual([
      expect.stringContaining(
        '&quot;expected&quot;:500,&quot;actual&quot;:501',
      ),
    ]);
    expect(
      await dispatch(
        [...args, '--filter', 'flow', '--tag', 'dod', '--tag', 'payment'],
        context,
      ),
    ).toBe(1);
    expect(errors).toEqual([]);
    expect(
      await dispatch([...args, '--filter', 'missing', '--json'], context),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).error).toContain('No acceptance flows');
    amount = 500;
    extra = true;
    expect(
      await dispatch(
        [
          ...args,
          '--scope',
          'e0d0675e-06b3-5915-af89-0107287723fe',
          '--concurrency',
          '2',
        ],
        context,
      ),
    ).toBe(1);
    expect(await dispatch([...args, '--allow-drift', '--json'], context)).toBe(
      1,
    );
    const drift = JSON.parse(output.pop()!);
    expect(drift).toMatchObject({
      passed: false,
      pending: false,
      suites: [
        {
          passed: true,
          validation: {
            data: {
              conclusion: 'failed',
              disposition: { allowContinue: false },
            },
          },
        },
      ],
    });
    expect(drift.suites[0].steps[0].driftIssues).toContainEqual(
      expect.objectContaining({ path: '/extra' }),
    );
    expect(drift.suites[0].validation.data.items).toContainEqual(
      expect.objectContaining({
        observation: 'failed',
        obligationId: expect.stringMatching(/schema/),
      }),
    );
    expect(
      await dispatch(
        [...args, '--allow-drift', '--report', 'markdown'],
        context,
      ),
    ).toBe(1);
    const markdown = output.pop();
    expect(markdown).toContain('Verification: failed');
    expect(markdown).toContain('**FAILED**');
    expect(markdown).not.toContain('**PASSED**');
    expect(
      await dispatch([...args, '--allow-drift', '--report', 'junit'], context),
    ).toBe(1);
    expect(output.pop()).toContain('<failure message="failed">');
    expect(
      await dispatch(
        [
          ...base,
          '--tier',
          'happy',
          '--tier',
          'smoke',
          '--no-bail',
          '--allow-drift',
          '--json',
        ],
        context,
      ),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).suites[0].tiers.smoke).toEqual({
      passed: 1,
      failed: 0,
      skipped: 0,
      total: 1,
    });
    expect(
      await dispatch(
        [
          'verify',
          'acceptance',
          '--gate',
          'dod',
          '--target',
          target,
          '--allow-pending',
          '--allow-drift',
          '--tier',
          'smoke',
          '--json',
        ],
        context,
      ),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).validation.data).toMatchObject({
      conclusion: 'failed',
      disposition: { allowContinue: false },
    });
    const beforeEmptyTier = clocks.length;
    const beforeProbes = probes;
    const emptyTier = [...base, '--tier', 'rule_counterexample'];
    expect(await dispatch(emptyTier, context)).toBe(0);
    expect(output.pop()).toContain('No acceptance flows in the selected tiers');
    expect(await dispatch([...emptyTier, '--json'], context)).toBe(0);
    expect(JSON.parse(output.pop()!)).toMatchObject({
      passed: false,
      pending: false,
      suites: [
        {
          steps: [],
          validation: {
            data: {
              conclusion: 'incomplete',
              disposition: { allowContinue: true },
            },
          },
        },
      ],
    });
    expect(
      await dispatch([...emptyTier, '--report', 'markdown'], context),
    ).toBe(0);
    const emptyMarkdown = output.pop();
    expect(emptyMarkdown).toContain('**NOT RUN**');
    expect(emptyMarkdown).toContain('Executed HTTP steps: 0');
    expect(await dispatch([...emptyTier, '--report', 'junit'], context)).toBe(
      0,
    );
    const emptyJUnit = output.pop();
    expect(emptyJUnit).toContain('tests="0" failures="0" skipped="0"');
    expect(emptyJUnit).toContain('name="evidence.status" value="NOT RUN"');
    expect(emptyJUnit).toContain('name="evidence.executedSteps" value="0"');
    expect(clocks).toHaveLength(beforeEmptyTier);
    expect(probes).toBe(beforeProbes + 4);
    const verify = ['verify', 'acceptance', '--json', '--target', target];
    expect(
      await dispatch([...verify, '--tier', 'rule_counterexample'], context),
    ).toBe(0);
    const zero = JSON.parse(output.pop()!);
    expect(zero.validation.data).toMatchObject({
      conclusion: 'incomplete',
      coverage: { executed: 0 },
      disposition: { allowContinue: true },
    });
    expect(zero.acceptance.passed).toBe(false);
    expect(
      JSON.parse(
        await readFile(
          path.join(root, '.evidence/reports/acceptance.json'),
          'utf8',
        ),
      ),
    ).toEqual(zero);
    expect(
      await dispatch([...verify, '--filter', 'does-not-exist'], context),
    ).toBe(1);
    expect(
      JSON.parse(output.pop()!).validation.data.disposition.allowContinue,
    ).toBe(false);
    const baselineDod = [...verify, '--gate', 'dod', '--baseline-workspace'];
    expect(
      await dispatch(
        [...baselineDod, root, '--filter', 'does-not-exist'],
        context,
      ),
    ).toBe(1);
    const unmatched = JSON.parse(output.pop()!);
    expect(unmatched.plan.data.baseline).toBeDefined();
    expect(
      await dispatch(
        [
          ...verify,
          '--gate',
          'regression',
          '--baseline-workspace',
          root,
          '--timeout',
          '0',
        ],
        context,
      ),
    ).toBe(1);
    const invalidTimeout = JSON.parse(output.pop()!);
    expect(invalidTimeout.plan.data.baseline).toEqual(
      unmatched.plan.data.baseline,
    );
    expect(invalidTimeout.validation.data).toMatchObject({
      executedSide: 'baseline',
      conclusion: 'error',
      disposition: { reason: expect.stringContaining('--timeout') },
    });
    expect(unmatched.validation.data).toMatchObject({
      conclusion: 'error',
      scope: { filter: 'does-not-exist' },
    });
    expect(
      await dispatch([...baselineDod, path.join(root, 'absent')], context),
    ).toBe(1);
    const absent = JSON.parse(output.pop()!);
    expect(absent.validation.data.coverage.required).toBeGreaterThan(0);
    expect(absent.validation.data.disposition.allowContinue).toBe(false);
    expect(clocks).toHaveLength(beforeEmptyTier);
    expect(probes).toBe(beforeProbes + 5);
    amount = 500;
    extra = false;
    expect(
      await dispatch([...baselineDod, root, '--tier', 'smoke'], context),
    ).toBe(0);
    expect(JSON.parse(output.pop()!).validation.data.conclusion).toBe('passed');
    extra = true;
    await writeWorkspaceConfig(root, {
      delivery: { auth: { scheme: 'header' } },
      acceptance: {
        allowDrift: true,
        allowPending: true,
        timeoutMs: 900,
        concurrency: 2,
      },
    });
    expect(await dispatch([...args, '--json'], context)).toBe(1);
    expect(JSON.parse(output.pop()!).error).toContain('ACCEPTANCE_INPUT_STALE');
    await deliverWorkspace(root, { openapi: false, tests: true });
    expect(await dispatch(args, context)).toBe(1);
    expect(await dispatch([...args, '--no-allow-drift'], context)).toBe(1);
    extra = false;
    expect(await dispatch(args, context)).toBe(0);
    amount = 501;
    expect(await dispatch(args, context)).toBe(1);
    expect(await dispatch([...args, '--gate', 'dod'], context)).toBe(0);
    const dod = [
      ...verify,
      '--gate',
      'dod',
      '--tier',
      'smoke',
      '--allow-pending',
    ];
    expect(await dispatch(dod, context)).toBe(1);
    expect(JSON.parse(output.pop()!).validation.data).toMatchObject({
      conclusion: 'failed',
      disposition: { allowContinue: false },
    });
    expect(await dispatch([...dod, '--filter', 'flow'], context)).toBe(0);
    expect(JSON.parse(output.pop()!).acceptance).toMatchObject({
      passed: false,
      pending: true,
    });
    expect(
      await dispatch([...args, '--gate', 'dod', '--no-allow-pending'], context),
    ).toBe(1);
    expect(await dispatch([...args, '--timeout', '0'], context)).toBe(1);
    expect(await dispatch([...args, '--concurrency', '0'], context)).toBe(1);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('blocks mock targets on probes, operations and empty stages without publishing evidence', async () => {
  await deliverWorkspace(root, { openapi: true, tests: true });
  const methods: string[] = [];
  let markProbe = true;
  const server = createServer((req, res) => {
    methods.push(req.method!);
    if (markProbe || req.method !== 'HEAD')
      res.setHeader('X-Evidence-Mock', '1');
    if (req.method === 'HEAD') res.writeHead(404).end();
    else res.writeHead(201).end('private mock body');
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const output: string[] = [];
    const context = {
      cwd: root,
      stdout: (text: string) => output.push(text),
      stderr: () => undefined,
      color: false,
    };
    const args = ['--target', target, '--json', '--write-reports'];
    const reports = path.join(root, '.evidence/reports');
    await mkdir(reports, { recursive: true });
    const prior = path.join(reports, 'acceptance.json');
    await writeFile(prior, 'previous deployment');
    const empty = ['--tier', 'rule_counterexample', '--allow-drift'];
    const scoped = ['--scope', 'e0d0675e-06b3-5915-af89-0107287723fe'];
    const pending = [
      '--tier',
      'smoke',
      '--allow-drift',
      '--gate',
      'dod',
      '--allow-pending',
    ];
    for (const [stage, flags, probe] of [
      ['test', empty, true],
      ['acceptance', empty, true],
      ['acceptance', scoped, true],
      ['contract-fuzz', [], true],
      ['test', pending, false],
      ['acceptance', pending, false],
    ] as const) {
      markProbe = probe;
      const command = stage === 'test' ? ['test'] : ['verify', stage];
      expect(await dispatch([...command, ...args, ...flags], context)).toBe(1);
      const message = output.pop()!;
      expect(message).toContain('X-Evidence-Mock');
      expect(message).not.toContain('private mock body');
      const diagnostic = JSON.parse(message);
      if (stage === 'test')
        expect(diagnostic).toMatchObject({
          passed: false,
          error: expect.stringContaining('ACCEPTANCE_INPUT_INVALID'),
        });
      else
        expect(diagnostic).toMatchObject({
          acceptance: null,
          validation: {
            data: {
              conclusion: 'error',
              disposition: { allowContinue: false },
              coverage: { executed: 0, passed: 0 },
              evidence: [],
              findings: [{ code: 'MOCK_TARGET_INVALID' }],
            },
          },
        });
      expect(methods.splice(0)).toEqual(
        markProbe ? ['HEAD'] : ['HEAD', 'POST'],
      );
    }
    expect(await readdir(reports)).toEqual(['acceptance.json']);
    expect(await readFile(prior, 'utf8')).toBe('previous deployment');
  } finally {
    await server[Symbol.asyncDispose]();
  }
});

it('runs a header-auth regression baseline without credentials even when the candidate uses bearer auth', async () => {
  const candidate = path.join(root, 'candidate');
  await cp(path.join(root, '.evidence'), path.join(candidate, '.evidence'), {
    recursive: true,
  });
  await writeWorkspaceConfig(candidate, {
    delivery: { auth: { scheme: 'bearer' } },
  });
  await deliverWorkspace(candidate, { openapi: false, tests: true });
  vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', undefined);
  const requests: Array<
    [string | undefined, string | string[] | undefined, string | undefined]
  > = [];
  const server = createServer((req, res) => {
    requests.push([
      req.method,
      req.headers['x-evidence-actor'],
      req.headers.authorization,
    ]);
    if (req.method === 'HEAD') {
      res.writeHead(404).end();
      return;
    }
    const href = '/procurements/one';
    res.writeHead(201, {
      'content-type': 'application/hal+json',
      location: href,
    });
    res.end(
      JSON.stringify({
        total_minor_units: 500,
        quantity: 5,
        signed_at: '2026-03-31T10:00:00Z',
        _links: {
          self: { href },
          curies: [
            {
              name: 'ev',
              href: DEFAULT_WORKSPACE_CONFIG.delivery.hypermedia
                .curieHrefTemplate,
              templated: true,
            },
          ],
        },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const output: string[] = [];
    const context = {
      cwd: candidate,
      stdout: (text: string) => output.push(text),
      stderr: () => undefined,
      color: false,
    };
    const args = ['test', '--target', target, '--tier', 'smoke', '--json'];
    expect(
      await dispatch(
        [
          ...args,
          '--gate',
          'regression',
          '--baseline-workspace',
          root,
          '--write-reports',
        ],
        context,
      ),
    ).toBe(0);
    const reports = path.join(candidate, '.evidence/reports');
    const result = JSON.parse(output.pop()!);
    expect(result).toEqual(
      JSON.parse(await readFile(path.join(reports, 'regression.json'), 'utf8')),
    );
    expect(result).toMatchObject({
      passed: true,
      input: {
        executedSide: 'baseline',
        selectionDigest: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
      suites: [
        {
          origins: { authored: { passed: 1, total: 1 } },
          validation: {
            data: { executedSide: 'baseline', coverage: { executed: 8 } },
          },
        },
      ],
    });
    const markdown = await readFile(
      path.join(reports, 'regression.md'),
      'utf8',
    );
    expect(markdown).toContain('Input: baseline / manifest /');
    expect(markdown).toContain('Executed side: baseline');
    expect(markdown).toContain(
      `Selection digest: ${result.input.selectionDigest}`,
    );
    expect(markdown).toContain('Executed HTTP steps: 1');
    expect(markdown).toContain('Executed obligations: 8');
    expect(markdown).toContain('authored flows: 1/1 passed');
    const junit = await readFile(path.join(reports, 'regression.xml'), 'utf8');
    expect(junit).toContain('name="evidence.executedSide" value="baseline"');
    expect(junit).toContain(
      `name="evidence.selectionDigest" value="${result.input.selectionDigest}"`,
    );
    expect(junit).toContain('name="evidence.executedSteps" value="1"');
    expect(junit).toContain('name="evidence.executedObligations" value="8"');
    expect(junit).toContain(
      'name="evidence.origins.authored.passed" value="1"',
    );
    expect(junit).toContain('name="evidence.origins.authored.total" value="1"');
    expect(requests.splice(0)).toEqual([
      ['HEAD', undefined, undefined],
      ['POST', 'primary', undefined],
    ]);
    expect(
      await dispatch(
        [...args, '--gate', 'regression', '--baseline-workspace', candidate],
        { ...context, cwd: root },
      ),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).error).toMatch(
      /^ACCEPTANCE_INPUT_MISSING: Missing primary auth profile for role '.+' \(token\)\./,
    );
    expect(requests).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
    await server[Symbol.asyncDispose]();
  }
});

it('rejects inline plans and split baselines before probing or publishing; current DoD still selects only changed flows', async () => {
  const baseline = openWorkspace(root);
  const candidateRoot = path.join(root, 'candidate');
  await cp(baseline.evidence, path.join(candidateRoot, '.evidence'), {
    recursive: true,
  });
  const candidate = openWorkspace(candidateRoot);
  const model = createProcurementModel();
  const story = createPaymentStory();
  story.id = 'flow';
  story.tags = ['dod', 'payment'];
  story.steps.length = 1;
  story.steps[0]!.asOf = '2026-03-31T10:00:00Z';
  story.steps[0]!.values = { quantity: 5 };
  model.stories = [story, { ...structuredClone(story), id: 'added' }];
  await writeModelDirectory(candidate.model, model);
  await deliverWorkspace(candidate.root, { openapi: false, tests: true });

  const manifestFor = (workspace: typeof candidate) =>
    path.join(workspace.acceptance, 'evidence-acceptance.json');
  const current = await readFile(manifestFor(candidate), 'utf8');
  const historical = await readFile(manifestFor(baseline), 'utf8');
  const inline = JSON.stringify({ projection: JSON.parse(historical).data });
  const entry = path.join(baseline.release, 'openapi.json');
  const oldUnit = path.join(baseline.release, 'paths', 'orders.json');
  const split = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Old release', version: '1' },
    paths: { '/orders': { $ref: './paths/orders.json' } },
  });
  const saved = path.join(candidate.reports, 'dod.json');
  await mkdir(candidate.reports, { recursive: true });
  await writeFile(saved, 'historical verification evidence');
  const home = path.join(root, 'isolated-home');
  await mkdir(home);
  vi.stubEnv(process.platform === 'win32' ? 'USERPROFILE' : 'HOME', home);

  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(req.method!);
    if (req.method === 'HEAD') {
      res.writeHead(404).end();
      return;
    }
    const href = '/procurements/one';
    res.writeHead(201, {
      'content-type': 'application/hal+json',
      location: href,
    });
    res.end(
      JSON.stringify({
        total_minor_units: 500,
        quantity: 5,
        signed_at: '2026-03-31T10:00:00Z',
        _links: {
          self: { href },
          curies: [
            {
              name: 'ev',
              href: DEFAULT_WORKSPACE_CONFIG.delivery.hypermedia
                .curieHrefTemplate,
              templated: true,
            },
          ],
        },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const output: string[] = [];
    const context = {
      cwd: candidate.root,
      stdout: (message: string) => output.push(message),
      stderr: () => undefined,
      color: false,
    };
    const args = [
      '--json',
      '--write-reports',
      '--target',
      target,
      '--tier',
      'smoke',
      '--gate',
      'dod',
      '--baseline-workspace',
      baseline.root,
    ];
    async function reject(reason: RegExp) {
      expect(await dispatch(['test', ...args], context)).toBe(1);
      expect(JSON.parse(output.pop()!).error).toMatch(reason);
      expect(await dispatch(['verify', 'acceptance', ...args], context)).toBe(
        1,
      );
      expect(JSON.parse(output.pop()!).validation.data).toMatchObject({
        disposition: { allowContinue: false },
        coverage: { executed: 0 },
        findings: [
          {
            code: 'ACCEPTANCE_INPUT_INVALID',
            reason: expect.stringMatching(reason),
          },
        ],
      });
      expect(requests).toEqual([]);
      expect(await readdir(home)).toEqual([]);
      expect(await readdir(candidate.reports)).toEqual(['dod.json']);
      expect(await readFile(saved, 'utf8')).toBe(
        'historical verification evidence',
      );
    }

    await writeFile(manifestFor(candidate), inline);
    await reject(
      /Invalid candidate acceptance plan .*Run evidence export --tests/,
    );
    expect(await readFile(manifestFor(candidate), 'utf8')).toBe(inline);
    await writeFile(manifestFor(candidate), current);
    await writeFile(manifestFor(baseline), inline);
    await reject(
      /Invalid baseline acceptance plan .*Run evidence export --tests/,
    );
    expect(await readFile(manifestFor(baseline), 'utf8')).toBe(inline);
    await writeFile(manifestFor(baseline), historical);
    await mkdir(path.dirname(oldUnit), { recursive: true });
    await writeFile(oldUnit, 'preserve old path unit');
    await writeFile(entry, split);
    await reject(/OPENAPI_SPLIT_OBSOLETE/);
    expect(await readFile(entry, 'utf8')).toBe(split);
    expect(await readFile(oldUnit, 'utf8')).toBe('preserve old path unit');
    await rm(baseline.release, { recursive: true });

    expect(await dispatch(['test', ...args], context)).toBe(0);
    expect(JSON.parse(output.pop()!).suites[0]).toMatchObject({
      selectedFlowCount: 1,
      steps: [{ flow: 'added', status: 201, passed: true }],
    });
    expect(requests).toEqual(['HEAD', 'POST']);
  } finally {
    vi.unstubAllEnvs();
    await server[Symbol.asyncDispose]();
  }
});

it('blocks a missing target, baseline, or required identity before sending HTTP or writing reports', async () => {
  let requests = 0;
  const server = createServer((_request, response) => {
    requests++;
    response.writeHead(503).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const output: string[] = [];
    const context = {
      cwd: root,
      stdout: (message: string) => output.push(message),
      stderr: () => undefined,
      color: false,
    };
    const args = ['test', '--json', '--tier', 'smoke', '--write-reports'];
    expect(await dispatch(args, context)).toBe(1);
    expect(JSON.parse(output.pop()!).error).toContain(
      'ACCEPTANCE_INPUT_MISSING: Pass --target',
    );
    await writeWorkspaceConfig(root, {
      delivery: { auth: { scheme: 'bearer' } },
      acceptance: { targetHost: target },
    });
    await deliverWorkspace(root, { tests: true });
    expect(
      await dispatch(
        [...args, '--gate', 'dod', '--baseline-workspace', 'missing-model'],
        context,
      ),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).error).toContain(
      'ACCEPTANCE_INPUT_MISSING: The required baseline',
    );
    vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', undefined);
    expect(await dispatch(args, context)).toBe(1);
    const missing = JSON.parse(output.pop()!).error;
    expect(missing).toMatch(
      /^ACCEPTANCE_INPUT_MISSING: Missing primary auth profile for role '.+' \(token\)\./,
    );
    expect(
      await dispatch([...args, '--auth-profiles', '{"primary":{}}'], context),
    ).toBe(1);
    expect(JSON.parse(output.pop()!).error).toBe(missing);
    vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', '{"primary":{}}');
    expect(await dispatch(args, context)).toBe(1);
    expect(JSON.parse(output.pop()!).error).toBe(missing);
    expect(requests).toBe(0);
    await expect(
      readFile(path.join(root, '.evidence/reports/acceptance.json')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
    for (const options of [[], ['--target', target]]) {
      expect(
        await dispatch(
          ['verify', 'acceptance', '--tier', 'smoke', '--json', ...options],
          context,
        ),
      ).toBe(1);
      const blocked = JSON.parse(output.pop()!);
      expect(blocked.plan.data.tasks[0]).toMatchObject({
        required: true,
        applicability: 'missing-input',
      });
      expect(blocked.validation.data.coverage.required).toBeGreaterThan(0);
      expect(blocked.validation.data).toMatchObject({
        conclusion: 'incomplete',
        coverage: { executed: 0 },
        disposition: { allowContinue: false },
      });
    }
    expect(requests).toBe(0);
  } finally {
    vi.unstubAllEnvs();
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
});

it('fails closed for unreachable targets, invalid clocks and unsupported inputs', async () => {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const output: string[] = [];
  const context = {
    cwd: root,
    stdout: (text: string) => output.push(text),
    stderr: () => undefined,
    color: false,
  };
  const args = ['test', '--target', target, '--json', '--tier', 'smoke'];
  expect(
    await dispatch(
      ['test', '--target', target, '--scenarios', 'old.hurl', '--json'],
      context,
    ),
  ).toBe(1);
  expect(JSON.parse(output.pop()!).error).toContain('Unknown option');
  expect(await dispatch(args, context)).toBe(1);
  expect(JSON.parse(output.pop()!).error).toContain('is unreachable');
  for (const extra of [
    ['--as-of', '2026-02-30T00:00:00Z'],
    ['--timeout', '0'],
    ['--concurrency', '0'],
    ['--stub-map', '{}'],
    ['--scope', 'context.unknown'],
    ['--unknown'],
    ['--gate', 'unknown'],
    ['--tier', 'unknown'],
    ['--rule', 'unknown'],
    ['--bail', '--no-bail'],
    ['--allow-pending'],
    ['--baseline-model', 'model.json'],
    ['--report', 'invalid'],
    ['--report', 'markdown'],
  ])
    expect(await dispatch([...args, ...extra], context)).toBe(1);
  expect(
    await dispatch(['test', '--target', 'ftp://localhost', '--json'], context),
  ).toBe(1);
});
