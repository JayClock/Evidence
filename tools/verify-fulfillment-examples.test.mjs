import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { httpSurface } from './examples/hal-http.mjs';

const order = 'examples/workflows/order-evolution';
const ingestion = 'examples/workflows/ingestion-playground';
const materials = [
  'contract-clauses.md',
  'service-blueprint.md',
  'raw-requirement.md',
  'SOURCES.md',
  'README.md',
];

test('matches literal reference routes before templates and treats punctuation literally', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'reference-surface-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const index = join(root, '.evidence', 'acceptance', 'index');
  const release = join(root, 'release');
  mkdirSync(index, { recursive: true });
  mkdirSync(join(release, 'paths'), { recursive: true });
  writeFileSync(
    join(index, 'manifest.json'),
    JSON.stringify({
      paths: {
        releaseDir: 'release',
        openapiEntryFile: 'release/openapi.json',
      },
      slices: [],
      domainResources: { routes: [] },
    }),
  );
  const patterns = ['/items/{id}', '/items/ready', '/items/{id}/proof.json'];
  const spec = { paths: {}, components: {} };
  for (const [i, route] of patterns.entries()) {
    const unit = `paths/${i}.json`;
    spec.paths[route] = { $ref: `./${unit}` };
    writeFileSync(
      join(release, unit),
      JSON.stringify({ get: { operationId: route } }),
    );
  }
  writeFileSync(join(release, 'openapi.json'), JSON.stringify(spec));
  assert.throws(() => httpSurface(root), /interaction-map[.]json/);
  writeFileSync(
    join(release, 'interaction-map.json'),
    JSON.stringify({ roles: [] }),
  );
  const surface = httpSurface(root);
  for (const [address, expected] of [
    ['/items/ready', '/items/ready'],
    ['/items/ready~', '/items/{id}'],
    ['/items/one/proof.json', '/items/{id}/proof.json'],
    ['/items/one/proof-json', undefined],
  ])
    assert.equal(
      surface.routeFor('GET', address)?.contract.operationId,
      expected,
    );
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'verify-examples-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'tools'));
  for (const file of [
    'example-workspaces.mjs',
    'verify-fulfillment-examples.mjs',
    'check-fulfillment-actions.mjs',
  ])
    copyFileSync(new URL(file, import.meta.url), join(root, 'tools', file));
  const write = (path, content) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  write(
    'apps/cli/dist/cli.js',
    `const assert = require('node:assert/strict');
const [command, ...args] = process.argv.slice(2);
const [, workspace] = args;
switch (command) {
  case 'check':
    assert.deepEqual(args, ['--workspace', workspace, '--scope', 'entry']);
    console.log('checked ' + workspace);
    break;
  case 'story':
    assert.ok(['--flow', '--format'].includes(args[2]));
    if (args[2] === '--format') console.log('story for ' + workspace);
    break;
  case 'export':
    assert.deepEqual(args, ['--workspace', workspace, '--verify']);
    console.log('verified export ' + workspace);
    break;
  case 'diff':
    assert.deepEqual(args, ['${order}/v1', '${order}/v2', '--format', 'json']);
    if (process.env.EXAMPLE_DIFF === 'failure') {
      console.error('oasdiff unavailable');
      process.exitCode = 1;
    } else {
      console.log(JSON.stringify({ hasBreakingChanges: true }));
      process.exitCode = 1;
    }
    break;
  default:
    assert.fail('Unexpected command ' + command);
}
`,
  );
  const workspace = (path, fulfillmentAction = '登记凭证') => {
    write(
      `${path}/.evidence/acceptance/index/manifest.json`,
      JSON.stringify({ domainResources: { routes: [] } }),
    );
    write(
      `${path}/.evidence/model/model.json`,
      '{"entryContextRefs":["entry"]}',
    );
    write(`${path}/.evidence/stories/story.md`, `story for ${path}\n`);
    write(
      `${path}/.evidence/model/entities/request.json`,
      JSON.stringify({
        category: 'evidence',
        kind: 'fulfillment_request',
        fulfillmentAction,
      }),
    );
  };
  const run = (script, args = [], env = {}) =>
    spawnSync(process.execPath, [`tools/${script}.mjs`, ...args], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
  const verify = (args, env) => run('verify-fulfillment-examples', args, env);
  return { root, write, workspace, verify, run };
}

test('rejects a missing acceptance index after export verification', (t) => {
  const { root, workspace, verify } = fixture(t);
  workspace(order + '/v1');
  rmSync(join(root, order, 'v1/.evidence/acceptance/index/manifest.json'));
  const result = verify(['--example', 'workflows/order-evolution/v1']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ENOENT: .*manifest[.]json/);
});

test('verifies standalone and nested models, materials, and a completed breaking diff', (t) => {
  const { write, workspace, verify } = fixture(t);
  workspace('examples/business');
  write(
    'examples/business/README.md',
    'pnpm evidence check --workspace examples/business --scope entry\n' +
      'pnpm evidence story --workspace examples/business --flow starter\n' +
      'pnpm evidence export --workspace examples/business --verify\n',
  );
  workspace(`${order}/v1`);
  workspace(`${order}/v2`);
  for (const file of materials) write(`${ingestion}/${file}`, 'material\n');
  write('examples/not-a-workspace/README.md', 'No manifest');
  const result = verify();
  assert.equal(result.status, 0, result.stderr);
  for (const path of ['examples/business', `${order}/v1`, `${order}/v2`]) {
    assert.ok(result.stdout.includes(`checked ${path}\n`));
    assert.ok(result.stdout.includes(`verified export ${path}\n`));
  }
  assert.ok(result.stdout.includes(`${ingestion} materials verified`));
  assert.ok(result.stdout.includes(`${order} contract diff verified`));

  const scoped = verify(['--example', 'workflows/order-evolution/v1']);
  assert.equal(scoped.status, 0, scoped.stderr);
  assert.equal(
    scoped.stdout,
    `checked ${order}/v1\nverified export ${order}/v1\n`,
  );
});

test('rejects missing and blank materials', (t) => {
  const { write, verify } = fixture(t);
  const args = ['--example', 'workflows/ingestion-playground'];
  for (const file of materials.slice(0, -1))
    write(`${ingestion}/${file}`, 'material');
  const missing = verify(args);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /ENOENT: .*ingestion-playground\/README\.md/);
  write(`${ingestion}/README.md`, '\n \t');
  const blank = verify(args);
  assert.equal(blank.status, 1);
  assert.match(blank.stderr, /README\.md: expected non-empty material/);
});

test('rejects missing revisions, stale stories and diff execution failures', (t) => {
  const { write, workspace, verify } = fixture(t);
  const args = ['--example', 'workflows/order-evolution'];
  workspace(`${order}/v1`);
  const missing = verify(args);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /order-evolution\/v2: missing .*model\.json/);
  workspace(`${order}/v2`);
  write(`${order}/v2/.evidence/stories/story.md`, 'stale');
  const failure = verify(args, { EXAMPLE_DIFF: 'failure' });
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /Stale story report: .*order-evolution\/v2/);
  assert.match(failure.stderr, /oasdiff unavailable/);
});

test('checks fulfillment actions in nested model workspaces', (t) => {
  const { workspace, run } = fixture(t);
  workspace(`${order}/v1`);
  workspace(`${order}/v2`, ' ');
  const result = run('check-fulfillment-actions');
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /order-evolution[\\/]v2.*#fulfillmentAction: specify/,
  );
  workspace(`${order}/v2`);
  assert.equal(
    run('check-fulfillment-actions').stdout,
    'PASS: 2 fulfillment actions verified\n',
  );
});
