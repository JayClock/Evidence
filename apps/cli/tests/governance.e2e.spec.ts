import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeWorkspace, readModelDirectory } from '@evidence/model-io';
import { readAcceptanceSuite, suiteManifest } from '@evidence/acceptance';
import { afterEach, beforeEach, expect, it } from 'vitest';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const fixtures = path.join(
  repo,
  'libs/evidence-model-core/tests/fixtures/acceptance',
);
const baseline = path.join(fixtures, 'procurement');
const current = path.join(fixtures, 'procurement-deposit');
let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'evidence-governance-'));
  cpSync(
    path.join(current, '.evidence/model'),
    path.join(root, '.evidence/model'),
    { recursive: true },
  );
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const invoke = (args: string[], overrides?: NodeJS.ProcessEnv) =>
  new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      NO_COLOR: '1',
      ...overrides,
    };
    delete env.FORCE_COLOR;
    execFile(
      process.execPath,
      [path.join(repo, 'apps/cli/dist/cli.js'), ...args],
      { cwd: root, timeout: 30000, env },
      (error, stdout, stderr) =>
        resolve({
          code: typeof error?.code === 'number' ? error.code : error ? 1 : 0,
          stdout,
          stderr,
        }),
    );
  });
async function exported() {
  const result = await invoke(['export']);
  expect(result.code, result.stderr).toBe(0);
}

const gateArgs = (gate: string) => [
  '--baseline-workspace',
  baseline,
  '--gate',
  gate,
];

it('verifies fresh exports and rejects stale models without mutating artifacts', async () => {
  const model = path.join(root, '.evidence/model/model.json');
  const args = ['export'];
  expect((await invoke(args)).code).toBe(0);
  const before = readFileSync(
    path.join(root, '.evidence/delivery/release/openapi.json'),
    'utf8',
  );
  expect((await invoke([...args, '--verify'])).code).toBe(0);
  const changed = JSON.parse(readFileSync(model, 'utf8'));
  changed.name = 'Updated procurement';
  writeFileSync(model, JSON.stringify(changed));
  const stale = await invoke([...args, '--verify']);
  expect(stale.code).toBe(1);
  expect(stale.stderr).toContain(
    'MODIFIED: .evidence/delivery/release/openapi.json',
  );
  expect(
    readFileSync(
      path.join(root, '.evidence/delivery/release/openapi.json'),
      'utf8',
    ),
  ).toBe(before);
  expect((await invoke(args)).code).toBe(0);
  expect((await invoke([...args, '--verify'])).code).toBe(0);
}, 30000);

