import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import {
  acceptanceTiers,
  renderAcceptanceSuite,
} from '@evidence-poc/evidence-acceptance';
import { writeOutput } from '@evidence-poc/evidence-api';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  initializeWorkspace,
  writeWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { dispatch } from '../router.js';

vi.setConfig({ testTimeout: 60_000 });

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-test-'));
  const { acceptance } = await initializeWorkspace(
    root,
    createEmptyDomainModel(),
  );
  writeOutput(
    acceptance,
    renderAcceptanceSuite({
      modelId: 'smoke',
      hypermediaFormat: 'hal',
      stages: acceptanceTiers.map((tier) => ({
        tier,
        bailOnFailure: tier === 'smoke',
      })),
      responseSchemas: {
        payment: {
          type: 'object',
          required: ['amount'],
          additionalProperties: false,
          properties: {
            amount: { type: 'number' },
            _links: { type: 'object' },
          },
        },
      },
      flows: [
        {
          id: 'flow',
          origin: 'authored',
          tier: 'smoke',
          storyKind: 'primary',
          tags: ['dod', 'payment'],
          domainSeeds: [],
          steps: [
            {
              ref: 'payment',
              contextRef: '417445ab-176c-529b-ac0c-1ec41ff4104d',
              navigation: { kind: 'entry', path: '/pay' },
              dependencies: [],
              requiredLinkRels: ['self'],
              responseSchemaRef: 'payment',
              route: { method: 'GET', path: '/pay' },
              asOf: '2026-03-31T10:00:00Z',
              actingRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
              status: 200,
              inputs: {},
              assertions: { '$.amount': 500 },
              captures: {},
              parameters: {},
            },
          ],
        },
      ],
    }),
  );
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
    res.setHeader('content-type', 'application/hal+json');
    res.end(
      JSON.stringify({
        amount,
        _links: { self: { href: '/pay' } },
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
    const args = ['test', '--target', target];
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
    expect(saved).toMatchObject({ passed: false, pending: true });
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
        [...args, '--scope', 'context.payment', '--concurrency', '2'],
        context,
      ),
    ).toBe(1);
    expect(await dispatch([...args, '--allow-drift', '--json'], context)).toBe(
      0,
    );
    expect(
      JSON.parse(output.pop()!).suites[0].steps[0].driftIssues,
    ).toContainEqual(expect.objectContaining({ path: '/extra' }));
    expect(
      await dispatch(
        [
          ...args,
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
    ).toBe(0);
    expect(JSON.parse(output.pop()!).suites[0].tiers.smoke).toEqual({
      passed: 1,
      failed: 0,
      skipped: 0,
      total: 1,
    });
    expect(
      await dispatch([...args, '--tier', 'derived_negative'], context),
    ).toBe(0);
    expect(output.pop()).toContain('No acceptance flows in the selected tiers');
    await writeWorkspaceConfig(root, {
      version: 1,
      acceptance: {
        allowDrift: true,
        allowPending: true,
        timeoutMs: 900,
        concurrency: 2,
      },
    });
    expect(await dispatch(args, context)).toBe(0);
    expect(await dispatch([...args, '--no-allow-drift'], context)).toBe(1);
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
  const args = ['test', '--target', target, '--json'];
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
