import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { constants } from 'node:fs';
import { access, cp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { createInterface } from 'node:readline';
import {
  assertDefaultDelivery,
  configFile,
  defaultDeliveryAssets,
  defaultDeliveryCases,
  hashBytes,
  modelManifest,
  openApi,
  prepareDefaultDeliveryCase,
  snapshotFiles,
} from './default-delivery-manifest.mjs';

export async function smokeDefaultDelivery({
  scratch,
  run,
  cli,
  env,
  installedRoot,
  report,
}) {
  const requestLog = path.join(scratch, 'offline-requests');
  await writeFile(requestLog, '');
  const offlineEnv = {
    ...env,
    NODE_OPTIONS: `--import=${new URL('./default-delivery-offline.mjs', import.meta.url).href}`,
    EVIDENCE_SMOKE_REQUESTS: requestLog,
  };
  const offline = (root, ...args) => run(root, offlineEnv, ...args);
  let requests = 0;
  const sink = createServer((_request, response) => {
    requests++;
    response.writeHead(500).end();
  });
  sink.listen(0, '127.0.0.1');
  await once(sink, 'listening');
  const target = `http://127.0.0.1:${sink.address().port}`;
  try {
    for (const testCase of defaultDeliveryCases) {
      const { id, authoredFlow } = testCase;
      const root = path.join(scratch, id);
      const watched = `${root}-watch`;
      const initialized = async (destination) => {
        await offline(destination, 'init', '--name', 'New delivery workspace');
        for (const file of defaultDeliveryAssets.workflows)
          await access(path.join(destination, file), constants.R_OK);
      };
      await prepareDefaultDeliveryCase(root, testCase, {
        initialize: initialized,
        target,
      });
      await cp(root, watched, { recursive: true });
      const assertCase = (workspace) =>
        assertDefaultDelivery(workspace, { authoredFlow });
      const initialOutput = await offline(root, 'export');
      const initial = await assertCase(root);
      assertExportSummary(initialOutput, initial.summary);
      const edit = `${initial.summary.model} — saved from release smoke`;
      let changed;
      await withWatcher(cli, watched, offlineEnv, async (nextSync) => {
        await nextSync(initial.summary.flows);
        assert.deepEqual(
          await assertCase(watched),
          initial,
          `${id}: initial watch vs export`,
        );
        await saveModelName(watched, edit);
        await nextSync(initial.summary.flows);
        changed = await assertCase(watched);
        assert.equal(changed.summary.model, edit);
        assert.notEqual(changed.files[openApi], initial.files[openApi]);
        assert.deepEqual(changed.obligations, initial.obligations);
      });
      await saveModelName(root, edit);
      const changedOutput = await offline(root, 'export');
      assertExportSummary(changedOutput, changed.summary);
      assert.deepEqual(
        await assertCase(root),
        changed,
        `${id}: changed watch vs export`,
      );
      const caseReport = {
        initial: evidenceOf(initial),
        changed: evidenceOf(changed),
        removed: [],
      };
      report.cases[id] = caseReport;
      await verifyRemovalAndRecovery(
        root,
        offline,
        changed,
        caseReport.removed,
      );
      console.log(
        `${id}: export and initial/changed watch agree (${initial.summary.endpoints} endpoints, ${initial.summary.flows} flows, ${initial.summary.cards} cards, ${initial.summary.obligations} obligations); ${caseReport.removed.length} missing assets diagnosed and rebuilt`,
      );
    }
    const disabled = await smokeExplicitDisable(
      scratch,
      offline,
      cli,
      offlineEnv,
    );
    report.disabled = evidenceOf(disabled);
    report.faults = await smokePackagedFaults(
      path.join(scratch, 'legacy-config'),
      installedRoot,
      offline,
    );
    report.gated = await smokeBlockedAcceptance({
      scratch,
      run: (root, ...args) => run(root, env, ...args),
      target,
    });
  } finally {
    await new Promise((resolve, reject) => {
      sink.close((error) => (error ? reject(error) : resolve()));
    });
    report.offlineSocketAttempts = (await readFile(requestLog, 'utf8'))
      .split('\n')
      .filter(Boolean).length;
    report.backendRequests = requests;
  }
  assert.equal(
    report.offlineSocketAttempts,
    0,
    'Save, export, watch and local verification must not open sockets',
  );
  assert.equal(
    report.backendRequests,
    0,
    'No backend requests are allowed without runnable authorized verification',
  );
  console.log(
    `Default delivery guards: ${report.faults.map(({ file }) => file).join(', ')} preserved the previous publication; ${report.gated.map(({ name }) => name).join(', ')} did not pass; ${report.offlineSocketAttempts} outbound socket attempts and ${report.backendRequests} backend requests`,
  );
}

const evidenceOf = ({ files, summary, navigation, obligations }) => ({
  files,
  summary,
  navigation,
  obligationIds: Object.keys(obligations),
  obligationDigest: hashBytes(JSON.stringify(obligations)),
});

function assertExportSummary(
  stdout,
  { endpoints, flows, steps, authored, ruleCounterexamples, derived },
) {
  assert(
    stdout.includes(`OpenAPI 3.1 validation: PASSED (${endpoints} endpoints)`),
    stdout,
  );
  assert(
    stdout.includes(
      `Acceptance: ${flows} flows, ${steps} steps (Authored: ${authored}, Rule counterexamples: ${ruleCounterexamples}, Derived: ${derived})`,
    ),
    stdout,
  );
}

function saveModelName(root, name) {
  return readFile(path.join(root, modelManifest), 'utf8').then(
    async (previous) => {
      const file = path.join(root, modelManifest);
      const staged = path.join(root, 'next-model.json');
      await writeFile(
        staged,
        `${JSON.stringify({ ...JSON.parse(previous), name }, null, 2)}\n`,
      );
      await rename(staged, file);
    },
  );
}

async function withWatcher(cli, root, env, check) {
  const child = spawn(process.execPath, [cli, 'export', '--watch'], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 120_000,
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr += chunk;
  });
  const closed = new Promise((resolve) => {
    child.on('error', (error) => {
      stderr += `${error.message}\n`;
    });
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  const stream = createInterface({ input: child.stdout });
  const lines = stream[Symbol.asyncIterator]();
  try {
    await check(async (flows) => {
      for (;;) {
        const { done, value } = await lines.next();
        assert(!done, `Watch stopped before sync: ${root}\n${stderr}`);
        if (value.startsWith('OpenAPI and acceptance synchronized')) {
          assert.equal(
            value,
            `OpenAPI and acceptance synchronized (${flows} flows).`,
          );
          return;
        }
      }
    });
    assert.doesNotMatch(stderr, /Delivery (blocked|failed):/);
  } finally {
    stream.close();
    child.kill('SIGTERM');
    await closed;
  }
}

async function verifyRemovalAndRecovery(
  root,
  evidence,
  publication,
  recoveredFiles,
) {
  const complete = await snapshotFiles(root);
  const writeMetadata = { includeWriteMetadata: true };
  const representatives = Object.entries(defaultDeliveryAssets).flatMap(
    ([category, files]) => (category === 'workflows' ? files : files[0]),
  );
  representatives.push(publication.examples.card, publication.examples.request);
  for (const file of representatives) {
    await rm(path.join(root, file));
    const remaining = await snapshotFiles(root, '', writeMetadata);
    await assert.rejects(evidence(root, 'export', '--verify'), (error) => {
      assert.equal(error.code, 1);
      assert(
        error.stderr
          .replaceAll('\\', '/')
          .split(/\r?\n/)
          .some(
            (line) =>
              line === `MISSING: ${file}` ||
              line === `MISSING: ${file} (Evidence section)`,
          ),
        error.stderr,
      );
      return true;
    });
    assert.deepEqual(
      await snapshotFiles(root, '', writeMetadata),
      remaining,
      `--verify wrote to the workspace after removal of ${file}`,
    );
    await evidence(root, 'export');
    assert.deepEqual(
      await snapshotFiles(root),
      complete,
      `Full export failed to restore ${file}`,
    );
    recoveredFiles.push(file);
  }
  const recovered = await snapshotFiles(root, '', writeMetadata);
  assert.match(
    await evidence(root, 'export', '--verify'),
    /exact byte comparison; no files written/,
  );
  assert.deepEqual(
    await snapshotFiles(root, '', writeMetadata),
    recovered,
    'Successful --verify must also be read-only',
  );
}

async function smokeExplicitDisable(scratch, evidence, cli, env) {
  const root = path.join(scratch, 'explicit-disable');
  await prepareDefaultDeliveryCase(root, defaultDeliveryCases[0]);
  const config = '{"delivery":{"agentsMd":false,"githubWorkflows":false}}\n';
  const instructions = '# User-authored instructions\n';
  await writeFile(path.join(root, configFile), config);
  await writeFile(path.join(root, 'AGENTS.md'), instructions);
  await withWatcher(cli, root, env, async (nextSync) => {
    // The no-config and disabled cases use the same model and acceptance policy.
    await nextSync(
      (await assertDefaultDelivery(path.join(scratch, 'no-config'))).summary
        .flows,
    );
  });
  const before = await snapshotFiles(root);
  const publication = await assertDefaultDelivery(root, {
    workflows: false,
    agents: false,
    authoredFlow: 'payment',
  });
  await evidence(root, 'export');
  await evidence(root, 'export', '--verify');
  assert.deepEqual(await snapshotFiles(root), before);
  assert.equal(await readFile(path.join(root, configFile), 'utf8'), config);
  assert.equal(
    await readFile(path.join(root, 'AGENTS.md'), 'utf8'),
    instructions,
  );
  for (const file of defaultDeliveryAssets.workflows)
    assert(
      !Object.hasOwn(before, file),
      `Explicitly disabled workflow was written: ${file}`,
    );
  return publication;
}

async function smokePackagedFaults(root, installedRoot, evidence) {
  const published = await snapshotFiles(root);
  const prior = JSON.parse(
    await readFile(path.join(root, modelManifest), 'utf8'),
  );
  const faults = [
    {
      file: 'github-actions/evidence-acceptance.yml',
      diagnostic: /GITHUB_WORKFLOW_TEMPLATE:.*evidence-acceptance\.yml/,
    },
    {
      file: 'scalar/scalar.js',
      corruption: 'invalid Scalar payload',
      diagnostic: /DOCUMENTATION_ASSET_INTEGRITY: Scalar scalar\.js/,
    },
  ];
  const observed = [];
  for (const { file, corruption, diagnostic } of faults) {
    const resource = path.join(installedRoot, file);
    const backedUp = resource + '.smoke-backup';
    await rename(resource, backedUp);
    try {
      if (corruption) await writeFile(resource, corruption);
      await saveModelName(root, `${prior.name} (${file})`);
      const before = await snapshotFiles(root);
      assert.notEqual(before[modelManifest], published[modelManifest]);
      assert.deepEqual(before, {
        ...published,
        [modelManifest]: before[modelManifest],
      });
      await assert.rejects(evidence(root, 'export'), (error) => {
        assert.equal(error.code, 1);
        assert.match(error.stderr, diagnostic);
        observed.push({ file, diagnostic: error.stderr.match(diagnostic)[0] });
        return true;
      });
      assert.deepEqual(
        await snapshotFiles(root),
        before,
        `Failure replaced published outputs: ${file}`,
      );
    } finally {
      if (corruption) await rm(resource, { force: true });
      await rename(backedUp, resource);
    }
  }
  await evidence(root, 'export');
  await evidence(root, 'export', '--verify');
  assert.equal(
    (await assertDefaultDelivery(root)).summary.model,
    `${prior.name} (${faults.at(-1).file})`,
  );
  return observed;
}

async function smokeBlockedAcceptance({ scratch, run, target }) {
  const noConfig = path.join(scratch, 'no-config');
  const legacy = path.join(scratch, 'legacy-config');
  const common = [
    'verify',
    'acceptance',
    '--json',
    '--tier',
    'smoke',
    '--filter',
    'payment',
  ];
  const cases = [
    ['missing target', noConfig, common, /target/i],
    ['configured but unauthorized target', legacy, common, /target/i],
    [
      'missing identity',
      noConfig,
      [...common, '--target', target],
      /Missing primary auth profile/i,
    ],
    [
      'missing baseline',
      legacy,
      [
        ...common,
        '--target',
        target,
        '--gate',
        'dod',
        '--baseline-workspace',
        path.join(scratch, 'absent-baseline'),
      ],
      /required baseline/i,
    ],
  ];
  const observed = [];
  for (const [name, root, args, diagnostic] of cases) {
    await assert.rejects(run(root, ...args), (error) => {
      assert.equal(error.code, 1);
      const result = JSON.parse(error.stdout);
      const { conclusion, coverage, disposition, findings } =
        result.validation.data;
      assert.equal(conclusion, 'incomplete');
      assert.equal(coverage.executed, 0);
      assert.equal(disposition.allowContinue, false);
      const finding = findings.find(({ reason }) => diagnostic.test(reason));
      assert(finding, `${name}: ${JSON.stringify(findings)}`);
      observed.push({
        name,
        conclusion,
        executed: coverage.executed,
        code: finding.code,
        reason: finding.reason,
      });
      return true;
    });
  }
  return observed;
}
