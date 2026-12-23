import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, symlinkSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { cliName, platformPackage } from '../cli-release/packages.mjs';
import { version as nativeVersion } from '../oasdiff/platforms.mjs';
import { checkEntities } from './domain.mjs';
import {
  copySource,
  json,
  localGitEnv,
  put,
  remote,
  tempDir,
} from './checkout-test-support.mjs';

const column = 'column-subscription';
const order = 'workflows/order-evolution';
const materials = 'workflows/ingestion-playground';
const stories = [
  'README.md',
  'SOURCES.md',
  'contract-clauses.md',
  'service-blueprint.md',
  'raw-requirement.md',
];
const version = '2.1.0';
const digest = (bytes) =>
  `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const withoutWindows = { skip: process.platform === 'win32' };
const publicLock = JSON.parse(
  readFileSync(new URL('../../examples.lock.json', import.meta.url), 'utf8'),
);

function verifier(t) {
  const root = tempDir(t);
  const workspace = join(root, 'evidence');
  const lockFile = join(workspace, 'examples.lock.json');
  for (const file of [
    'tools/examples/verify.mjs',
    'tools/examples/verify-contracts.mjs',
    'tools/examples/checkout.mjs',
    'tools/examples/domain.mjs',
    'tools/cli-release/packages.mjs',
    'tools/oasdiff/platforms.mjs',
  ])
    copySource(workspace, file);
  json(join(workspace, 'apps/cli/package.json'), { version });
  const bin = join(root, 'bin');
  const npm = join(bin, 'npm');
  const cli = `
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
const args = process.argv.slice(2);
const workspaceAt = args.indexOf('--workspace');
const workspace = args[workspaceAt + 1];
if (args[0] === '--version') {
  console.log('evidence/' + (process.env.VERIFY_TEST_CLI_VERSION || '${version}'));
} else if (args[0] === 'diff') {
  if (args[1] !== join(process.cwd(), 'snapshots', '${order}', 'v1') || args[2] !== join(process.cwd(), 'snapshots', '${order}', 'v2')) throw Error('Diff did not use ordered snapshot paths');
  const mode = process.env.VERIFY_TEST_DIFF;
  if (mode === 'invalid') {
    console.log(JSON.stringify({ valid: false, diagnostics: [] }));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ changes: mode === 'breaking' ? [{ id: 'removed' }] : [], changelog: 'Full changelog', details: {}, hasBreakingChanges: mode === 'breaking' }));
    process.exitCode = mode === 'breaking' || mode === 'mismatch' ? 1 : 0;
  }
} else {
  if (workspaceAt < 0 || !isAbsolute(workspace) || !workspace.startsWith(join(process.cwd(), 'snapshots'))) throw Error('Expected an absolute isolated workspace path');
  if (args[0] === 'inspect') console.log(JSON.stringify({ sourceDigest: '${digest('source')}' }));
  else if (args[0] === 'check') {
    if (args.slice(0, workspaceAt).join(' ') !== 'check --json --scope scope-a --scope scope-b') throw Error('Expected both entry contexts');
    console.log(JSON.stringify({ valid: true, modelValidated: true, scopeRefs: process.env.VERIFY_TEST_PARTIAL ? ['scope-a'] : ['scope-a', 'scope-b'] }));
  } else if (args[0] === 'story') {
    const at = args.indexOf('--flow');
    if (at === -1) console.log('# Story');
    else {
      const flow = args[at + 1];
      const expected = JSON.parse(readFileSync(join(workspace, 'expected-flow.json'), 'utf8'));
      console.log(JSON.stringify(flow === expected ? [{ flowId: flow, scenes: [{}] }] : []));
    }
  } else if (args[0] === 'export' && args.includes('--verify')) {
    if (process.env.VERIFY_TEST_EXPORT_DRIFT) {
      console.error('MODIFIED: .evidence/delivery/release/openapi.json');
      process.exitCode = 1;
    } else console.log('Deliverables synchronized');
  } else throw Error('Unexpected CLI call: ' + args.join(' '));
}
`;
  put(
    npm,
    `#!/usr/bin/env node
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync, existsSync } = require('node:fs');
const { dirname, join } = require('node:path');
const args = process.argv.slice(2);
const option = (key) => args[args.indexOf(key) + 1];
assert.equal(args[0], 'install');
assert.equal(args.at(-1), '${cliName}@${version}');
assert.equal(option('--registry'), 'https://registry.npmjs.org');
assert.ok(args.includes('--include=optional') && args.includes('--ignore-scripts'));
assert.ok(!process.cwd().includes('snapshots'));
assert.ok(!process.env.NPM_CONFIG_REGISTRY && !process.env.EVIDENCE_OASDIFF_BIN);
assert.ok(existsSync(option('--userconfig')) && existsSync(option('--globalconfig')));
if (process.env.VERIFY_TEST_INSTALL_FAILURE) {
  console.error('npm failure: fixture package missing');
  process.exit(1);
}
function put(path, contents, mode) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents, { mode });
}
const modules = join(option('--prefix'), 'node_modules');
const pkg = join(modules, '${cliName}');
const nativeName = '${platformPackage(`${process.platform}-${process.arch}`)}';
const native = join(modules, nativeName);
put(join(pkg, 'package.json'), JSON.stringify({ type: 'module' }));
put(join(pkg, 'dist/cli.js'), ${JSON.stringify(cli)});
put(join(native, 'package.json'), JSON.stringify({ name: nativeName, version: process.env.VERIFY_TEST_NATIVE_VERSION || '${version}' }));
put(join(native, 'bin/oasdiff'), '#!/bin/sh\\nprintf "oasdiff version ${nativeVersion}\\\\n"\\n', 0o755);
`,
  );
  chmodSync(npm, 0o755);

  let attempt = 0;
  function start(args, overrides) {
    return spawnSync(
      process.execPath,
      [join(workspace, 'tools/examples/verify.mjs'), ...args],
      {
        cwd: root,
        encoding: 'utf8',
        env: {
          ...localGitEnv(root),
          PATH: `${bin}${delimiter}${process.env.PATH}`,
          NPM_CONFIG_REGISTRY: 'http://wrong-registry.invalid',
          EVIDENCE_OASDIFF_BIN: '/invalid/oasdiff',
          ...overrides,
        },
      },
    );
  }
  return {
    root,
    setLock(overrides) {
      json(lockFile, { ...publicLock, ...overrides });
    },
    matrix(selection) {
      return start(['--matrix', selection]);
    },
    run(name, overrides) {
      const output = join(root, `run-${++attempt}`);
      const run = start(['--example', name, '--output', output], overrides);
      return {
        run,
        result: JSON.parse(readFileSync(join(output, 'result.json'), 'utf8')),
        log: readFileSync(join(output, 'verify.log'), 'utf8'),
      };
    },
  };
}

function model(workspace, flowId, mutate = {}) {
  const evidence = join(workspace, '.evidence');
  const id = 'snapshot-test';
  const route = {
    id: 'route.read',
    method: 'GET',
    path: '/orders/{id}',
    operationId: 'getOrder',
  };
  const operation = {
    ...route,
    routeId: route.id,
    pointer: '#/paths/~1orders~1%7Bid%7D/get',
  };
  const occurrenceId = `${flowId}#one`;
  const derivedId = `${flowId}-derived`;
  const derivedOccurrence = `${derivedId}#one`;
  const source = {
    kind: 'workspace',
    modelDigest: digest('model'),
    modelId: id,
    policyDigest: digest('policy'),
  };
  const plan = {
    data: {
      execution: {},
      flows: mutate.emptyPlan
        ? []
        : [
            {
              id: flowId,
              origin: 'authored',
              steps: [{ occurrenceId, route }],
            },
            {
              id: derivedId,
              origin: 'derived',
              steps: [{ occurrenceId: derivedOccurrence, route }],
            },
          ],
      obligations: [{}],
    },
    kind: 'AcceptancePlan',
    source,
  };
  function sorted(value) {
    if (Array.isArray(value)) return value.map(sorted);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sorted(value[key])]),
    );
  }
  const planDigest = digest(`${JSON.stringify(sorted(plan))}\n`);
  json(join(evidence, 'acceptance/evidence-acceptance.json'), plan);
  const openApi = join(evidence, 'delivery/release/openapi.json');
  json(openApi, {
    openapi: '3.1.0',
    paths: { [route.path]: { get: { operationId: route.operationId } } },
  });
  const resources = join(
    evidence,
    'delivery/implementation/domain-resources.json',
  );
  const read = {
    routeId: route.id,
    operationId: route.operationId,
    pointer: operation.pointer,
    sliceKey: 'read',
    allowedRoles: ['buyer'],
    occurrences: [
      { flowId, occurrenceId: mutate.badOccurrence ? 'missing' : occurrenceId },
    ],
    derivedChecks: [{ flowId: derivedId, occurrenceId: derivedOccurrence }],
  };
  json(resources, {
    kind: mutate.invalidResources
      ? 'OldResources'
      : 'ImplementationDomainResources',
    source: { ...source, kind: 'publication', planDigest },
    data: { reads: mutate.emptyReads ? [] : [read], seeds: [] },
  });
  const brunoFile = '00-smoke/flow-001/order.bru';
  const request = mutate.emptyBruno ? '' : 'get { url: {{origin}}/orders/1 }\n';
  put(join(evidence, 'acceptance', brunoFile), request);
  json(join(evidence, 'delivery/implementation/manifest.json'), {
    kind: 'ImplementationManifest',
    source,
    data: {
      planDigest,
      fileBase: 'implementation-root',
      openApiBase: 'release-root',
      openApi: {
        file: 'openapi.json',
        byteDigest: digest(readFileSync(openApi)),
      },
      shared: {
        domainResources: {
          file: 'domain-resources.json',
          byteDigest: digest(readFileSync(resources)),
        },
      },
      slices: [{ sliceKey: 'read', operations: [operation] }],
      excludedOperations: [],
      products: {
        'bruno.collection': {
          base: 'acceptance-root',
          files: { [brunoFile]: digest(request) },
        },
      },
    },
  });
  if (mutate.exportBytes) put(openApi, '{}\n');
  json(join(evidence, 'model/model.json'), {
    id,
    type: 'fm_model',
    entryContextRefs: mutate.emptyScopes ? [] : ['scope-a', 'scope-b'],
  });
  json(
    join(workspace, 'expected-flow.json'),
    mutate.missingFlow ? 'unrelated-flow' : flowId,
  );
  if (!mutate.emptyEntities)
    json(join(evidence, 'model/entities/request.json'), {
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Order',
      label: '订单',
      fulfillmentAction: 'Fulfill the order',
    });
  else put(join(evidence, 'model/entities/.gitkeep'), '');
  put(
    join(evidence, 'stories/story.md'),
    mutate.staleStory ? '# Old story\n' : '# Story\n',
  );
}

