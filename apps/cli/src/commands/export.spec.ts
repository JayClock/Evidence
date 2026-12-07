import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  statSync,
  mkdirSync,
  cpSync,
  realpathSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  initializeWorkspace,
  readModelDirectory,
  workspacePaths,
  writeModelDirectory,
  writeWorkspaceConfig,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { selectAllRoutes } from '@evidence-poc/evidence-api/testing';
import { dispatch } from '../router.js';

const source = fileURLToPath(
  new URL(
    '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    import.meta.url,
  ),
);
let root: string;
let paths: ReturnType<typeof workspacePaths>;
beforeEach(async () => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), 'evidence-export-')));
  paths = await initializeWorkspace(
    root,
    (await readModelDirectory(source)).document,
  );
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const context = () => ({
  cwd: root,
  stdout: () => undefined,
  stderr: () => undefined,
  color: false,
});

it('exports validated contracts and native acceptance together, deterministically', async () => {
  const args = ['export'];
  const output: string[] = [];
  expect(
    await dispatch(args, { ...context(), stdout: (msg) => output.push(msg) }),
  ).toBe(0);
  expect(output.join('\n')).toMatch(/\(Authored: \d+, Derived: \d+\)/);
  const out = paths.acceptance;
  expect(readdirSync(out).sort()).toEqual([
    '00-smoke',
    '10-happy-path',
    '20-authored-neg',
    '30-derived-neg',
    'PLAN.md',
    'bruno.json',
    'collection.bru',
    'environments',
    'evidence-acceptance.json',
    'plan',
  ]);
  const before = readFileSync(path.join(paths.release, 'openapi.json'), 'utf8');
  expect(JSON.parse(before)).toMatchObject({
    openapi: '3.1.0',
  });
  expect(await dispatch(args, context())).toBe(0);
  expect(readFileSync(path.join(paths.release, 'openapi.json'), 'utf8')).toBe(
    before,
  );
});
it('selects individual artifacts without stale mixed generations', async () => {
  expect(await dispatch(['export', '--openapi'], context())).toBe(0);
  expect(readdirSync(paths.release)).toEqual([
    'contexts',
    'openapi.json',
    'projection.json',
    'topology.json',
  ]);
  expect(
    await dispatch(['export', '--tests', '--format', 'bruno'], context()),
  ).toBe(1);
  expect(await dispatch(['export', '--tests'], context())).toBe(0);
  expect(readdirSync(paths.acceptance).sort()).toEqual([
    '00-smoke',
    '10-happy-path',
    '20-authored-neg',
    '30-derived-neg',
    'PLAN.md',
    'bruno.json',
    'collection.bru',
    'environments',
    'evidence-acceptance.json',
    'plan',
  ]);
});

it('exports and verifies HAL-FORMS contracts, acceptance and the generated workflow together', async () => {
  const args = ['export', '--hypermedia', 'hal-forms'];
  expect(await dispatch(args, context())).toBe(0);
  const contract = JSON.parse(
    readFileSync(path.join(paths.release, 'openapi.json'), 'utf8'),
  );
  const service = JSON.parse(
    readFileSync(
      path.join(
        paths.release,
        'contexts/49eed369-c00a-5d32-a50b-e138642ff58b/openapi.json',
      ),
      'utf8',
    ),
  );
  const suite = JSON.parse(
    readFileSync(
      path.join(paths.acceptance, 'evidence-acceptance.json'),
      'utf8',
    ),
  );
  for (const artifact of [contract, service]) {
    expect(
      artifact.paths['/agreements'].post.responses['201'].content,
    ).toHaveProperty(['application/prs.hal-forms+json']);
  }
  expect(suite).toMatchObject({
    version: 14,
    projection: { hypermediaFormat: 'hal-forms' },
  });
  expect(suite.projection.flows[0].steps[1].navigation).toMatchObject({
    kind: 'follow-template',
    key: 'request-payment',
  });
  expect(
    readFileSync(
      path.join(paths.workflows, 'evidence-contract-gate.yml'),
      'utf8',
    ),
  ).toContain('export --verify --hypermedia hal-forms');
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  expect(
    await dispatch(['export', '--verify', '--hypermedia', 'hal'], context()),
  ).toBe(1);
  expect(await dispatch(['export', '--hypermedia', 'json'], context())).toBe(1);
});
it('leaves previous output intact if acceptance compilation fails', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const suite = path.join(paths.acceptance, 'evidence-acceptance.json');
  const before = readFileSync(suite, 'utf8');
  const broken = (await readModelDirectory(source)).document;
  broken.stories = [];
  await writeModelDirectory(paths.model, broken);
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readFileSync(suite, 'utf8')).toBe(before);
});

