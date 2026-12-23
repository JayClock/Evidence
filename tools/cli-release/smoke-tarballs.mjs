import assert from 'node:assert/strict';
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
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  paymentProfiles,
  withPaymentServer,
} from '../../libs/evidence-acceptance/tests/support/paymentServer.mjs';
import scalarAssets from '../../libs/evidence-delivery-pipeline/src/scalarAssets.json' with { type: 'json' };
import { version as oasdiffVersion } from '../oasdiff/platforms.mjs';
import { checkAppServer } from './app-server-smoke.mjs';
import { verifyHostResources } from './host-bundle.mjs';
import {
  cliName,
  execute,
  npm,
  packages,
  platformPackage,
  readJson,
  root,
  tarballDir,
} from './packages.mjs';
import { withCandidateRegistry } from './registry.mjs';

const tarballs = path.resolve(process.argv[2] ?? tarballDir);
const target = `${process.platform}-${process.arch}`;
if (process.env.EXPECTED_TARGET)
  assert.equal(target, process.env.EXPECTED_TARGET);
const native = platformPackage(target);
const [scope, unscopedCli] = cliName.split('/');
assert.ok(packages.includes(native), `No test package for ${target}`);
const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-cli-smoke-'));
const project = path.join(scratch, 'workspace');
const evidenceDir = path.join(project, '.evidence');
const fixture = path.join(
  root,
  'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
);
const prefix = path.join(scratch, 'global');
const contract = '.evidence/delivery/release/openapi.json';

try {
  await mkdir(evidenceDir, { recursive: true });
  await cp(fixture, path.join(evidenceDir, 'model'), { recursive: true });
  await writeFile(
    path.join(evidenceDir, 'config.json'),
    JSON.stringify({
      delivery: {
        auth: { scheme: 'header' },
        development: { types: ['typescript'], mock: ['http', 'msw'] },
      },
    }),
  );
  await withCandidateRegistry(tarballs, smokeInstalledCli);
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}

async function smokeInstalledCli({ registry, env, npmArgs, version }) {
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
      '--include=optional',
      '--registry',
      registry,
      ...npmArgs,
      `${cliName}@${version}`,
    ],
    {
      cwd: project,
      env,
      // Hosted cold installs share the smoke job's 25-minute limit with the checks.
      timeout: process.env.GITHUB_ACTIONS === 'true' ? 0 : 600_000,
      maxBuffer: 4 * 1024 * 1024,
    },
  );
  const windows = process.platform === 'win32';
  const globalModules = path.join(
    prefix,
    ...(windows ? ['node_modules'] : ['lib', 'node_modules']),
  );
  const installedRoot = path.join(globalModules, cliName);
  const cli = path.join(installedRoot, 'dist/cli.js');
  const privateModules = path.join(installedRoot, 'node_modules');
  const installed = (
    await Promise.all(
      [globalModules, privateModules].map((modules) =>
        readdir(path.join(modules, scope)).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
          return [];
        }),
      ),
    )
  )
    .flat()
    .filter((name) => name.startsWith(`${unscopedCli}-oasdiff-`));
  assert.deepEqual(installed, [native.split('/')[1]]);
  const nativeManifest = createRequire(cli).resolve(`${native}/package.json`);
  assert.equal((await readJson(nativeManifest)).version, version);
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

  await evidence('inspect');
  await evidence('check');
  await evidence('story');
  const exportArgs = ['export', '--no-agents-md'];
  await evidence(...exportArgs);
  for (const [file, kind] of [
    ['delivery/implementation/plan.json', 'ImplementationPlan'],
    ['acceptance/evidence-acceptance.json', 'AcceptancePlan'],
    ['acceptance/bruno-tool-binding.json', 'BrunoToolBinding'],
    ['delivery/development/manifest.json', 'DevelopmentManifest'],
    ['delivery/development/mock/scenarios.json', 'DevelopmentScenarios'],
  ]) {
    assert.equal((await readJson(path.join(evidenceDir, file))).kind, kind);
  }
  for (const file of ['types/api.d.ts', 'mock/msw/handlers.ts']) {
    await access(path.join(evidenceDir, 'delivery/development', file));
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
  const markdownFile = path.join(evidenceDir, 'reports/contract.md');
  const originalMarkdown = await readFile(markdownFile);
  await rm(markdownFile);
  await evidence('render', '--report', 'contract');
  assert.deepEqual(await readFile(markdownFile), originalMarkdown);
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
  await evidence('diff', contract, contract);
  await smokePayment(evidence);

  if (process.env.EVIDENCE_VERIFY_DESKTOP === '1') {
    for (const script of ['installed', 'baseline']) {
      const { stdout } = await execute(
        process.execPath,
        [path.join(root, 'tools/p6', script + '.mjs')],
        {
          cwd: root,
          env: { ...env, P6_INSTALLED_CLI: cli },
          timeout: 300_000,
          maxBuffer: 16 * 1024 * 1024,
        },
      );
      console.log(stdout.trim());
    }
  }
  console.log(`Installed release smoke passed: ${target}`);
}

