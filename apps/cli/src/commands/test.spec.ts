import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';

import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initializeWorkspace, writeWorkspaceConfig } from '@evidence/model-io';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/schema';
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
  const clocks: unknown[] = [];
  const server = createServer((req, res) => {
    if (req.method === 'HEAD') {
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
    expect(JSON.parse(output.pop()!)).toMatchObject({
      passed: false,
      pending: true,
      gate: 'dod',
    });
    const saved = JSON.parse(
      await readFile(path.join(root, '.evidence/reports/dod.json'), 'utf8'),
    );
    expect(saved).toMatchObject({
      passed: false,
      pending: true,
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
    expect(
      await readFile(path.join(root, '.evidence/reports/dod.xml'), 'utf8'),
    ).toContain('<failure');
    expect(
      await readFile(path.join(root, '.evidence/reports/dod.md'), 'utf8'),
    ).toContain('PENDING');
    expect(
      await dispatch(
        [...args, '--gate', 'dod', '--report', 'markdown'],
        context,
      ),
    ).toBe(1);
    expect(output.pop()).toContain('- [ ]');
    expect(
      await dispatch([...args, '--gate', 'dod', '--report', 'junit'], context),
    ).toBe(1);
    expect(output.pop()).toContain('<failure');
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
      await dispatch([...base, '--tier', 'rule_counterexample'], context),
    ).toBe(0);
    expect(output.pop()).toContain('No acceptance flows in the selected tiers');
    expect(
      await dispatch(
        [...base, '--tier', 'rule_counterexample', '--json'],
        context,
      ),
    ).toBe(0);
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
        [...args, '--gate', 'regression', '--baseline-workspace', root],
        context,
      ),
    ).toBe(0);
    expect(JSON.parse(output.pop()!)).toMatchObject({
      passed: true,
      input: { executedSide: 'baseline' },
      suites: [{ validation: { data: { executedSide: 'baseline' } } }],
    });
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