it('verifies exact artifacts without writes and diagnoses missing, changed and orphan files', async () => {
  const args = ['export'];
  const errors: string[] = [];
  const ctx = { ...context(), stderr: (text: string) => errors.push(text) };
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.pop()).toContain(
    'MISSING: .evidence/delivery/release/openapi.json',
  );
  expect(readdirSync(root)).toEqual(['.evidence']);
  expect(await dispatch(args, ctx)).toBe(0);
  const out = paths.acceptance;
  const file = path.join(paths.release, 'openapi.json');
  const modified = statSync(file).mtimeMs;
  expect(await dispatch([...args, '--verify'], ctx)).toBe(0);
  expect(statSync(file).mtimeMs).toBe(modified);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/\n/g, '\r\n'));
  const missing = '00-smoke/flow-001/folder.bru';
  rmSync(path.join(out, missing));
  mkdirSync(path.join(out, 'old'));
  writeFileSync(path.join(out, 'old', 'orphan.hurl'), 'orphan');
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.pop()).toMatch(
    /MODIFIED: .*openapi.json[\s\S]*MISSING: .*folder.bru[\s\S]*EXTRA: .*orphan.hurl/,
  );
  expect(await dispatch(args, ctx)).toBe(0);
  expect(await dispatch([...args, '--verify'], ctx)).toBe(0);
  rmSync(file);
  symlinkSync(path.join(root, 'missing'), file);
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
});

it('requires regenerating legacy Bruno exports without a plan', async () => {
  const messages: string[] = [];
  const ctx = {
    ...context(),
    stderr: (message: string) => messages.push(message),
  };
  expect(await dispatch(['export'], ctx)).toBe(0);
  rmSync(path.join(paths.acceptance, 'PLAN.md'));
  rmSync(path.join(paths.acceptance, 'plan'), { recursive: true });
  expect(await dispatch(['export', '--verify'], ctx)).toBe(1);
  expect(messages.at(-1)).toContain('MISSING: .evidence/acceptance/PLAN.md');
  expect(messages.at(-1)).toContain(
    'MISSING: .evidence/acceptance/plan/index.json',
  );
  expect(messages.at(-1)).toContain(
    'MISSING: .evidence/acceptance/plan/triage.json',
  );
  expect(await dispatch(['export', '--verify', '--no-bruno'], ctx)).toBe(0);
  expect(await dispatch(['export'], ctx)).toBe(0);
  expect(await dispatch(['export', '--verify'], ctx)).toBe(0);
});

