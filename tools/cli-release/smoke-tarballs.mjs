import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  access,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import scalarAssets from '../../libs/evidence-delivery-pipeline/src/scalarAssets.json' with { type: 'json' };
import { version as oasdiffVersion } from '../oasdiff/platforms.mjs';
import { checkAppServer } from './app-server-smoke.mjs';
import { verifyHostResources } from './host-bundle.mjs';
import {
  cliName,
  cliVersion,
  execute,
  npm,
  packages,
  platformPackage,
  readJson,
  releaseTag,
  root,
  tarballDir,
  tarballName,
} from './packages.mjs';

const version = await cliVersion();
const { distTag } = releaseTag(version);
const tarballs = path.resolve(process.argv[2] ?? tarballDir);
const target = `${process.platform}-${process.arch}`;
if (process.env.EXPECTED_TARGET)
  assert.equal(target, process.env.EXPECTED_TARGET);
const native = platformPackage(target);
assert.ok(packages.includes(native), `No test package for ${target}`);
const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-cli-smoke-'));
const fixture = path.join(root, 'examples/commodity-rfp');
const project = path.join(scratch, 'examples/commodity-rfp');
const prefix = path.join(scratch, 'global');
const tools = path.join(scratch, 'tools');
const config = path.join(scratch, 'verdaccio.yaml');
const userConfig = path.join(scratch, 'npmrc');
const globalConfig = path.join(scratch, 'global-npmrc');
const cache = path.join(scratch, 'npm-cache');
// Do not inherit npm registry/auth overrides, workspace module lookups, or a
// native binary override. The loopback registry only proxies third-party deps.
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !/^(npm_config_|npm_token$|node_auth_token$|node_path$|node_options$|evidence_oasdiff_bin$|evidence_acceptance_auth_profiles$)/i.test(
        key,
      ),
  ),
);
const npmArgs = [
  '--userconfig',
  userConfig,
  '--globalconfig',
  globalConfig,
  '--cache',
  cache,
];
const publicRegistry = 'https://registry.npmjs.org';
let registry;
try {
  await Promise.all([
    mkdir(project, { recursive: true }),
    mkdir(path.join(tools, 'examples'), { recursive: true }),
    writeFile(userConfig, ''),
    writeFile(globalConfig, ''),
  ]);
  console.log(
    'Starting an isolated Verdaccio registry for the release tarballs',
  );
  const npmOptions = {
    cwd: scratch,
    env,
    timeout: 300_000,
    maxBuffer: 4 * 1024 * 1024,
  };
  await npm(
    [
      'install',
      '--prefix',
      tools,
      '--no-save',
      '--no-package-lock',
      '--no-audit',
      '--no-fund',
      '--registry',
      publicRegistry,
      ...npmArgs,
      'verdaccio@6.11.4',
    ],
    npmOptions,
  );
  const port = await availablePort();
  const localRegistry = `http://127.0.0.1:${port}`;
  await writeFile(
    config,
    `storage: ./storage
# npm base64-encodes tarballs in publish requests; Darwin alone is ~14 MB.
max_body_size: 32mb
uplinks:
  npmjs:
    url: ${publicRegistry}
packages:
  '@jayclock/*':
    access: $all
    publish: $authenticated
  '**':
    access: $all
    proxy: npmjs
log: { type: stdout, format: pretty, level: warn }
`,
  );
  const verdaccio = path.join(tools, 'node_modules/verdaccio');
  const { bin } = await readJson(path.join(verdaccio, 'package.json'));
  registry = spawn(
    process.execPath,
    [
      path.join(verdaccio, typeof bin === 'string' ? bin : bin.verdaccio),
      '--config',
      config,
      '--listen',
      `127.0.0.1:${port}`,
    ],
    { cwd: scratch, env, stdio: 'inherit' },
  );
  await waitForRegistry(registry, localRegistry);
  const response = await fetch(
    `${localRegistry}/-/user/org.couchdb.user:smoke`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'smoke',
        password: randomBytes(24).toString('hex'),
        type: 'user',
      }),
      signal: AbortSignal.timeout(5000),
    },
  );
  assert.ok(
    response.ok,
    `Verdaccio registration failed: ${await (!response.ok ? response.text() : '')}`,
  );
  const { token } = await response.json();
  assert.ok(token, 'Verdaccio did not return an npm token');
  await writeFile(userConfig, `//127.0.0.1:${port}/:_authToken=${token}\n`, {
    mode: 0o600,
  });
  for (const name of packages) {
    await npm(
      [
        'publish',
        path.join(tarballs, tarballName(name, version)),
        '--tag',
        distTag,
        '--ignore-scripts',
        '--registry',
        localRegistry,
        ...npmArgs,
      ],
      npmOptions,
    );
  }
  // Public installs don't need a token (or Verdaccio's per-request auth work).
  await writeFile(userConfig, '');
  // Only the main package is named here; npm must pick exactly one platform tarball.
  console.log(
    `Installing ${cliName}@${version} from the loopback registry (${target})`,
  );
  await npm(
    [
      'install',
      '--global',
      '--prefix',
      prefix,
      '--no-audit',
      '--no-fund',
      '--registry',
      localRegistry,
      ...npmArgs,
      `${cliName}@${version}`,
    ],
    { ...npmOptions, cwd: project },
  );
  const windows = process.platform === 'win32';
  const globalModules = path.join(
    prefix,
    ...(windows ? ['node_modules'] : ['lib', 'node_modules']),
  );
  const installedRoot = path.join(globalModules, cliName);
  const cli = path.join(installedRoot, 'dist/cli.js');
  const privateModules = path.join(installedRoot, 'node_modules');
  const scope = (modules) => path.join(modules, '@jayclock');
  const installed = (
    await Promise.all(
      [globalModules, privateModules].map((modules) =>
        readdir(scope(modules)).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
          return [];
        }),
      ),
    )
  )
    .flat()
    .filter((name) => name.startsWith('evidence-cli-oasdiff-'));
  assert.deepEqual(installed, [native.split('/')[1]]);
  const nativeManifest = createRequire(cli).resolve(`${native}/package.json`);
  const binary = path.join(
    path.dirname(nativeManifest),
    'bin',
    windows ? 'oasdiff.exe' : 'oasdiff',
  );
  assert.equal(
    (
      await execute(binary, ['--version'], {
        cwd: project,
        env,
        timeout: 10_000,
      })
    ).stdout.trim(),
    `oasdiff version ${oasdiffVersion}`,
  );
  const shim = path.join(prefix, windows ? 'evidence.cmd' : 'bin/evidence');
  await access(shim);
  const evidence = async (...args) => {
    console.log(`evidence ${args.join(' ')}`);
    const { stdout } = await execute(
      windows ? process.execPath : shim,
      windows ? [cli, ...args] : args,
      { cwd: project, timeout: 120_000, maxBuffer: 4 * 1024 * 1024, env },
    );
    return stdout;
  };
  assert.equal((await evidence('--version')).trim(), `evidence/${version}`);
  const buildId = await verifyHostResources(installedRoot);
  checkAppServer(process.execPath, [cli], { cwd: project, env, buildId });
  console.log(
    'Installed CLI app-server handshake and protocol mismatch passed',
  );
  await mkdir(path.join(project, '.evidence'));
  await cp(
    path.join(fixture, '.evidence/model'),
    path.join(project, '.evidence/model'),
    { recursive: true },
  );
  await cp(
    path.join(fixture, '.evidence/config.json'),
    path.join(project, '.evidence/config.json'),
  );
  await cp(
    path.join(fixture, 'reference-server'),
    path.join(project, 'reference-server'),
    { recursive: true },
  );
  await cp(
    path.join(root, 'tools/examples/hal-http.mjs'),
    path.join(tools, 'examples/hal-http.mjs'),
  );
  await evidence('inspect');
  await evidence('check');
  await evidence('story');
  const exportArgs = ['export', '--no-agents-md'];
  await evidence(...exportArgs);
  const evidenceDir = path.join(project, '.evidence');
  for (const [file, kind] of [
    ['delivery/implementation/plan.json', 'ImplementationPlan'],
    ['acceptance/interaction-acceptance.json', 'InteractionAcceptancePlan'],
    ['acceptance/client-binding.example.json', 'ClientBindingTemplate'],
  ]) {
    assert.equal((await readJson(path.join(evidenceDir, file))).kind, kind);
  }
  for (const name of ['tasks.md', 'interactions.md']) {
    const file = path.join(evidenceDir, 'delivery/implementation', name);
    assert.match(await readFile(file, 'utf8'), /\S/, `${name} is empty`);
  }
  for (const filename of Object.keys(scalarAssets.files)) {
    const bundled = await readFile(
      path.join(installedRoot, 'scalar', filename),
    );
    const generated = await readFile(
      path.join(evidenceDir, 'delivery/docs', filename),
    );
    assert.deepEqual(generated, bundled);
  }
  await evidence(...exportArgs, '--verify');
  await evidence('verify', 'contract', '--no-agents-md');
  for (const file of [
    'evidence-contract-gate.yml',
    'evidence-acceptance.yml',
    'evidence-contract-fuzz.yml',
  ]) {
    const workflow = await readFile(
      path.join(project, '.github/workflows', file),
      'utf8',
    );
    assert.match(workflow, /evidence verify /);
    assert.doesNotMatch(workflow, /@@/);
  }
  const contract = '.evidence/delivery/release/openapi.json';
  await evidence('diff', contract, contract);

  const { createReferenceServer, fixtureProfiles } = await import(
    pathToFileURL(path.join(project, 'reference-server/server.mjs')).href
  );
  const server = createReferenceServer();
  let requests = 0;
  let injectDrift = false;
  const endpoints = ['/inquiries', '/commodity-orders'];
  server.prependListener('request', (req, res) => {
    requests++;
    if (!injectDrift || req.method !== 'POST' || !endpoints.includes(req.url))
      return;
    // The fixture sends one JSON string. Change only its response, keeping the
    // published contract and the business values used by subsequent steps intact.
    const end = res.end.bind(res);
    res.end = (body) =>
      end(
        res.statusCode === 201
          ? JSON.stringify({ ...JSON.parse(body), extra_probe_field: true })
          : body,
      );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const targetUrl = `http://127.0.0.1:${server.address().port}`;
    const occurrence = {
      flowId: 'direct-order',
      occurrenceId: 'direct-order#sign',
    };
    await assert.rejects(
      evidence(
        'verify',
        'client',
        '--target',
        targetUrl,
        '--flow',
        occurrence.flowId,
        '--occurrence',
        occurrence.occurrenceId,
        '--json',
      ),
      (error) => {
        assert.equal(error.code, 1);
        const { plan, validation } = JSON.parse(error.stdout);
        assert.equal(plan.data.stage, 'client');
        const { coverage, conclusion, disposition, items, findings } =
          validation.data;
        assert.equal(conclusion, 'incomplete');
        assert.equal(disposition.allowContinue, false);
        assert.ok(items.length > 0, 'Expected selected client obligations');
        assert.deepEqual(coverage, {
          required: items.length,
          executed: 0,
          passed: 0,
        });
        assert.deepEqual(validation.data.evidence, []);
        assert.ok(findings.some(({ code }) => code === 'MISSING_BINDING'));
        for (const item of items) {
          assert.deepEqual(item.occurrence, occurrence);
          assert.equal(item.observation, 'missing');
        }
        return true;
      },
    );
    assert.equal(
      requests,
      0,
      'Missing client inputs must prevent all requests',
    );

    const profiles = path.join(scratch, 'profiles.json');
    await writeFile(profiles, JSON.stringify(fixtureProfiles()));
    const testArgs = [
      'test',
      '--tier',
      'smoke',
      '--target',
      targetUrl,
      '--auth-profiles',
      profiles,
      '--json',
    ];
    const report = JSON.parse(await evidence(...testArgs));
    assert.equal(report.passed, true);
    assert.ok(
      report.suites?.some(({ steps }) =>
        steps.some((step) => step.passed && !step.skipped),
      ),
      'Expected at least one passing HTTP check',
    );

    assert.equal(report.input.current.contractMode, 'published');
    injectDrift = true;
    await assert.rejects(evidence(...testArgs, '--allow-drift'), (error) => {
      assert.equal(error.code, 1);
      const drift = JSON.parse(error.stdout);
      assert.equal(drift.passed, false);
      assert.equal(drift.pending, false);
      assert.equal(drift.suites.length, 1);
      const [{ steps, validation }] = drift.suites;
      assert.ok(
        steps.every((step) => step.passed && !step.skipped && !step.errored),
      );
      assert.equal(validation.data.conclusion, 'failed');
      assert.equal(validation.data.disposition.allowContinue, false);
      const failed = validation.data.items.filter(
        ({ observation }) => observation === 'failed',
      );
      const expectedFailures = endpoints.map((endpoint) => {
        const matching = steps.filter(
          (step) =>
            step.method === 'POST' && new URL(step.url).pathname === endpoint,
        );
        assert.equal(matching.length, 1, endpoint);
        const [step] = matching;
        assert.ok(
          step.driftIssues?.some(
            ({ type, path }) =>
              type === 'extraneous_field' && path === '/extra_probe_field',
          ),
          endpoint,
        );
        const obligationId = `${step.flow}/${encodeURIComponent(step.occurrenceId)}/schema`;
        assert.ok(
          step.assertions.some(
            (item) =>
              item.path === 'schema' &&
              item.obligationId === obligationId &&
              item.passed === false,
          ),
          obligationId,
        );
        return obligationId;
      });
      assert.deepEqual(
        failed.map(({ obligationId }) => obligationId).sort(),
        expectedFailures.sort(),
      );
      return true;
    });
    injectDrift = false;
    const before = requests;
    const published = path.join(project, contract);
    const document = await readJson(published);
    for (const endpoint of endpoints) {
      document.paths[endpoint].post.responses['201'].content[
        'application/hal+json'
      ].schema = {
        not: endpoint === '/inquiries' ? {} : { type: 'object' },
      };
    }
    await writeFile(published, JSON.stringify(document));
    await assert.rejects(evidence(...testArgs, '--allow-drift'), (error) => {
      assert.equal(error.code, 1);
      assert.match(JSON.parse(error.stdout).error, /^ACCEPTANCE_INPUT_STALE/);
      return true;
    });
    assert.equal(
      requests,
      before,
      'Stale contracts must fail before any HTTP probe',
    );
    console.log(
      'Installed CLI detects response drift and rejects stale contract files offline',
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  if (process.env.EVIDENCE_VERIFY_DESKTOP === '1') {
    for (const script of ['installed', 'baseline']) {
      const { stdout } = await execute(
        process.execPath,
        [path.join(root, 'tools/p6', script + '.mjs')],
        {
          cwd: root,
          env: { ...env, P6_INSTALLED_CLI: cli },
          timeout: 300000,
          maxBuffer: 16 * 1024 * 1024,
        },
      );
      console.log(stdout.trim());
    }
  }
  console.log(`Installed release smoke passed: ${target}`);
} finally {
  if (registry && registry.exitCode === null && registry.signalCode === null) {
    const closed = once(registry, 'close');
    registry.kill();
    await closed;
  }
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}

async function availablePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function waitForRegistry(child, url) {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null || child.signalCode !== null) break;
    const response = await fetch(`${url}/-/ping`, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => undefined);
    if (response?.ok) return;
    await sleep(200);
  }
  throw new Error(`Verdaccio did not start at ${url}.`);
}