function failed(attempt, status, diagnostic) {
  assert.equal(attempt.run.status, 1, attempt.run.stderr);
  assert.equal(attempt.result.status, status, attempt.result.error);
  assert.match(attempt.result.error, diagnostic);
  assert.match(attempt.log, diagnostic);
}

test('selects an exact key or a complete matrix while bad SHAs remain per-job errors', (t) => {
  const { root, setLock, matrix, run } = verifier(t);
  setLock({ [column]: 'HEAD' });
  const all = matrix('all');
  assert.equal(all.status, 0, all.stderr);
  assert.deepEqual(
    JSON.parse(all.stdout).include.map(({ name }) => name),
    Object.keys(publicLock),
  );
  assert.deepEqual(JSON.parse(matrix(order).stdout), {
    include: [{ name: order, id: 'order-evolution' }],
  });
  assert.equal(matrix('missing').status, 1);
  const failure = run(column);
  failed(failure, 'model_failed', /Invalid locked revision/);
  assert.equal(failure.result.workspaces[0].checks.model.status, 'not_run');
  assert.equal(existsSync(join(root, 'evidence/examples')), false);
  setLock({ missing: '0'.repeat(40) });
  assert.match(matrix('all').stderr, /Undeclared keys: missing/);
});

test('keeps unreachable repositories and unavailable commits independent of a passing materials job', (t) => {
  const { root, setLock, run } = verifier(t);
  remote(root, column, (dir) => put(join(dir, 'file'), 'contents'));
  const { revision } = remote(root, 'ingestion-playground', (dir) => {
    for (const file of stories) put(join(dir, file), 'material\n');
  });
  setLock({ [column]: '0'.repeat(40), [materials]: revision });
  failed(run(column), 'sha_failed', /Locked commit is unavailable/);
  failed(run('commodity-rfp'), 'download_failed', /Unable to reach remote/);
  const passed = run(materials);
  assert.equal(passed.run.status, 0, passed.result.error);
  assert.equal(passed.result.actualSha, revision);
  assert.equal(passed.result.cli.status, 'not_run');
  assert.deepEqual(passed.result.workspaces, []);
  assert.ok(
    Object.values(passed.result.checks.materials).every(
      ({ status }) => status === 'passed',
    ),
  );
});