it('syncs and verifies context API drafts without replacing the directory as a tree', async () => {
  const fm = paths.model;
  rmSync(fm, { recursive: true });
  cpSync(
    fileURLToPath(
      new URL(
        '../../../../libs/evidence-api/tests/fixtures/full-lifecycle/fm',
        import.meta.url,
      ),
    ),
    fm,
    { recursive: true },
  );
  mkdirSync(paths.delivery, { recursive: true });
  const { document } = await readModelDirectory(fm);
  writeFileSync(
    paths.deliverySelection,
    JSON.stringify(selectAllRoutes(document)),
  );
  const args = ['export', '--only-unblocked'];
  const verify = [...args, '--verify'];
  expect(await dispatch(verify, context())).toBe(1);
  expect(await dispatch(args, context())).toBe(0);
  const out = paths.delivery;
  expect(
    JSON.parse(readFileSync(path.join(out, 'delivery-status.json'), 'utf8')),
  ).toMatchObject({
    releaseAuthorized: false,
    contexts: expect.arrayContaining([
      expect.objectContaining({ status: 'synced' }),
    ]),
  });
  expect(await dispatch(verify, context())).toBe(0);
  const release = JSON.parse(
    readFileSync(path.join(paths.release, 'openapi.json'), 'utf8'),
  );
  expect(Object.keys(release.paths)).toEqual(
    expect.arrayContaining([
      '/product-procurements',
      '/product-procurements/{contractId}',
    ]),
  );
  const artifact = path.join(
    out,
    'contexts/b42f9151-623d-5450-b4a0-8d9713d923bf/openapi.json',
  );
  expect(readFileSync(artifact, 'utf8')).toContain('/product-procurements');
  const rulesDir = path.join(fm, 'rules');
  const rulePath = readdirSync(rulesDir)
    .map((file) => path.join(rulesDir, file))
    .find(
      (file) =>
        JSON.parse(readFileSync(file, 'utf8')).contextRef ===
        'b42f9151-623d-5450-b4a0-8d9713d923bf',
    )!;
  const rule = JSON.parse(readFileSync(rulePath, 'utf8'));
  writeFileSync(rulePath, JSON.stringify({ ...rule, expression: '(' }));
  const before = readFileSync(artifact);
  expect(await dispatch(args, context())).toBe(0);
  expect(readFileSync(artifact)).toEqual(before);
  expect(
    JSON.parse(readFileSync(path.join(out, 'delivery-status.json'), 'utf8'))
      .contexts,
  ).toContainEqual(expect.objectContaining({ status: 'blocked' }));
  expect(
    await dispatch(['export', '--out', 'delivery', '--openapi'], context()),
  ).toBe(1);
  expect(await dispatch([...args, '--tests'], context())).toBe(1);
  expect(await dispatch([...verify, '--watch'], context())).toBe(1);
});

it('refuses arbitrary outputs and symlinked destinations', async () => {
  expect(await dispatch(['export', '--out', 'src'], context())).toBe(1);
  const code = path.join(root, 'src');
  mkdirSync(code);
  writeFileSync(path.join(code, 'keep'), 'code');
  symlinkSync(code, paths.delivery, 'junction');
  expect(await dispatch(['export'], context())).toBe(1);
  expect(await dispatch(['export', '--only-unblocked'], context())).toBe(1);
  expect(readdirSync(code)).toEqual(['keep']);
});

it('manages only owned workflows, verifies their bytes and supports opting out', async () => {
  mkdirSync(paths.workflows, { recursive: true });
  const userFile = path.join(paths.workflows, 'release.yml');
  const customEvidence = path.join(paths.workflows, 'evidence-custom.yml');
  writeFileSync(userFile, 'user release');
  writeFileSync(customEvidence, 'user evidence');
  expect(
    await dispatch(['export', '--no-github', '--no-bruno'], context()),
  ).toBe(0);
  expect(readdirSync(paths.acceptance)).toEqual(['evidence-acceptance.json']);
  expect(readdirSync(paths.workflows).sort()).toEqual([
    'evidence-custom.yml',
    'release.yml',
  ]);
  expect(await dispatch(['export', '--github-only'], context())).toBe(0);
  const gate = path.join(paths.workflows, 'evidence-contract-gate.yml');
  const previous = readFileSync(gate, 'utf8');
  expect(previous).toContain('"49eed369-c00a-5d32-a50b-e138642ff58b"');
  expect(
    await dispatch(['export', '--github-only', '--verify'], context()),
  ).toBe(0);
  writeFileSync(gate, `${previous}\n`);
  const messages: string[] = [];
  const cli = {
    ...context(),
    stderr: (message: string) => messages.push(message),
  };
  expect(await dispatch(['export', '--github-only', '--verify'], cli)).toBe(1);
  expect(messages.pop()).toBe(
    'MODIFIED: .github/workflows/evidence-contract-gate.yml',
  );
  expect(await dispatch(['export', '--github-only'], context())).toBe(0);
  expect(readFileSync(gate, 'utf8')).toBe(previous);
  writeFileSync(gate, 'user contract gate');
  expect(await dispatch(['export', '--github-only'], cli)).toBe(1);
  expect(messages.pop()).toContain('WORKFLOW_NOT_MANAGED');
  expect(readFileSync(gate, 'utf8')).toBe('user contract gate');
  expect(readFileSync(userFile, 'utf8')).toBe('user release');
  expect(readFileSync(customEvidence, 'utf8')).toBe('user evidence');
  expect(
    await dispatch(['export', '--no-github', '--no-bruno', '--verify'], cli),
  ).toBe(0);
  expect(await dispatch(['export', '--no-github', '--github-only'], cli)).toBe(
    1,
  );
});

