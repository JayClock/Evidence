import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
const implementation = '.evidence/delivery/implementation';
const resources = `${implementation}/domain-resources.json`;
const domainResources = (reads = []) =>
  JSON.stringify({
    kind: 'ImplementationDomainResources',
    source: { modelId: 'fixture' },
    data: { reads, seeds: [] },
  });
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
  const release = join(root, '.evidence/delivery/release');
  mkdirSync(join(root, implementation), { recursive: true });
  mkdirSync(release, { recursive: true });
  const patterns = ['/items/{id}', '/items/ready', '/items/{id}/proof.json'];
  const operations = patterns.map((path, i) => ({
    routeId: `route-${i}`,
    operationId: path,
    method: 'GET',
    path,
    pointer: `#/paths/${path.replaceAll('/', '~1')}/get`,
    allowedRoles: [],
  }));
  const publish = (directory, file, bytes) => {
    writeFileSync(join(directory, file), bytes);
    return {
      file,
      byteDigest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    };
  };
  const items = patterns.map((operationId) => ({ get: { operationId } }));
  const openApi = publish(
    release,
    'openapi.json',
    JSON.stringify({
      openapi: '3.1.0',
      paths: Object.fromEntries(
        patterns.map((path, i) => [
          path,
          { $ref: `#/components/pathItems/item${i}` },
        ]),
      ),
      components: {
        pathItems: Object.fromEntries(
          items.map((item, i) => [`item${i}`, item]),
        ),
      },
    }),
  );
  const directory = join(root, implementation);
  const resource = publish(
    directory,
    'domain-resources.json',
    domainResources(),
  );
  writeFileSync(
    join(directory, 'manifest.json'),
    JSON.stringify({
      kind: 'ImplementationManifest',
      source: { modelId: 'fixture' },
      data: {
        fileBase: 'implementation-root',
        openApiBase: 'release-root',
        openApi,
        shared: { domainResources: resource },
        contexts: [{ id: 'entry', kind: 'channel' }],
        slices: [{ contextRef: 'entry', sliceKey: 'example', operations }],
        excludedOperations: [],
      },
    }),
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
  write(
    'tools/examples/check-domain-stubs.mjs',
    "console.log('checked stubs for ' + process.argv[2]);",
  );
  const workspace = (path, fulfillmentAction = '登记凭证') => {
    write(`${path}/${resources}`, domainResources());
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

test('runs Domain Stub checks for published reads or authored domain stories', (t) => {
  const { write, workspace, verify } = fixture(t);
  const example = 'workflows/order-evolution/v1';
  const path = `examples/${example}`;
  workspace(path);
  const check = (expected) => {
    const result = verify(['--example', example]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout.includes(`checked stubs for ${example}\n`),
      expected,
    );
  };
  check(false);
  write(
    `${path}/${resources}`,
    domainResources([{ operationId: 'readExample' }]),
  );
  check(true);
  write(`${path}/${resources}`, domainResources());
  write(`${path}/.evidence/model/domain-stories/example.json`, '{}');
  check(true);
});

test('rejects missing or invalid resources even with authored stories', (t) => {
  const { root, write, workspace, verify } = fixture(t);
  const example = 'workflows/order-evolution/v1';
  const path = `examples/${example}`;
  workspace(path);
  write(`${path}/.evidence/model/domain-stories/example.json`, '{}');
  const reject = (reason) => {
    const result = verify(['--example', example]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, reason);
    assert.doesNotMatch(result.stdout, /checked stubs/);
  };
  rmSync(join(root, path, resources));
  reject(/ENOENT: .*domain-resources\.json/);
  write(
    `${path}/${resources}`,
    '{"kind":"ImplementationDomainResources","schemaVersion":2,"data":{}}',
  );
  reject(/expected current ImplementationDomainResources with reads/);
  write(
    `${path}/${resources}`,
    '{"kind":"ImplementationDomainResources","source":{},"data":{}}',
  );
  reject(/expected current ImplementationDomainResources with reads/);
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