test('rejects missing and blank material before installing a CLI', (t) => {
  for (const mode of ['missing', 'blank']) {
    const { root, setLock, run } = verifier(t);
    const { revision } = remote(root, 'ingestion-playground', (dir) => {
      for (const file of stories) {
        if (file !== 'raw-requirement.md') put(join(dir, file), 'material\n');
        else if (mode === 'blank') put(join(dir, file), ' \n');
      }
    });
    setLock({ [materials]: revision });
    const result = run(materials);
    failed(result, 'model_failed', /raw-requirement\.md/);
    assert.equal(result.result.cli.status, 'not_run');
  }
});

test(
  'rejects escaping snapshot paths before CLI installation',
  withoutWindows,
  (t) => {
    const { root, setLock, run } = verifier(t);
    const { revision } = remote(root, 'order-evolution', (dir) => {
      symlinkSync('../../outside', join(dir, 'v1'));
    });
    setLock({ [order]: revision });
    const attempt = run(order);
    failed(attempt, 'model_failed', /Unexpected symlink or special file: v1/);
    assert.equal(attempt.result.cli.status, 'not_run');
    assert.equal(attempt.result.checks.install.status, 'not_run');
  },
);

test(
  'verifies declared models without dispatching case scripts or using their README',
  withoutWindows,
  (t) => {
    const { root, setLock, run } = verifier(t);
    const { revision } = remote(root, column, (dir) => {
      model(dir, 'journey-subscribe-third-party');
      put(join(dir, 'README.md'), 'No CLI instructions here.');
      put(
        join(dir, 'reference-server/server.spec.mjs'),
        'throw new Error("must not execute");',
      );
      put(join(dir, '.npmrc'), 'registry=http://case-registry.invalid\n');
    });
    setLock({ [column]: revision });
    const { run: processRun, result, log } = run(column);
    assert.equal(processRun.status, 0, result.error || processRun.stderr);
    assert.equal(result.expectedSha, revision);
    assert.equal(result.actualSha, revision);
    assert.deepEqual(result.cli, {
      status: 'passed',
      source: 'npm',
      expectedVersion: version,
      actualVersion: version,
      buildId: null,
    });
    assert.equal(result.application.status, 'not_run');
    assert.match(
      result.application.actions,
      /example-column-subscription\/actions$/,
    );
    const [workspace] = result.workspaces;
    assert.deepEqual(workspace.scopes, ['scope-a', 'scope-b']);
    assert.deepEqual(workspace.flows, ['journey-subscribe-third-party']);
    assert.match(workspace.sourceDigest, /^sha256:[a-f0-9]{64}$/);
    assert.equal(workspace.checks.export.status, 'passed');
    assert.match(log, /2 acceptance flows, 1 domain reads, 1 Bruno requests/);
  },
);