it('selects baseline and incremental flows and records pending and unchanged DoD results', async () => {
  await exported();
  const { document } = await readModelDirectory(
    path.join(root, '.evidence/model'),
  );
  const profiles = JSON.stringify({
    primary: Object.fromEntries(
      document.entities
        .filter(({ category }) => category === 'role')
        .map(({ id }) => [id, { token: 'fixture' }]),
    ),
  });
  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(`${req.method} ${req.url}`);
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const target = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const run = (...args: string[]) =>
    invoke([
      'test',
      '--target',
      target,
      '--auth-profiles',
      profiles,
      '--json',
      ...args,
    ]);
  try {
    for (const [gate, flows] of [
      ['regression', ['payment']],
      // The new deposit ledger is now discoverable on the agreement response in both stories.
      ['dod', ['deposit', 'payment']],
    ] as const) {
      const red = await run(
        ...gateArgs(gate),
        '--tier',
        'smoke',
        '--tier',
        'happy',
        '--tier',
        'rule_counterexample',
        '--write-reports',
      );
      expect(red.code, red.stderr).toBe(1);
      const { steps, selectedFlowCount } = JSON.parse(red.stdout).suites[0];
      expect(selectedFlowCount).toBe(
        flows.length + (gate === 'regression' ? 1 : 2),
      );
      const attempted = steps.filter(
        (step: { skipped: boolean }) => !step.skipped,
      );
      // A failed smoke run prevents the later selected flow from starting.
      expect(attempted).toMatchObject([
        { flow: flows[0], status: 404, passed: false },
      ]);
      expect(steps.at(-1)).toMatchObject({ skipped: true });
      expect(
        readFileSync(
          path.join(root, '.evidence/reports', gate + '.xml'),
          'utf8',
        ),
      ).toContain('<failure');
    }
    const pending = await run(
      ...gateArgs('dod'),
      '--tier',
      'smoke',
      '--tier',
      'happy',
      '--tier',
      'rule_counterexample',
      '--allow-pending',
      // The empty 404 is also OpenAPI drift, which is separately blocking.
      '--allow-drift',
    );
    expect(pending.code, pending.stderr).toBe(0);
    expect(JSON.parse(pending.stdout)).toMatchObject({
      passed: false,
      pending: true,
      gate: 'dod',
    });
    const tagged = await run(
      '--baseline-workspace',
      current,
      '--gate',
      'dod',
      '--tier',
      'smoke',
      '--tier',
      'happy',
    );
    expect(tagged.code, tagged.stderr).toBe(1);
    expect(JSON.parse(tagged.stdout).suites[0]).toMatchObject({
      selectedFlowCount: 1,
      steps: expect.arrayContaining([
        expect.objectContaining({ flow: 'deposit' }),
      ]),
    });

    const storyPath = path.join(
      root,
      '.evidence/model/stories/story--deposit.json',
    );
    const story = JSON.parse(readFileSync(storyPath, 'utf8'));
    delete story.tags;
    writeFileSync(storyPath, JSON.stringify(story));
    await exported();
    const directory = path.join(root, '.evidence/acceptance');
    const manifest = path.join(directory, suiteManifest);
    const unchangedDod = ['--baseline-workspace', root, '--gate', 'dod'];
    requests.length = 0;
    const unchanged = await run(...unchangedDod);
    expect(unchanged.code, unchanged.stderr).toBe(0);
    expect(JSON.parse(unchanged.stdout).suites[0]).toMatchObject({
      selectedFlowCount: 0,
      steps: [],
      emptyReason: expect.stringContaining('No incremental flows'),
    });
    expect(requests.splice(0)).toEqual(['HEAD /']);

    writeFileSync(
      manifest,
      JSON.stringify({
        projection: (await readAcceptanceSuite(directory)).data,
        stepDefinitions: [],
      }),
    );
    const rejected = await run(...unchangedDod);
    expect(rejected.code, rejected.stderr).toBe(1);
    expect(JSON.parse(rejected.stdout)).toMatchObject({
      passed: false,
      error: expect.stringMatching(
        /^ACCEPTANCE_INPUT_INVALID: .*Run evidence export --tests/,
      ),
    });
    expect(requests).toEqual([]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 30000);

it('accepts an additive deposit contract and blocks new required caller fields', async () => {
  const compatible = await invoke([
    'diff',
    baseline,
    current,
    '--format',
    'json',
  ]);
  expect(compatible.code, compatible.stderr).toBe(0);
  expect(JSON.parse(compatible.stdout).hasBreakingChanges).toBe(false);
  const compatibleMarkdown = await invoke(['diff', baseline, current]);
  expect(compatibleMarkdown).toEqual({
    code: 0,
    stdout: JSON.parse(compatible.stdout).changelog + '\n',
    stderr: '',
  });
  const published = [baseline, current].map((source) => {
    const workspace = path.join(root, path.basename(source));
    cpSync(
      path.join(source, '.evidence/model'),
      path.join(workspace, '.evidence/model'),
      { recursive: true },
    );
    return workspace;
  });
  for (const workspace of published) {
    const exported = await invoke([
      'export',
      '--workspace',
      workspace,
      '--openapi',
    ]);
    expect(exported.code, exported.stderr).toBe(0);
  }
  const released = await invoke([
    'diff',
    ...published.map((workspace) =>
      path.join(workspace, '.evidence/delivery/release/openapi.json'),
    ),
    '--format',
    'json',
  ]);
  expect(released.code, released.stderr).toBe(0);
  expect(JSON.parse(released.stdout).hasBreakingChanges).toBe(false);
  const manifest = path.join(published[1]!, '.evidence/model/model.json');
  const owner = JSON.parse(readFileSync(manifest, 'utf8'));
  writeFileSync(manifest, '{unpublished draft');
  const unowned = await invoke(['diff', ...published, '--format', 'json']);
  expect(unowned.code).toBe(1);
  expect(unowned.stderr).toContain('OPENAPI_BASELINE_UNOWNED');
  // The model identity is readable, but the draft cannot be compiled.
  writeFileSync(manifest, JSON.stringify({ id: owner.id }));
  const service = await invoke(['diff', ...published, '--format', 'json']);
  expect(service.code, service.stderr).toBe(0);
  expect(JSON.parse(service.stdout).hasBreakingChanges).toBe(false);
  const { document: model } = await readModelDirectory(
    path.join(current, '.evidence/model'),
  );
  const confirmation = model.entities.find(
    (entity: { id: string }) =>
      entity.id === '0d5bc716-32b6-5c74-ac1c-902d0b6b31cb',
  );
  if (!confirmation?.attributes) throw new Error('missing attributes');
  confirmation.attributes.push({
    name: 'reference',
    label: 'Note',
    meaning: 'Required caller note',
    valueType: 'string',
    required: true,
  });
  for (const step of model.stories
    .flatMap((s) => s.steps)
    .filter((s) => s.workObjectRef === confirmation.id))
    step.values.reference = 'now required';
  const broken = path.join(root, 'breaking');
  mkdirSync(broken);
  await initializeWorkspace(broken, model);
  const result = await invoke(['diff', current, broken, '--format', 'json']);
  expect(result.code, result.stdout + result.stderr).toBe(1);
  expect(JSON.parse(result.stdout).hasBreakingChanges).toBe(true);
  const breakingMarkdown = await invoke(['diff', current, broken]);
  expect(breakingMarkdown).toEqual({
    code: 1,
    stdout: JSON.parse(result.stdout).changelog + '\n',
    stderr: '',
  });
  const exportBroken = await invoke([
    'export',
    '--workspace',
    broken,
    '--openapi',
  ]);
  expect(exportBroken.code, exportBroken.stderr).toBe(0);
  const serviceBreaking = await invoke([
    'diff',
    published[1]!,
    broken,
    '--format',
    'json',
  ]);
  expect(serviceBreaking.code, serviceBreaking.stderr).toBe(1);
  expect(JSON.parse(serviceBreaking.stdout).hasBreakingChanges).toBe(true);
}, 30000);

it('keeps validation diagnostics on stdout for both diff formats', async () => {
  writeFileSync(path.join(root, '.evidence/model/model.json'), '{invalid json');
  const model = path.join(root, '.evidence/model');
  const relativeBase = path.relative(
    root,
    path.join(baseline, '.evidence/model'),
  );
  const json = await invoke(['diff', relativeBase, model, '--format', 'json']);
  expect(json.code).toBe(1);
  expect(json.stderr).toBe('');
  expect(JSON.parse(json.stdout)).toEqual({
    valid: false,
    diagnostics: expect.arrayContaining([
      expect.objectContaining({
        code: 'FM_INVALID',
        message: expect.stringContaining('invalid JSON'),
      }),
    ]),
  });
  expect(await invoke(['diff', relativeBase, model])).toEqual(json);
}, 30_000);

it.each([
  [baseline, 'missing.json', /API_DIFF_INPUT_MISMATCH/],
  ['missing.json', 'also-missing.json', /missing\.json/],
])(
  'prints diff input errors to stderr with exit 1',
  async (base, target, error) => {
    const result = await invoke(['diff', base, target, '--format', 'json']);
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toMatch(error);
  },
  30_000,
);

it.skipIf(process.platform === 'win32')(
  'prints native diff failure details to stderr',
  async () => {
    const binary = path.join(root, 'failing-oasdiff');
    writeFileSync(
      binary,
      '#!/bin/sh\necho comparator-output\necho comparator-error >&2\nexit 1\n',
      {
        mode: 0o700,
      },
    );
    const result = await invoke(
      ['diff', baseline, current, '--format', 'json'],
      {
        EVIDENCE_OASDIFF_BIN: binary,
      },
    );
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('oasdiff failed');
    expect(result.stderr.match(/comparator-output/g)).toHaveLength(1);
    expect(result.stderr.match(/comparator-error/g)).toHaveLength(1);
  },
  30_000,
);

it('rejects the retired context selector', async () => {
  const result = await invoke([
    'diff',
    baseline,
    current,
    '--context',
    'orders',
  ]);
  expect(result.code).toBe(1);
  expect(result.stderr).toContain('context');
});