it('refuses symlinks at every managed workflow path component', async () => {
  const elsewhere = path.join(root, 'elsewhere');
  mkdirSync(elsewhere);
  writeFileSync(path.join(elsewhere, 'evidence-contract-gate.yml'), 'external');
  const github = path.dirname(paths.workflows);
  symlinkSync(elsewhere, github, 'junction');
  expect(await dispatch(['export', '--github-only'], context())).toBe(1);
  rmSync(github);
  mkdirSync(github);
  symlinkSync(elsewhere, paths.workflows, 'junction');
  expect(await dispatch(['export', '--github-only'], context())).toBe(1);
  rmSync(paths.workflows);
  mkdirSync(paths.workflows);
  symlinkSync(
    path.join(elsewhere, 'evidence-contract-gate.yml'),
    path.join(paths.workflows, 'evidence-contract-gate.yml'),
  );
  expect(
    await dispatch(['export', '--github-only', '--verify'], context()),
  ).toBe(1);
  expect(
    readFileSync(path.join(elsewhere, 'evidence-contract-gate.yml'), 'utf8'),
  ).toBe('external');
});

it('diffs each workspace selection independently and detects stale exported bytes', async () => {
  const other = path.join(root, 'baseline');
  mkdirSync(other);
  const original = await initializeWorkspace(
    other,
    (await readModelDirectory(paths.model)).document,
  );
  const selection = {
    schemaVersion: '1.0',
    selectedOptionalRouteIds: [
      'route.list.52edbfe4-97ec-5df6-ad1b-7e418d90d52b',
    ],
  };
  mkdirSync(original.delivery, { recursive: true });
  writeFileSync(original.deliverySelection, JSON.stringify(selection));
  const diff: string[] = [];
  const ctx = { ...context(), stdout: (message: string) => diff.push(message) };
  expect(await dispatch(['diff', other, root, '--format', 'json'], ctx)).toBe(
    1,
  );
  expect(JSON.parse(diff.at(-1)!)).toMatchObject({ hasBreakingChanges: true });
  expect(await dispatch(['diff', root, other, '--format', 'json'], ctx)).toBe(
    0,
  );
  const args = ['export', '--openapi', '--no-github'];
  expect(await dispatch(args, context())).toBe(0);
  writeFileSync(paths.deliverySelection, JSON.stringify(selection));
  expect(await dispatch([...args, '--verify'], context())).toBe(1);
  expect(await dispatch(args, context())).toBe(0);
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
});

it('discovers, overrides, verifies and removes deployment views and plan labels together', async () => {
  const args = ['export', '--openapi', '--tests', '--bruno', '--no-github'];
  const planUnits = () => {
    const tasks = path.join(paths.acceptance, 'plan/tasks');
    return readdirSync(tasks)
      .filter((file) => file.startsWith('S'))
      .map(
        (file) =>
          JSON.parse(readFileSync(path.join(tasks, file), 'utf8'))
            .deploymentUnit,
      );
  };
  const config = path.join(paths.evidence, 'deployment.overlay.json');
  const topology = path.join(
    paths.release,
    'deployments/deployment-topology.json',
  );
  const unit = (id: string) =>
    JSON.stringify({ schemaVersion: '1.0', defaultUnit: id, units: [{ id }] });
  writeFileSync(config, unit('monolith'));
  expect(await dispatch(args, context())).toBe(0);
  const aggregate = readFileSync(path.join(paths.release, 'openapi.json'));
  const initial = readFileSync(topology);
  expect(JSON.parse(initial.toString()).units[0].id).toBe('monolith');
  expect(new Set(planUnits())).toEqual(new Set(['monolith']));
  const custom = path.join(root, 'custom.json');
  writeFileSync(custom, unit('custom'));
  const explicit = [...args, '--deployment-overlay', 'custom.json'];
  expect(await dispatch([...explicit, '--verify'], context())).toBe(1);
  expect(readFileSync(topology)).toEqual(initial);
  expect(await dispatch(explicit, context())).toBe(0);
  expect(await dispatch([...explicit, '--verify'], context())).toBe(0);
  expect(JSON.parse(readFileSync(topology, 'utf8')).units[0].id).toBe('custom');
  expect(new Set(planUnits())).toEqual(new Set(['custom']));
  expect(readFileSync(path.join(paths.release, 'openapi.json'))).toEqual(
    aggregate,
  );
  writeFileSync(custom, '{}');
  expect(await dispatch(explicit, context())).toBe(1);
  expect(JSON.parse(readFileSync(topology, 'utf8')).units[0].id).toBe('custom');
  rmSync(config);
  expect(await dispatch(args, context())).toBe(0);
  expect(readdirSync(paths.release)).not.toContain('deployments');
  expect(new Set(planUnits())).toEqual(new Set([undefined]));
  writeFileSync(config, unit('plan-only'));
  expect(
    await dispatch(['export', '--tests', '--bruno', '--no-github'], context()),
  ).toBe(0);
  expect(new Set(planUnits())).toEqual(new Set(['plan-only']));
  expect(readdirSync(paths.release)).not.toContain('deployments');
});