test(
  'reports wrong CLI or native versions and install failure before model commands',
  withoutWindows,
  (t) => {
    const { root, setLock, run } = verifier(t);
    const { revision } = remote(root, column, (dir) =>
      model(dir, 'journey-subscribe-third-party'),
    );
    setLock({ [column]: revision });
    for (const [env, diagnostic] of [
      [
        { VERIFY_TEST_CLI_VERSION: '2.0.0' },
        /Expected evidence\/2\.1\.0, got evidence\/2\.0\.0/,
      ],
      [
        { VERIFY_TEST_NATIVE_VERSION: '2.0.0' },
        /@evidence-modeling\/cli-oasdiff-.*@2\.0\.0/,
      ],
      [{ VERIFY_TEST_INSTALL_FAILURE: '1' }, /fixture package missing/],
    ]) {
      const attempt = run(column, env);
      failed(attempt, 'install_failed', diagnostic);
      assert.equal(
        attempt.result.workspaces[0].checks.inspect.status,
        'not_run',
      );
    }
  },
);

test(
  'distinguishes story and artifact drift from invalid or empty model checks',
  withoutWindows,
  (t) => {
    for (const [flag, status, diagnostic] of [
      ['staleStory', 'drift', /Stale story report/],
      ['exportBytes', 'drift', /Published asset digest differs/],
      ['emptyScopes', 'model_failed', /non-empty entry contexts/],
      ['emptyEntities', 'model_failed', /no model entities/],
      ['missingFlow', 'model_failed', /Expected a non-empty story/],
      [
        'invalidResources',
        'model_failed',
        /Expected current ImplementationDomainResources/,
      ],
      ['emptyReads', 'model_failed', /Expected published domain reads/],
      ['badOccurrence', 'model_failed', /Invalid domain read occurrence/],
      [
        'emptyPlan',
        'model_failed',
        /Expected current non-empty AcceptancePlan/,
      ],
      ['emptyBruno', 'model_failed', /Empty Bruno request/],
    ]) {
      const { root, setLock, run } = verifier(t);
      const { revision } = remote(root, column, (dir) =>
        model(dir, 'journey-subscribe-third-party', { [flag]: true }),
      );
      setLock({ [column]: revision });
      const attempt = run(column);
      failed(attempt, status, diagnostic);
      assert.equal(
        attempt.result.workspaces[0].checks.export.status,
        'not_run',
      );
    }
  },
);