async function smokePayment(evidence) {
  const profiles = path.join(scratch, 'profiles.json');
  const auth = paymentProfiles();
  await writeFile(profiles, JSON.stringify(auth));
  const { data: plan } = await readJson(
    path.join(evidenceDir, 'acceptance/evidence-acceptance.json'),
  );
  const negativeFlows = plan.flows.filter(
    ({ derivation }) =>
      derivation?.sourceFlowId === 'payment' &&
      derivation.sourceStepRef === 'payment#confirmed' &&
      derivation.rule === 'input.forbidden_field' &&
      derivation.distinguishingKey === 'total_amount',
  );
  assert.equal(
    negativeFlows.length,
    1,
    'Expected a unique caller-supplied total_amount case',
  );
  let injectDrift = false;
  const isConfirmation = ({ method, path: url }) =>
    method === 'POST' && /^\/payment-requests\/[^/]+\/confirmation$/.test(url);
  await withPaymentServer(
    'none',
    async (host, { calls, injected }) => {
      const testArgs = [
        'test',
        '--target',
        host,
        '--auth-profiles',
        profiles,
        '--json',
      ];
      const smokeArgs = [...testArgs, '--tier', 'smoke', '--filter', 'payment'];
      const smoke = async () => {
        const before = calls.length;
        const report = JSON.parse(await evidence(...smokeArgs));
        assert.equal(report.passed, true);
        assert.equal(report.input.current.contractMode, 'published');
        assert.equal(report.suites.length, 1);
        const [{ steps }] = report.suites;
        assert.ok(
          steps.every(
            (step) =>
              step.flow === 'payment' &&
              step.passed &&
              !step.skipped &&
              !step.errored,
          ),
        );
        assert.deepEqual(
          steps.map(({ method, status }) => [method, status]),
          [
            ['POST', 201],
            ['GET', 200],
            ['POST', 201],
            ['GET', 200],
            ['POST', 201],
          ],
        );
        const [sign, beforeRequest, payment, beforeConfirmation, confirmation] =
          steps.map(({ url }) => new URL(url).pathname);
        assert.equal(sign, '/agreements');
        assert.match(beforeRequest, /^\/agreements\/[^/]+$/);
        assert.equal(payment, `${beforeRequest}/payments`);
        assert.match(beforeConfirmation, /^\/payment-requests\/[^/]+$/);
        assert.equal(confirmation, `${beforeConfirmation}/confirmation`);
        assert.deepEqual(
          calls.slice(before).filter(({ method }) => method !== 'HEAD'),
          [
            { method: 'POST', path: sign },
            { method: 'GET', path: beforeRequest },
            { method: 'POST', path: payment },
            { method: 'GET', path: beforeConfirmation },
            { method: 'POST', path: confirmation },
          ],
        );
        assert.ok(
          steps
            .at(-1)
            .assertions.some(
              ({ path, actual, passed }) =>
                path === 'jsonpath.$["total_amount"]' &&
                actual === 500 &&
                passed,
            ),
          'Payment confirmation must derive total_amount=500',
        );
      };
      await smoke();
      console.log(
        'Installed CLI passed all five payment HTTP steps and derived total_amount=500',
      );

      const [negative] = negativeFlows;
      const rejection = JSON.parse(
        await evidence(
          ...testArgs,
          '--tier',
          'derived_negative',
          '--filter',
          negative.id,
        ),
      );
      assert.equal(rejection.passed, true);
      assert.equal(rejection.suites.length, 1);
      const rejected = rejection.suites[0].steps.at(-1);
      assert.equal(rejected.flow, negative.id);
      assert.equal(rejected.status, 422);
      assert.ok(rejected.passed && !rejected.skipped && !rejected.errored);
      for (const [field, value] of [
        ['code', 'input.forbiddenField'],
        ['errors[0].pointer', '/total_amount'],
      ]) {
        assert.ok(
          rejected.assertions.some(
            ({ path, actual, passed }) =>
              path === `jsonpath.$.${field}` && passed && actual === value,
          ),
          `Missing 422 assertion for ${field}`,
        );
      }
      const requestUrl = new URL(rejected.url);
      requestUrl.pathname = requestUrl.pathname.replace(/\/confirmation$/, '');
      const role = negative.steps.at(-1).actingRoleRef;
      const pending = await fetch(requestUrl, {
        headers: {
          'x-evidence-role': role,
          'x-evidence-actor': auth.primary[role].actor,
        },
      });
      assert.equal(pending.status, 200);
      assert.equal((await pending.json()).requestState, 'open');
      console.log(
        'Installed CLI verified 422 input.forbiddenField at /total_amount and preserved the open payment request',
      );

      injectDrift = true;
      await assert.rejects(evidence(...smokeArgs, '--allow-drift'), (error) => {
        assert.equal(error.code, 1);
        const drift = JSON.parse(error.stdout);
        assert.equal(drift.passed, false);
        assert.equal(drift.pending, false);
        assert.equal(drift.suites.length, 1);
        const [{ steps, validation }] = drift.suites;
        assert.equal(steps.length, 5);
        assert.ok(
          steps.every((step) => step.passed && !step.skipped && !step.errored),
        );
        assert.equal(validation.data.conclusion, 'failed');
        assert.equal(validation.data.disposition.allowContinue, false);
        const step = steps.at(-1);
        assert.ok(
          isConfirmation({
            method: step.method,
            path: new URL(step.url).pathname,
          }),
        );
        assert.deepEqual(injected, [
          { method: step.method, path: new URL(step.url).pathname },
        ]);
        assert.ok(
          step.driftIssues?.some(
            ({ type, path }) =>
              type === 'extraneous_field' && path === '/extra_probe_field',
          ),
        );
        const obligationId = `payment/${encodeURIComponent(step.occurrenceId)}/schema`;
        assert.ok(
          step.assertions.some(
            (item) =>
              item.path === 'schema' &&
              item.obligationId === obligationId &&
              !item.passed,
          ),
        );
        assert.deepEqual(
          validation.data.items
            .filter(({ observation }) => observation === 'failed')
            .map((item) => item.obligationId),
          [obligationId],
        );
        return true;
      });
      injectDrift = false;
      await smoke();

      const before = calls.length;
      const published = path.join(project, contract);
      const document = await readJson(published);
      const confirmation = negative.steps.at(-1).route.path;
      document.paths[confirmation].post.responses['201'].content[
        'application/hal+json'
      ].schema = { not: {} };
      await writeFile(published, JSON.stringify(document));
      await assert.rejects(evidence(...smokeArgs, '--allow-drift'), (error) => {
        assert.equal(error.code, 1);
        assert.match(JSON.parse(error.stdout).error, /^ACCEPTANCE_INPUT_STALE/);
        return true;
      });
      assert.equal(
        calls.length,
        before,
        'Stale contracts must fail before any HTTP probe',
      );
      console.log(
        'Installed CLI detected confirmation response drift, recovered, and rejected stale contract files offline',
      );
    },
    {
      strictAuth: true,
      change(call, status, body) {
        if (injectDrift && status === 201 && isConfirmation(call)) {
          return {
            status,
            body: Buffer.from(
              JSON.stringify({ ...JSON.parse(body), extra_probe_field: true }),
            ),
          };
        }
      },
    },
  );
}