it('uses configured deliverables, preserves disabled files and accepts explicit overrides', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const bruno = path.join(paths.acceptance, 'collection.bru');
  const guide = path.join(paths.acceptance, 'PLAN.md');
  const plan = path.join(paths.acceptance, 'plan/index.json');
  const workflow = path.join(paths.workflows, 'evidence-contract-gate.yml');
  const previous = readFileSync(workflow, 'utf8');
  for (const file of [bruno, guide, plan]) writeFileSync(file, 'owner edit');
  await writeWorkspaceConfig(root, {
    version: 1,
    delivery: {
      hypermediaFormat: 'hal-forms',
      bruno: false,
      githubWorkflows: false,
    },
    acceptance: { concurrency: 7 },
  });
  expect(await dispatch(['export'], context())).toBe(0);
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  for (const file of [bruno, guide, plan])
    expect(readFileSync(file, 'utf8')).toBe('owner edit');
  expect(readFileSync(workflow, 'utf8')).toBe(previous);
  expect(
    await dispatch(['export', '--verify', '--hypermedia', 'hal'], context()),
  ).toBe(1);
  expect(await dispatch(['export', '--verify', '--bruno'], context())).toBe(1);
  expect(await dispatch(['export', '--github'], context())).toBe(0);
  expect(readFileSync(workflow, 'utf8')).toContain(
    'hypermediaFormat=hal-forms, bruno=false',
  );
  expect(readFileSync(workflow, 'utf8')).not.toContain(
    'export --verify --hypermedia',
  );
  expect(
    readFileSync(path.join(paths.workflows, 'evidence-acceptance.yml'), 'utf8'),
  ).toContain('default: 7');
});

it('requires an enabled deployment overlay and accepts an explicit file while disabled', async () => {
  await writeWorkspaceConfig(root, {
    version: 1,
    delivery: { deploymentOverlay: true },
  });
  expect(await dispatch(['export', '--openapi'], context())).toBe(1);
  const overlay = {
    schemaVersion: '1.0',
    defaultUnit: 'all-units',
    units: [{ id: 'all-units' }],
  };
  writeFileSync(paths.deploymentOverlay, JSON.stringify(overlay));
  expect(await dispatch(['export', '--only-unblocked'], context())).toBe(0);
  const contract = path.join(
    paths.release,
    'deployments/all-units/openapi.json',
  );
  expect(statSync(contract).isFile()).toBe(true);
  await writeWorkspaceConfig(root, {
    version: 1,
    delivery: { deploymentOverlay: false },
  });
  expect(await dispatch(['export', '--openapi'], context())).toBe(0);
  expect(() => statSync(contract)).toThrow();
  expect(
    await dispatch(
      ['export', '--openapi', '--deployment-overlay', paths.deploymentOverlay],
      context(),
    ),
  ).toBe(0);
  expect(statSync(contract).isFile()).toBe(true);
});

it('records the GitHub opt-out during initialization', async () => {
  const child = path.join(root, 'no-github');
  mkdirSync(child);
  expect(
    await dispatch(['init', '--no-github'], { ...context(), cwd: child }),
  ).toBe(0);
  expect(readWorkspaceConfig(child)).toEqual({
    version: 1,
    delivery: { githubWorkflows: false },
  });
  expect(() => statSync(workspacePaths(child).workflows)).toThrow();
});