test(
  'classifies export command drift and accepts only completed order comparisons',
  withoutWindows,
  (t) => {
    const { root, setLock, run } = verifier(t);
    const { revision } = remote(root, 'order-evolution', (dir) => {
      model(join(dir, 'v1'), 'whole-shipment');
      model(join(dir, 'v2'), 'member-batches');
    });
    setLock({ [order]: revision });
    failed(
      run(order, { VERIFY_TEST_PARTIAL: '1' }),
      'model_failed',
      /Expected a valid model check for every entry context/,
    );
    const stale = run(order, { VERIFY_TEST_EXPORT_DRIFT: '1' });
    failed(
      stale,
      'drift',
      /MODIFIED: \.evidence\/delivery\/release\/openapi.json/,
    );
    assert.equal(stale.result.workspaces[1].checks.input.status, 'not_run');
    for (const mode of ['invalid', 'mismatch']) {
      const attempt = run(order, { VERIFY_TEST_DIFF: mode });
      failed(
        attempt,
        'model_failed',
        /Expected a completed order evolution compatibility report/,
      );
      assert.equal(attempt.result.checks.diff.exitCode, 1);
    }
    for (const mode of ['breaking', 'compatible']) {
      const { run: processRun, result } = run(order, {
        VERIFY_TEST_DIFF: mode,
      });
      assert.equal(processRun.status, 0, result.error || processRun.stderr);
      assert.deepEqual(
        result.workspaces.map(({ path, flows }) => [path, flows]),
        [
          ['v1', ['whole-shipment']],
          ['v2', ['member-batches']],
        ],
      );
      assert.equal(result.checks.diff.hasBreakingChanges, mode === 'breaking');
      assert.equal(result.checks.diff.exitCode, mode === 'breaking' ? 1 : 0);
    }
  },
);

test('domain checks keep naming and fulfillment rules without fixed entity counts', (t) => {
  const root = tempDir(t);
  const entities = join(root, '.evidence/model/entities');
  const request = join(entities, 'request.json');
  const role = join(entities, 'role.json');
  const buyer = { label: '买方', name: 'Buyer' };
  const order = {
    category: 'evidence',
    kind: 'fulfillment_request',
    label: '订单',
    name: 'Rfp Order',
  };
  json(role, buyer);
  assert.throws(() => checkEntities(root), /No active fulfillment requests/);
  json(request, order);
  assert.throws(
    () => checkEntities(root),
    /specify what the obligor is expected to do/,
  );
  json(request, { ...order, fulfillmentAction: 'Fulfill the order' });
  json(role, {
    ...buyer,
    fulfillmentAction: 'Place an order',
    label: '买方角色',
    name: 'BuyerContext',
  });
  const broken = join(entities, 'invalid.json');
  put(broken, '{');
  json(join(entities, 'label.json'), { label: '买方 (Buyer)', name: '买方' });
  assert.throws(
    () => checkEntities(root),
    (error) => {
      assert.match(error.message, /could not read entity JSON/);
      assert.match(
        error.message,
        /expected a Chinese business label without an English suffix/,
      );
      assert.match(error.message, /expected an English business name/);
      assert.match(error.message, /forbidden metamodel term "角色"/);
      assert.match(error.message, /forbidden metamodel term "Context"/);
      assert.match(
        error.message,
        /only a fulfillment request may declare an action/,
      );
      return true;
    },
  );
  json(broken, buyer);
  json(role, buyer);
  json(join(entities, 'label.json'), buyer);
  const result = checkEntities(root);
  assert.equal(result.requests, 1);
  assert.match(result.warnings.join('\n'), /Rfp → RFP/);
});
